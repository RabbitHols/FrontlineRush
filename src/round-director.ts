import {clamp} from './director';
import {PLAYER_SPEED,squadDps,type Lane} from './progression';
import {rankSlots,CROWD_HALF_WIDTH,DENSE_SPACING} from './crowd-fluid';

/**
 * Enemy generation for round mode. Each rule follows published work on difficulty and pacing:
 * - Flow channel (Csikszentmihalyi 1990; Chen 2007): health budgets follow what the squad can
 *   destroy before contact, instead of a fixed curve.
 * - Build-up, peak, relax (Booth 2009, Left 4 Dead AI Director): tension rises inside each round,
 *   relaxes after the mid-round supply gate and peaks on the last group.
 * - Sawtooth progression (Linehan et al. 2014): each round restarts below the previous peak.
 * - Hidden, bounded adjustment (Hunicke 2005): living enemies are never modified.
 * - Asymmetric adaptation (Xue et al. 2017; Lomas et al. 2013): ease quickly after a failure,
 *   harden slowly after clean wins. Players stayed longer with easier challenge.
 * Crowds split the same health budget over more, weaker units (CROWD_DENSITY for normal groups,
 * HORDE_DENSITY for the finale),
 * so every shot visibly removes someone. Weight keeps coins and charge per standard enemy; contact
 * is a 1:1 crowd clash, so every unit that reaches the squad takes one soldier.
 */
export type GroupKind='showcase'|'swarm'|'line'|'shooters'|'flank'|'pincer'|'giant'|'horde';
export type GroupSlot={kind:GroupKind;tension:number};
/** The round finale: a caged horde behind a shootable barricade, recruits in the other lane. */
export type HordeSegment={barrierGap:number;barrierHp:number;releaseSpeed:number;corridor:{from:number;to:number;step:number;value:number};container?:{gap:number;hp:number;reward:'tank'|'troops'}};
export type GroupSpec={kind:GroupKind;lane:Lane;count:number;hp:number;speed:number;shooters:number;gap:number;boss:boolean;overpass:boolean;tension:number;budget:number;eta:number;weight:number;dense:boolean;caged?:boolean;segment?:HordeSegment};
export type GroupOutcome={eta:number;seconds:number;contacts:number;army:number;heart:boolean;boost:number};

/** Typical squad after the opening ×3 portal. Health scales with √army around it. */
export const ANCHOR_ARMY=36;
export const LANE_SWITCH=.35;
export const CHALLENGE_MIN=.6;
export const CHALLENGE_MAX=2.2;
/** Units per standard enemy: the finale is three times as numerous as ordinary crowds. */
export const CROWD_DENSITY=4;
export const HORDE_DENSITY=12;
export const MAX_GROUP=300;
export const MAX_HORDE=1200;
/** Dense crowds are about this many units across: a red carpet filling the lane. */
export const HORDE_COLUMNS=Math.floor(CROWD_HALF_WIDTH*2/DENSE_SPACING)+1;
/**
 * Enemies never appear out of nowhere. Moving groups spawn out in the fog at this distance and
 * march in faster (APPROACH_BOOST) until they reach their planned gap. The caged finale is placed
 * HORDE_LEAD further away and that much earlier, so it is met at the same moment.
 */
export const ENEMY_HORIZON=50;
export const APPROACH_BOOST=10;
export const HORDE_LEAD=30;
/** The barricade sits this far ahead; the horde breaks out by itself when the squad is this close. */
export const BARRIER_GAP=46;
export const BREAKOUT_GAP=3;
/** Typical gap when the barricade is shot down, used for the horde's health budget. */
export const RELEASE_GAP=12;
/** Seconds of useful fire before contact, following the damage bands in projectiles.ts. */
export function engagementSeconds(gap:number,speed:number){
  const effective=Math.min(gap,20)+.55*clamp(gap-20,0,10);
  return Math.max(.6,effective/(PLAYER_SPEED+speed)-LANE_SWITCH);
}
/**
 * Expected growth from the shop economy, not the purchases actually made: buying keeps its
 * full advantage, while skipping the shop slowly falls behind (as roundSpec intended).
 */
export const ECONOMY_GROWTH=.06;
/**
 * Reference strength excludes run purchases, so power and weapons keep their full value.
 * A slightly sub-linear army term (army^0.95 around the anchor) helps small squads catch up and
 * keeps recruiting worthwhile, without letting squads in the hundreds outgrow every horde.
 */
export const ARMY_EXPONENT=.95;
export function effectiveArmy(army:number){return Math.max(1,army)**ARMY_EXPONENT*ANCHOR_ARMY**(1-ARMY_EXPONENT);}
export function referenceDps(power:number,army:number,round=1){return squadDps(power,effectiveArmy(army))*(1+ECONOMY_GROWTH*(Math.max(1,round)-1));}
export function roundTension(index:number,groups:number){
  const p=groups<=1?1:index/(groups-1),rise=p*p*(3-2*p);
  const relax=index===Math.ceil(groups/2)?.7:1;
  return clamp((.4+.6*rise)*relax,.3,1);
}
export function roundDemand(round:number){return Math.min(2.2,.8+.06*(Math.max(1,round)-1));}
/** Share of the engagement window the reference squad needs to destroy a group. */
export function clearTarget(tension:number,round:number){return clamp(.22+.5*tension*roundDemand(round),.25,1.1);}

export function roundSlots(round:number,groups:number,random:()=>number):GroupSlot[]{
  // Shuffle bag: variety without long streaks of the same formation.
  const bag:GroupKind[]=round<2?['swarm','line','swarm','line','line']:['swarm','line','shooters','line','swarm','shooters'];
  for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
  const relax=Math.ceil(groups/2);
  return Array.from({length:groups},(_,i)=>{
    const tension=roundTension(i,groups);
    const kind:GroupKind=i===0?(round===1?'showcase':'swarm')
      :i===groups-1?'horde'
      :round>=3&&i===groups-2?'flank'
      :round>=2&&i===groups-3?'pincer'
      :i===relax?'swarm'
      :bag.pop()??'line';
    return {kind,tension};
  });
}

export class RoundDirector{
  challenge:number;
  history:(GroupOutcome&{challenge:number;margin:number})[]=[];
  private relaxNext=false;private lastLane:Lane|undefined;private sameLane=0;
  constructor(private random:()=>number,lossStreak=0){this.challenge=clamp(.9-.06*lossStreak,.66,.9);}
  private pickLane(current:Lane,kind:GroupKind,first:boolean):Lane{
    let lane:Lane=first||kind==='showcase'?current:this.lastLane===undefined?current:this.random()<.7?(-this.lastLane as Lane):this.lastLane;
    if(lane===this.lastLane&&this.sameLane>=2)lane=-lane as Lane;
    this.sameLane=lane===this.lastLane?this.sameLane+1:1;this.lastLane=lane;return lane;
  }
  /** One slot yields one group, or two for a pincer or a giant with its escort. */
  spec(slot:GroupSlot,round:number,index:number,state:{army:number;power:number;lane:Lane}):GroupSpec[]{
    // After a lost heart: a calmer group, in the lane the player already holds.
    const mercy=this.relaxNext,tension=mercy?Math.min(slot.tension,.45):slot.tension;this.relaxNext=false;
    const r=Math.max(1,round),speed=Math.min(4,2.3+.1*(r-1)+.5*tension),f=clearTarget(tension,r);
    const dps=referenceDps(state.power,state.army,r)*this.challenge;
    const lane=this.pickLane(state.lane,slot.kind,index===0||mercy);
    // Dense crowds keep the budget and split it over more, weaker units.
    const make=(kind:GroupKind,lane:Lane,gap:number,base:number,shooters:number,budget:number,extra:Partial<GroupSpec>={}):GroupSpec=>{
      const density=kind==='horde'?HORDE_DENSITY:CROWD_DENSITY;
      const dense=kind!=='giant'&&kind!=='flank'&&!extra.boss&&base>1,count=dense?Math.min(kind==='horde'?MAX_HORDE:MAX_GROUP,Math.round(base*density)):base;
      return {kind,lane,count,shooters,gap,speed,boss:false,overpass:false,tension,budget,hp:Math.max(dense?.04*CROWD_DENSITY/density:.12,budget/count),eta:gap/(PLAYER_SPEED+speed),weight:base/count,dense,...extra};
    };
    const gap=30+(tension<.5?4:0);
    if(slot.kind==='showcase'){
      // The first clash shows the whole army mowing down a crowd: many weak targets.
      const count=clamp(Math.round(state.army*.9),20,45);
      return [make('showcase',lane,gap,count,0,dps*engagementSeconds(gap,speed)*.3)];
    }
    if(slot.kind==='horde'){
      // Finale: health is budgeted for a release at RELEASE_GAP; shooting the barricade early
      // gives more time, while greed in the recruit lane lets the horde break out at BREAKOUT_GAP.
      const releaseSpeed=Math.min(3.6,2.6+.1*(r-1)),window=engagementSeconds(RELEASE_GAP,releaseSpeed);
      const base=Math.min(100,24+6*r),boss=r>=2&&r%2===0;
      const corridor={from:6,to:BARRIER_GAP-RELEASE_GAP-6,step:2.6,value:state.army<20?2:1};
      const container=r>=2?{gap:BARRIER_GAP-8,hp:Math.min(60,20+4*r),reward:(r%2?'tank':'troops') as 'tank'|'troops'}:undefined;
      // The barricade survives the distant volleys: the decisive break happens near the crowd.
      // The horde's health above uses the shorter engagement window, keeping the close clash fair.
      const segment:HordeSegment={barrierGap:BARRIER_GAP,barrierHp:dps*clamp(2.8+.08*r,2.8,3.8),releaseSpeed,corridor,container};
      const approach=(BARRIER_GAP-RELEASE_GAP)/PLAYER_SPEED;
      const horde=make('horde',lane,BARRIER_GAP+1.5,base,r>=3?2:0,dps*window*f*(boss?.85:1.1),{caged:true,speed:releaseSpeed,segment,eta:approach+RELEASE_GAP/(PLAYER_SPEED+releaseSpeed)});
      if(!boss)return [horde];
      // The giant waits at the back of the horde, visible from the start of the approach.
      const depth=Math.max(...rankSlots(horde.count,DENSE_SPACING,CROWD_HALF_WIDTH).map(p=>p.z)),bossGap=BARRIER_GAP+depth+4;
      const giant=make('giant',lane,bossGap,1,0,dps*window*f*(r%4===0?.9:.55),{boss:true,caged:true,speed:1.7,eta:approach+(bossGap-BARRIER_GAP+RELEASE_GAP)/(PLAYER_SPEED+1.7)});
      return [horde,giant];
    }
    if(slot.kind==='giant'){
      const giantSpeed=1.8,giantGap=36,window=engagementSeconds(giantGap,giantSpeed);
      const giant=make('giant',lane,giantGap,1,0,dps*window*f,{boss:true,speed:giantSpeed,eta:giantGap/(PLAYER_SPEED+giantSpeed)});
      const escortCount=Math.min(20,6+2*r);
      const escort=make('line',lane,giantGap+7,escortCount,1,dps*window*.25,{speed:giantSpeed,eta:(giantGap+7)/(PLAYER_SPEED+giantSpeed)});
      return [giant,escort];
    }
    if(slot.kind==='pincer'){
      // Two lanes at once: the window of the far group excludes time spent on the near one.
      const near=28,far=44,count=Math.min(40,Math.round((10+3*r)*.6));
      const nearBudget=dps*engagementSeconds(near,speed)*.5*f;
      const available=Math.max(.5,engagementSeconds(far,speed)-nearBudget/Math.max(.1,dps)-LANE_SWITCH);
      const other=-lane as Lane;
      return [make('pincer',lane,near,count,r>=4?1:0,nearBudget),make('pincer',other,far,count,1,dps*available*f)];
    }
    if(slot.kind==='flank'){
      // Overpass groups land about 19 units ahead after their 4.4 s entry.
      const count=Math.min(50,10+3*r);
      return [make('flank',lane,42,count,1,dps*engagementSeconds(19,speed)*f,{overpass:true})];
    }
    const window=engagementSeconds(gap,speed);
    if(slot.kind==='swarm'){
      const count=clamp(14+4*r+Math.round(10*tension),14,70);
      return [make('swarm',lane,gap,count,r>=3?1:0,dps*window*f)];
    }
    if(slot.kind==='shooters'){
      // Ranged pressure replaces part of the health budget: dodging is the challenge.
      const count=Math.min(30,8+2*r);
      return [make('shooters',lane,gap,count,Math.min(4,2+Math.floor(r/3)),dps*window*f*.85)];
    }
    const count=Math.min(50,10+3*r);
    return [make('line',lane,gap,count,index<2&&r===1?0:r>=6?2:1,dps*window*f)];
  }
  observe(outcome:GroupOutcome){
    // Remove the effect of run purchases from the signal, so upgrades are never rubber-banded away.
    const margin=1-outcome.seconds*Math.max(1,outcome.boost)/Math.max(.5,outcome.eta);
    if(outcome.heart){this.challenge*=.75;this.relaxNext=true;}
    else if(outcome.contacts>0)this.challenge*=1-Math.min(.12,.3*outcome.contacts/Math.max(6,outcome.army));
    else if(margin>.5)this.challenge*=1.04;
    else if(margin>.2)this.challenge*=1.015;
    this.challenge=clamp(this.challenge,CHALLENGE_MIN,CHALLENGE_MAX);
    this.history.push({...outcome,challenge:this.challenge,margin});if(this.history.length>64)this.history.shift();
  }
}
