import {type GateChoice} from './weapons';
import {sampleRunDuration,runPacing} from './run-pacing';
import { PLAYER_SPEED, squadDps, type Lane } from './progression';
export const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
export type Performance={skill:number;accuracy:number;killRate:number;killDistance:number;contactRate:number;rangedHitRate:number};
export const initialPerformance=():Performance=>({skill:.45,accuracy:.5,killRate:2,killDistance:12,contactRate:.8,rangedHitRate:.55});
export type Pace='build'|'close'|'relief'|'surge';
export type WavePlan={lane:Lane;kind:'formation'|'giant';scale:number;contactDamage:number;index:number;pace:Pace;count:number;shooters:number;hp:number;speed:number;gap:number;fireInterval:number;targetSurvivors:number;predictedKills:number;exposure:number;skill:number};
/** Seeded bounded randomness: replayable tests, no long chains of bad rolls. */
export class Director {
  performance:Performance;
  readonly targetDuration:number;
  pacing(seconds:number){return runPacing(seconds,this.targetDuration);}
  private state:number;private bag:Pace[]=[];private last:Pace='relief';private sinceLucky=0;private nextGiant=0;private gateCount=0;
  constructor(seed:number,profile=initialPerformance(),private recentLosses=0){this.state=seed>>>0||1;this.performance={...profile};this.targetDuration=sampleRunDuration(()=>this.random());this.nextGiant=4+Math.floor(this.random()*3);}
  random(){this.state=(Math.imul(this.state,1664525)+1013904223)>>>0;return this.state/4294967296;}
  private pace(index:number):Pace{
    if(index<=2)return this.recentLosses>0?'relief':'build';
    if(this.last==='surge'||this.last==='close'){this.last='relief';return 'relief';}
    if(!this.bag.length){this.bag=['build','build','close','surge'];for(let i=this.bag.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];}}
    return this.last=this.bag.pop()!;
  }
  gate(army:number,seconds=0):{left:GateChoice;right:GateChoice;lucky:boolean}{
    const index=this.gateCount++;
    const pacing=this.pacing(seconds);
    if(pacing.finale)return {left:{op:'+',value:2},right:{op:'+',value:3},lucky:false};
    const lucky=this.sinceLucky>=5||this.random()<.14;this.sinceLucky=lucky?0:this.sinceLucky+1;
    const aid=army<16?3:0;
    const add={op:'+',value:Math.round(5+this.random()*3+aid)};
    // Multipliers are a recovery reward for small squads, never a routine jump to the cap.
    const mult:GateChoice=lucky&&army<20?{op:'×',value:2}:{op:'+',value:lucky?10:8};
    if(index>0&&index%3!==0&&!lucky){
      const weapon=index%2?'piercing':'heavy';
      const trade:GateChoice={op:'−',value:clamp(Math.round(army*.12),3,7),weapon};
      const recruits:GateChoice={op:'+',value:army<16?9:7};
      return this.random()<.5?{left:trade,right:recruits,lucky:false}:{left:recruits,right:trade,lucky:false};
    }
    return this.random()<.5?{left:mult,right:add,lucky}:{left:add,right:mult,lucky};
  }
  plan(index:number,army:number,power:number,seconds:number,playerLane:Lane=1):WavePlan{
    const lane=(this.random()<.7?playerLane:-playerLane) as Lane;
    const p=this.performance,pace=this.pace(index),pacing=this.pacing(seconds),timePressure=1+pacing.ramp;
    const margin=4+Math.floor(this.random()*4);
    const targetSurvivors=pace==='close'?margin:pace==='surge'?Math.max(-5,Math.round(army*.18)-seconds/90):Math.max(margin,Math.round(army*(pace==='relief'?.74:.53)));
    const count=Math.round(Math.max(6,army-margin+clamp(Math.round((p.killRate-2)*.6),-2,2)+(pace==='surge'?army*.15:0)));
    const shooterFraction=pace==='relief'?.10:pace==='surge'?.34:.20+.06*p.skill;
    const shooters=Math.max(index===1?0:1,Math.round(count*shooterFraction));
    const speed=4.2+Math.min(2.4,seconds/100),gap=34+(pace==='relief'?4:0);
    const exposure=gap/(PLAYER_SPEED+speed),fireInterval=Math.max(.65,(pace==='surge'?1.15:1.75)/(1+seconds/600));
    const predictedRanged=shooters*Math.max(1,exposure/fireInterval)*p.rangedHitRate;
    const allowableContacts=Math.max(0,army-targetSurvivors-predictedRanged)/Math.max(.35,p.contactRate);
    const wantedKills=clamp(count-allowableContacts,Math.max(1,count*.12),count*.90);
    const base=1.9*Math.pow(timePressure,1.3);
    const theoretical=(.8*squadDps(power,army)*clamp(p.accuracy,.25,.85)+.2*p.killRate*base)*exposure;
    const growthPressure=1+.45*Math.log2(1+army/80);
    const hp=clamp(theoretical/wantedKills,base*.65,base*2.7)*(pace==='surge'?1.16:1)*growthPressure*pacing.pressure;
    // Measured kills/s blended with a damage / time-to-contact model.
    const predictedKills=Math.min(count,.65*theoretical/hp+.35*p.killRate*exposure);
    if(index>=this.nextGiant&&pace!=='relief'){
      this.nextGiant=index+4+Math.floor(this.random()*3);this.last='surge';
      const giantSpeed=1.55+Math.min(.65,seconds/300),giantGap=36;
      const giantExposure=giantGap/(PLAYER_SPEED+giantSpeed);
      // One larger target uses the squad's actual new DPS, observed accuracy and time to contact.
      const expectedAccuracy=clamp(p.accuracy+.18,.4,.92);
      const pressure=(pace==='surge'?1.12:pace==='close'?1.02:.88)*(1+Math.min(.3,seconds/1200));
      const giantHp=Math.max(8,squadDps(power,army)*giantExposure*expectedAccuracy*pressure*Math.sqrt(growthPressure)*pacing.pressure);
      return {lane,kind:'giant',index,pace,count:1,shooters:0,hp:giantHp,speed:giantSpeed,gap:giantGap,fireInterval,scale:2.6,contactDamage:1,targetSurvivors,predictedKills:1,exposure:giantExposure,skill:p.skill};
    }
    // More bodies, less health per body: the wave is a dense stream, not a row of tanks.
    const density=pace==='relief'?2.4:pace==='surge'?3.8:3.2;
    const streamCount=clamp(Math.round(count*density),24,180);
    const streamHp=Math.max(.22,hp*.72/(streamCount/count));
    const streamShooters=Math.min(8,Math.max(1,Math.round(shooters*.65)));
    return {lane,kind:'formation',scale:.8,contactDamage:1,index,pace,count:streamCount,shooters:streamShooters,hp:streamHp,speed,gap,fireInterval,targetSurvivors,predictedKills:Math.min(streamCount,.65*theoretical/streamHp+.35*p.killRate*exposure),exposure,skill:p.skill};
  }
  observe(sample:{shots:number;hits:number;kills:number;seconds:number;distance:number;spawned:number;contacts:number;enemyShots:number;enemyHits:number},giant=false){
    if(sample.seconds<.2||sample.spawned===0)return;
    const p=this.performance,a=.22;
    const accuracy=clamp(sample.hits/Math.max(1,sample.shots),0,1),cleared=sample.kills/sample.spawned;
    const distance=sample.kills?sample.distance/sample.kills:p.killDistance;
    const dodge=1-sample.enemyHits/Math.max(1,sample.enemyShots);
    const skill=clamp(.30*accuracy+.35*cleared+.20*clamp(distance/25,0,1)+.15*dodge,.05,.95);
    p.skill+=(skill-p.skill)*a;p.accuracy+=(accuracy-p.accuracy)*a;
    if(!giant)p.killRate+=(sample.kills/sample.seconds-p.killRate)*a;p.killDistance+=(distance-p.killDistance)*a;
    const contacts=sample.spawned-sample.kills;
    if(contacts>0&&!giant)p.contactRate+=(sample.contacts/contacts-p.contactRate)*a;
    if(sample.enemyShots>0)p.rangedHitRate+=(sample.enemyHits/sample.enemyShots-p.rangedHitRate)*a;
    p.contactRate=clamp(p.contactRate,.25,1);p.rangedHitRate=clamp(p.rangedHitRate,.1,.95);
  }
}
