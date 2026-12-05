import {AMMO_START,AMMO_CAPACITY,AMMO_REFILL,AMMO_INTERVAL,AMMO_LEAD,AMMO_LOW,AmmoSupply,ammoCost,type AmmoPickup} from './ammo';
import {planVolley} from './volley';
import {roundSpec,roundOffers,roundDelay,roundReward,type RoundOffer} from './rounds';
import {RoundDirector,roundSlots,BREAKOUT_GAP,HORDE_COLUMNS,ENEMY_HORIZON,APPROACH_BOOST,HORDE_LEAD,type GroupSlot,type GroupSpec} from './round-director';
import {OPENING,planClash,type Pattern,type Entry,type Bridge} from './encounter-sequence';
import {weaponUnlocked,trialAvailable,TRIAL_SECONDS,parseTrials} from './career';
import {skyRaidLoss,type SkyRaider,type SkyRaidReport} from './sky-raid';
import {PROJECTILE_TRAVEL,rangedDamage} from './projectiles';
import {forecastSpawn,weaponDps,type SpawnForecast,type SpawnContext} from './spawn-forecast';
import {budgetEncounter} from './encounter-budget';
import {runReward} from './economy';
import {WEAPONS,WEAPON_MODES,WEAPON_DURATION,RUN_WEAPON_COST,type WeaponMode,type GateChoice} from './weapons';
import {TroopFormation,type Troop} from './troops';
import {EnemyGrid} from './enemy-grid';
import {INFANTRY_SEPARATION,fluidStep,blobSlots,rankSlots,ENEMY_SPACING,DENSE_SPACING,CROWD_HALF_WIDTH,type CrowdBlocker} from './crowd-fluid';
import { VISIBLE_SQUAD,ARMY_CAP,SOLDIER_SCALE,LANE_X,type Lane,FIRE_INTERVAL,PLAYER_SPEED,MANEUVER_BACK,MANEUVER_FORWARD,MANEUVER_SPEED,bulletDamage,squadDps,coastConfig,shotCount,startingArmy } from './progression';
import { Director,initialPerformance,clamp,type Performance,type WavePlan } from './director';
export {upgradeCost} from './progression';
export type Phase='ready'|'playing'|'paused'|'shopping'|'overrun'|'lost';
export type Save={version:3;tutorialComplete:boolean;completedRuns:number;weaponTrials:WeaponMode[];locale?:string;coins:number;army:number;power:number;best:number;sound:boolean;bestTime:number;bestWave:number;runs:number;lossStreak:number;performance:Performance};
export const freshSave=():Save=>({version:3,tutorialComplete:false,completedRuns:0,weaponTrials:[],coins:0,army:0,power:0,best:0,sound:true,bestTime:0,bestWave:0,runs:0,lossStreak:0,performance:initialPerformance()});
export function parseSave(raw:string|null):Save{
  if(!raw)return freshSave();const x=JSON.parse(raw),s=freshSave();
  if(!x||![1,2,3].includes(x.version))throw new Error('Salvataggio non compatibile');
  for(const key of ['coins','army','power','best'] as const){if(!Number.isSafeInteger(x[key])||x[key]<0)throw new Error('Salvataggio non valido');s[key]=x[key];}
  s.sound=x.sound!==false;
  if(typeof x.locale==='string'&&['it','en','es','pt-BR','fr','de','ru','zh-Hans','ja','ko'].includes(x.locale))s.locale=x.locale;
  if(x.version===3){
    for(const key of ['bestTime','bestWave','runs','lossStreak'] as const){if(!Number.isFinite(x[key])||x[key]<0)throw new Error('Statistiche non valide');s[key]=Math.min(1e9,x[key]);}
    for(const key of Object.keys(s.performance) as (keyof Performance)[]){if(!Number.isFinite(x.performance?.[key])||x.performance[key]<0)throw new Error('Profilo non valido');s.performance[key]=clamp(x.performance[key],0,key==='killRate'?100:key==='killDistance'?40:1);}
  }
  s.tutorialComplete=typeof x.tutorialComplete==='boolean'?x.tutorialComplete:s.runs>0;
  s.completedRuns=Number.isSafeInteger(x.completedRuns)&&x.completedRuns>=0?Math.min(x.completedRuns,1e9):(s.runs>0?6:0);
  s.weaponTrials=x.weaponTrials===undefined&&s.runs>0?[...WEAPON_MODES]:parseTrials(x.weaponTrials);
  return s;
}
export const applyGate=(count:number,op:string,value:number)=>clamp(op==='×'?count*value:op==='+'?count+value:count-value,1,ARMY_CAP);
export type Encounter='swarm'|'giant'|'shooters';
export type Gate={encounter?:Encounter;threatLane?:Lane;deployed?:boolean;id:number;distance:number;passed:boolean;lucky:boolean;left:GateChoice;right:GateChoice};
export type Enemy={weight?:number;caged?:boolean;escaped?:boolean;facing?:number;entry?:Entry;lane:Lane;id:number;x:number;distance:number;hp:number;maxHp:number;speed:number;charging:boolean;boss:boolean;dead:boolean;shooter:boolean;fireTimer:number;wave:number;slotX:number;slotZ:number;scale:number;radius:number;contactDamage:number};
export type EnemyFormation={approachGap?:number;caged?:boolean;spacing?:number;ambient?:boolean;releaseAt?:number;lane:Lane;wave:number;x:number;distance:number;speed:number;halfWidth:number;hp:number;unitHp:number;columns:number};
export type Bullet={empowered?:boolean;id:number;x:number;distance:number;damage:number;dead:boolean;delay?:number;launched?:boolean;blastLimit?:number;explosionSound?:boolean;flight?:number;flightTime?:number;origin?:number;landing?:number;travelled?:number;range?:number;vx?:number;y?:number;scale?:number;troopId?:number;lane?:Lane;weapon?:WeaponMode;remainingHits?:number;hitIds?:number[];retention?:number};
export type EnemyBullet=Bullet&{vx:number;vz:number;victimId?:number;targetX?:number;targetDistance?:number;startX?:number};
export type GameEvent={type:'ammo'|'ammo-empty'|'pickup'|'barricade-hit'|'barricade-break'|'gate-grow'|'heart'|'rescue'|'round-clear'|'guard'|'entry-land'|'crate-break'|'ability'|'breach'|'tutorial'|'airdrop'|'drop-land'|'drop-contact'|'muzzle'|'powerup'|'explosion'|'shot'|'enemy-shot'|'gate'|'hit'|'kill'|'hurt'|'wave'|'pressure'|'obstacle'|'end';x:number;distance:number;silent?:boolean;text?:string;gain?:number;multiplier?:boolean;weapon?:WeaponMode;rejected?:boolean;fallen?:{id:number;scale:number};victim?:{id:number;scale:number;blastX:number;blastDistance:number};troops?:number;loss?:number;casualties?:Troop[];muzzles?:{x:number;y:number;distance:number}[]};
export type ObstacleChoice={kind:'wall'|'bars'|'open';cost:number};
export type Obstacle={id:number;distance:number;passed:boolean;brokenLane?:Lane;left:ObstacleChoice;right:ObstacleChoice};
export type ShootPowerup={id:number;lane:Lane;distance:number;hp:number;maxHp:number;reward:'giant'|'troops'|'heavy'|'grenade'|'tank';collected:boolean};
/** One "+1" block of the recruit corridor: passing through it in its lane adds troops. */
export type Pickup={id:number;lane:Lane;distance:number;value:number;taken:boolean};
/** Shootable barricade holding a caged horde; it breaks open by itself at BREAKOUT_GAP. */
export type Barricade={id:number;lane:Lane;distance:number;hp:number;maxHp:number;waves:number[]};
export type Metrics={shots:number;hits:number;kills:number;seconds:number;distance:number;spawned:number;contacts:number;enemyShots:number;enemyHits:number;losses:number;nearKills:number;midKills:number;farKills:number;pressureShots:number;pressureHits:number};
/** Each escaped group costs one heart; the last one starts the defeat sequence. */
export const HEARTS=3;
export const RESCUE_TROOPS=10;
/** Bullet hits needed to raise a growing gate by one. */
export const GROW_HITS=4;
export const TANK_SECONDS=15;
export const BARRICADE_DISPLAY=10;
const metrics=():Metrics=>({shots:0,hits:0,kills:0,seconds:0,distance:0,spawned:0,contacts:0,enemyShots:0,enemyHits:0,losses:0,nearKills:0,midKills:0,farKills:0,pressureShots:0,pressureHits:0});
export class Game{
  overrun:{age:number;rear:number;army:number;shotTimer:number;attackers:number[];targeted:Set<number>;fireAt:number|null}|undefined;
  rounds=false;round=0;roundCoins=0;roundPower=0;guard=0;shopOffers:RoundOffer[]=[];
  roundStarted=0;roundSpawned=0;roundIntensity=0;roundLastReward=0;
  roundDirector:RoundDirector|undefined;roundSlots:GroupSlot[]=[];private slotRound=0;private roundHoldUntil=0;rescueUsed=false;peakArmy=0;
  groupTrack=new Map<number,{spawnedAt:number;eta:number;contacts:number;army:number;heart:boolean}>();
  private roundNextAt=0;private roundLastSpawn=0;private roundKills=0;private roundLosses=0;private roundSupply=false;
  get damageMultiplier(){return 1+this.roundPower*.15;}
  get roundProgress(){return this.rounds?Math.min(1,this.roundSpawned/roundSpec(this.round).groups):0;}
  defense=HEARTS;abilityCharge=0;abilityUntil=0;guided=false;trialMode:WeaponMode|undefined;
  private tutorialStep=0;private nextTutorialWave=0;
  choreographed=false;bridges:Bridge[]=[];
  encounterHistory:{at:number;kind:Pattern;army:number;waves:number[];predictedLoss:number}[]=[];
  private encounterSerial=0;private openingStep=0;private nextEncounterAt=0;private highArmySeconds=0;private lastEncounterArmy=12;private supplyAt=0;private nextPreviewAt=0;
  private stagedGroups:{at:number;lane:Lane;count:number;gap:number;hp:number;speed:number;shooters:number;bridge?:Bridge;boss?:boolean}[]=[];
  ammo=AMMO_START;ammoPickups:AmmoPickup[]=[];ammoSupply=new AmmoSupply(1);private ammoId=0;
  pickups:Pickup[]=[];barricades:Barricade[]=[];tankUntil=0;private tankShot=0;private pickupId=0;
  /** Fractional coins and charge from dense crowds, whose units weigh less than one enemy. */
  private coinCarry=0;private chargeCarry=0;
  get tankActive(){return this.elapsed<this.tankUntil;}
  /** Units on screen follow the real count up to VISIBLE_SQUAD; replacements run in from behind. */
  syncTroops(){this.troops.sync(Math.min(VISIBLE_SQUAD,this.soldiers));}
  get abilityActive(){return this.elapsed<this.abilityUntil;}
  get abilitySeconds(){return Math.max(0,Math.ceil(this.abilityUntil-this.elapsed));}
  get tutorialActive(){return this.guided&&this.elapsed<60;}
  get tutorialHint(){
    if(!this.tutorialActive)return '';
    if(this.elapsed<5)return 'La squadra spara da sola. Difendi il ponte!';
    if(this.elapsed<16)return 'Trascina verso il +5 per reclutare soldati.';
    if(this.elapsed<30)return 'Spara alla cassa: a zero ottieni il lanciabombe.';
    if(this.elapsed<45)return 'Arriva un’orda! Usa le esplosioni e carica la raffica.';
    return 'Scegli: rinforzi o arma. Guarda il prossimo nemico.';
  }
  activateAbility(){
    if(this.phase!=='playing'||this.abilityCharge<100||this.abilityActive||this.ammo<=0)return false;
    this.abilityCharge=0;this.abilityUntil=this.elapsed+5;this.shotTimer=0;
    this.events.push({type:'ability',x:this.x,distance:this.playerDistance,text:'RAFFICA SPECIALE'});return true;
  }
  private breach(enemy:Enemy){
    if(this.phase!=='playing'||this.overrun)return;
    this.defense=Math.max(0,this.defense-1);
    const track=this.groupTrack.get(enemy.wave);if(track)track.heart=true;
    if(this.defense>0){
      // The whole group runs past: one heart per group, never a chain of losses.
      for(const e of this.enemies)if(!e.dead&&e.wave===enemy.wave){e.escaped=true;e.shooter=false;}
      this.events.push({type:'heart',x:enemy.x,distance:enemy.distance,troops:this.defense});
      if(this.rounds){this.roundIntensity=1;this.roundNextAt=Math.max(this.roundNextAt,this.elapsed+2.5);}
      return;
    }
    this.phase='overrun';this.bullets=[];this.enemyBullets=[];this.giantUntil=0;this.abilityUntil=0;
    const attackers=this.enemies.filter(e=>!e.dead&&!e.entry&&e.wave===enemy.wave).sort((a,b)=>a.distance-b.distance).slice(0,10);
    this.overrun={age:0,rear:this.playerDistance-Math.max(2,this.troops.depth)-2.4,army:this.troops.units.length,shotTimer:0,attackers:attackers.map(e=>e.id),targeted:new Set(),fireAt:null};
    this.events.push({type:'breach',x:enemy.x,distance:enemy.distance});
    this.endReason='La difesa del ponte è caduta. Intercetta i gruppi in entrambe le corsie.';
  }
  private updateOverrun(dt:number){
    const sequence=this.overrun!;sequence.age+=dt;
    // Freeze the road and active-play clock. Recruits finish joining the stranded squad.
    if(sequence.fireAt===null||sequence.age<sequence.fireAt)this.troops.update(dt,0,this.troops.center(this.x));
    const attackers=sequence.attackers.map(id=>this.enemies.find(e=>e.id===id)!).filter(Boolean);
    for(let i=0;i<attackers.length;i++){
      const e=attackers[i],destination=sequence.rear-Math.floor(i/5)*.7;
      e.distance=Math.max(destination,e.distance-dt*18);
      if(e.distance<=destination+.05){
        const aim=Math.PI+Math.atan2(this.troops.center(this.x)-e.x,this.playerDistance-e.distance);
        e.facing=(e.facing??0)+(aim-(e.facing??0))*Math.min(1,dt*9);
        sequence.fireAt??=sequence.age+.2;
      }
    }
    if(sequence.fireAt!==null&&sequence.age>=sequence.fireAt){
      sequence.shotTimer-=dt;
      // Several shots may share a frame, so the volley length does not depend on frame rate.
      while(sequence.shotTimer<=0){
        const victim=this.troops.units.filter(u=>!sequence.targeted.has(u.id)).sort((a,b)=>a.z-b.z)[0];
        const ready=attackers.filter((e,i)=>e.distance<=sequence.rear-Math.floor(i/5)*.7+.05&&(e.facing??0)>1.5);
        if(victim&&ready.length){
          const shooter=ready[sequence.targeted.size%ready.length];sequence.targeted.add(victim.id);
          const targetX=this.troops.center(this.x)+victim.x,targetDistance=this.playerDistance+victim.z;
          const flightTime=.2+Math.min(.12,Math.abs(targetDistance-shooter.distance)/50);
          this.enemyBullets.push({id:this.id++,x:shooter.x,startX:shooter.x,distance:shooter.distance,origin:shooter.distance,targetX,targetDistance,victimId:victim.id,damage:1,dead:false,vx:(targetX-shooter.x)/flightTime,vz:(targetDistance-shooter.distance)/flightTime,flight:0,flightTime});
          this.events.push({type:'enemy-shot',x:shooter.x,distance:shooter.distance});
          // The whole defeat volley lasts under a second, whatever the squad size.
          sequence.shotTimer+=Math.max(.015,.7/sequence.army);
        }else{sequence.shotTimer=Math.max(sequence.shotTimer,0);break;}
      }
    }
    for(const bullet of this.enemyBullets){
      bullet.flight=(bullet.flight??0)+dt;const t=Math.min(1,bullet.flight/(bullet.flightTime??.35));
      bullet.x=bullet.startX!+(bullet.targetX!-bullet.startX!)*t;bullet.distance=bullet.origin!+(bullet.targetDistance!-bullet.origin!)*t;
      if(t>=1){
        bullet.dead=true;const index=this.troops.units.findIndex(u=>u.id===bullet.victimId);
        if(index>=0){const casualty={...this.troops.units.splice(index,1)[0]};this.soldiers=this.troops.units.length?this.soldiers-1:0;this.stats.losses++;this.waveStats.losses++;
          this.events.push({type:'hurt',x:this.troops.center(this.x)+casualty.x,distance:this.playerDistance+casualty.z,loss:1,troops:this.soldiers,casualties:[casualty]});}
      }
    }
    this.enemyBullets=this.enemyBullets.filter(b=>!b.dead);
    if(!this.soldiers&&!this.enemyBullets.length)this.finish();
  }

  skyRaiders:SkyRaider[]=[];skyRaids:SkyRaidReport[]=[];private nextSkyRaidAt=45;private skyRecoveryUntil=0;
  spawnForecasts:SpawnForecast[]=[];powerups:ShootPowerup[]=[];giantUntil=0;private giantShot=0;private nextGiantAt=180;private nextPowerup=26;private powerupId=0;
  get giantActive(){return this.elapsed<this.giantUntil;}
  get giantSeconds(){return Math.max(0,Math.ceil(this.giantUntil-this.elapsed));}
  runWeapon:WeaponMode|undefined;
  weapon:WeaponMode|undefined;weaponUntil=0;
  get activeWeapon(){return this.weaponUntil>this.elapsed?this.weapon:this.runWeapon;}
  get weaponSeconds(){return Math.max(0,Math.ceil(this.weaponUntil-this.elapsed));}
  phase:Phase='ready';distance=0;x=LANE_X;targetX=LANE_X;offset=0;targetOffset=0;soldiers=12;kills=0;earned=0;elapsed=0;shotTimer=0;id=0;wave=0;runCoins=0;newRecord=false;
  obstacles:Obstacle[]=[];private nextObstacle=24;private obstacleId=0;endReason='';
  get lane():Lane{return this.x<0?-1:1;}
  selectLane(lane:Lane){this.targetX=lane*LANE_X;}
  troops=new TroopFormation();formations=new Map<number,EnemyFormation>();private recoveryUntil=0;private emptyFieldTime=0;
  bullets:Bullet[]=[];enemyBullets:EnemyBullet[]=[];enemies:Enemy[]=[];gates:Gate[]=[];events:GameEvent[]=[];
  director!:Director;stats=metrics();waveStats=metrics();plans:WavePlan[]=[];waveResults:{wave:number;troops:number;losses:number;pace:string}[]=[];
  private nextGate=0;private lastGateDistance=0;private recordedWave=0;private gateId=0;
  constructor(public save:Save,private seed?:number){this.reset();}
  get config(){return coastConfig(this.elapsed);}
  get playerDistance(){return this.distance+this.offset;}
  get powerupBreather(){
    const gate=this.gates.find(g=>!g.passed&&g.id>0&&g.id%2===0);
    return this.elapsed<this.recoveryUntil||!!(gate&&gate.distance-this.playerDistance>=0&&gate.distance-this.playerDistance<=12);
  }
  get gateProgress(){const next=this.gates.find(g=>!g.passed);return next?clamp((this.playerDistance-this.lastGateDistance)/(next.distance-this.lastGateDistance),0,1):0;}
  reset(){
    this.overrun=undefined;
    this.rounds=false;this.round=0;this.roundCoins=0;this.roundPower=0;this.guard=0;this.shopOffers=[];this.roundIntensity=0;this.roundLastReward=0;
    this.choreographed=false;this.bridges=[];this.stagedGroups=[];this.encounterHistory=[];this.encounterSerial=0;this.openingStep=0;this.nextEncounterAt=0;this.highArmySeconds=0;this.supplyAt=0;this.nextPreviewAt=0;
    this.defense=HEARTS;this.roundDirector=undefined;this.roundSlots=[];this.slotRound=0;this.roundHoldUntil=0;this.rescueUsed=false;this.peakArmy=0;this.groupTrack.clear();this.abilityCharge=0;this.abilityUntil=0;this.guided=false;this.trialMode=undefined;this.tutorialStep=0;this.nextTutorialWave=0;
    this.skyRaiders=[];this.skyRaids=[];this.nextSkyRaidAt=45;this.skyRecoveryUntil=0;
    this.ammo=AMMO_START;this.ammoPickups=[];this.ammoId=0;this.ammoSupply=new AmmoSupply((this.seed??Math.floor(Math.random()*1e9))^0x51a7);
    this.pickups=[];this.barricades=[];this.tankUntil=0;this.tankShot=0;this.pickupId=0;this.coinCarry=0;this.chargeCarry=0;
    this.phase='ready';this.runWeapon=undefined;this.weapon=undefined;this.weaponUntil=0;this.distance=0;this.x=LANE_X;this.targetX=LANE_X;this.offset=0;this.targetOffset=0;this.soldiers=startingArmy(this.save.army);this.kills=0;this.earned=0;this.elapsed=0;this.shotTimer=0;this.id=0;this.wave=0;this.runCoins=0;this.newRecord=false;
    this.spawnForecasts=[];this.powerups=[];this.giantUntil=0;this.giantShot=0;this.nextGiantAt=180;this.nextPowerup=26;this.powerupId=0;
    this.obstacles=[];this.nextObstacle=24;this.obstacleId=0;this.endReason='';
    this.troops.reset(Math.min(VISIBLE_SQUAD,this.soldiers));this.formations.clear();this.recoveryUntil=0;this.emptyFieldTime=0;
    this.bullets=[];this.enemyBullets=[];this.enemies=[];this.gates=[];this.events=[];this.stats=metrics();this.waveStats=metrics();this.plans=[];this.waveResults=[];this.recordedWave=0;this.gateId=0;this.lastGateDistance=0;
    this.director=new Director(this.seed??((this.save.runs+1)*7919+Math.floor(Math.random()*1e8)),this.save.performance,this.save.lossStreak);
    this.nextGate=8;this.addGate();this.addPowerup();this.spawnWave(true);this.nextSkyRaidAt=38+this.director.random()*18;this.events=[];
  }
  private spendAmmo(cost:number){
    if(this.ammo<=0)return false;
    this.ammo=Math.max(0,this.ammo-cost);
    if(!this.ammo)this.events.push({type:'ammo-empty',x:this.x,distance:this.playerDistance});
    return true;
  }
  private updateAmmoSupply(){
    const supply=this.ammoSupply;
    const period=this.rounds?this.round:1+Math.floor(this.elapsed/30),changed=period!==supply.period;
    supply.begin(period,this.elapsed);
    if(supply.dry||this.elapsed<supply.nextAt)return;
    // Supplies are optional pickups, never an objective that delays the end of a round.
    if(this.rounds&&this.roundSpawned>=roundSpec(this.round).groups&&!this.enemies.some(e=>!e.dead))return;
    const preferred:Lane=changed||this.ammo<=AMMO_LOW?this.lane:supply.random()<.5?-1:1;
    const lead=changed?16:AMMO_LEAD;
    const blocked=(lane:Lane,distance:number)=>
      this.obstacles.some(o=>!o.passed&&(lane<0?o.left:o.right).kind==='wall'&&Math.abs(o.distance-distance)<6)
      ||this.barricades.some(b=>b.lane===lane&&Math.abs(b.distance-distance)<4)
      ||this.powerups.some(p=>!p.collected&&p.lane===lane&&Math.abs(p.distance-distance)<3)
      ||this.pickups.some(p=>!p.taken&&p.lane===lane&&Math.abs(p.distance-distance)<1.8)
      ||this.gates.some(g=>!g.passed&&Math.abs(g.distance-distance)<3)
      ||this.enemies.some(e=>!e.dead&&e.lane===lane&&Math.abs(e.distance-distance)<2);
    for(const offset of [0,4,-4,8])for(const lane of [preferred,-preferred as Lane]){
      const distance=this.playerDistance+lead+offset;
      if(blocked(lane,distance))continue;
      this.ammoPickups.push({id:this.ammoId++,lane,distance,amount:AMMO_REFILL,taken:false});
      supply.nextAt=this.elapsed+AMMO_INTERVAL+(supply.random()-.5);return;
    }
    supply.nextAt=this.elapsed+1;
  }
  private collectAmmo(){
    for(const crate of this.ammoPickups)if(!crate.taken&&this.playerDistance>=crate.distance){
      crate.taken=true;
      if(Math.abs(this.x-crate.lane*LANE_X)>1.25)continue;
      const before=this.ammo;this.ammo=Math.min(AMMO_CAPACITY,this.ammo+crate.amount);
      if(this.ammo>before){this.shotTimer=Math.min(this.shotTimer,0);this.events.push({type:'ammo',x:crate.lane*LANE_X,distance:crate.distance,gain:this.ammo-before});}
    }
    this.ammoPickups=this.ammoPickups.filter(p=>!p.taken||this.playerDistance-p.distance<5);
  }
  private killEnemy(enemy:Enemy,blast?:Bullet){
    if(enemy.dead)return;
    enemy.dead=true;const weight=enemy.weight??1;
    if(!this.abilityActive){this.chargeCarry+=enemy.boss?25:weight;const whole=Math.floor(this.chargeCarry+1e-9);this.chargeCarry-=whole;this.abilityCharge=Math.min(100,this.abilityCharge+whole);}
    this.kills++;this.stats.kills++;this.waveStats.kills++;
    const gap=Math.max(0,enemy.distance-this.playerDistance);this.stats.distance+=gap;this.waveStats.distance+=gap;
    const band=gap<10?'nearKills':gap<22?'midKills':'farKills';this.stats[band]++;this.waveStats[band]++;
    this.coinCarry+=enemy.boss?5:weight;const coins=Math.floor(this.coinCarry+1e-9);this.coinCarry-=coins;this.runCoins+=coins;
    this.events.push({type:'kill',x:enemy.x,distance:enemy.distance,fallen:{id:enemy.id,scale:enemy.scale},victim:blast?{id:enemy.id,scale:enemy.scale,blastX:blast.x,blastDistance:blast.distance}:undefined});
  }
  private damageFormation(target:Enemy,damage:number,blast?:Bullet,weapon?:WeaponMode){
    const mode=weapon??blast?.weapon;
    if(target.boss)damage*=mode==='sniper'?1.8:mode==='heavy'?1.4:mode==='grenade'?.7:1;
    const group=this.formations.get(target.wave);
    if(target.boss||!group){target.hp-=damage;if(target.hp<=0)this.killEnemy(target,blast);return;}
    // Infantry has one shared health pool. Meshes represent its remaining strength.
    const members=this.enemies.filter(e=>!e.dead&&!e.entry&&!e.boss&&e.wave===target.wave).sort((a,b)=>a.slotZ-b.slotZ||a.id-b.id);
    const protectedCount=this.enemies.filter(e=>!e.dead&&!!e.entry&&e.wave===target.wave).length;
    group.hp=Math.max(protectedCount*group.unitHp,group.hp-damage);
    const remaining=Math.ceil(Math.max(0,group.hp-1e-8)/group.unitHp);
    const losses=Math.max(0,members.length-Math.max(0,remaining-protectedCount));
    for(let i=0;i<losses;i++)this.killEnemy(members[i],blast);
  }
  private reformEnemies(dt:number){
    for(const group of this.formations.values()){
      // A caged horde still jostles behind its barricade; overpass entries wait for landing.
      if(!group.caged&&this.elapsed<(group.releaseAt??0))continue;
      const members=this.enemies.filter(e=>!e.dead&&!e.boss&&e.wave===group.wave);
      if(!members.length)continue;
      // Waiting ranks hold their broad front, then deform as they reach the fight.
      const spacing=group.spacing??ENEMY_SPACING,sway=Math.sin(this.elapsed*2.1+group.wave)*.12;
      // Stable spawn order avoids reassigning neighbours when a moving row crosses a rounding boundary.
      members.sort((a,b)=>a.id-b.id);
      const slots=rankSlots(members.length,spacing,CROWD_HALF_WIDTH);
      const contact=group.caged?0:clamp((12-(group.distance-this.playerDistance))/10,0,1);
      const loose=contact>0?blobSlots(members.length,spacing,CROWD_HALF_WIDTH):slots;
      const bodies=members.map((enemy,index)=>{
        const target=slots[index],wave=Math.sin(this.elapsed*3+target.z*.8)*.06;
        return {id:enemy.id,x:enemy.slotX,z:enemy.slotZ,tx:target.x+(loose[index].x-target.x)*contact+sway+wave,tz:target.z+(loose[index].z-target.z)*contact,enemy};
      });
      fluidStep(bodies,dt,{radius:INFANTRY_SEPARATION,stiffness:1,follow:5,halfWidth:CROWD_HALF_WIDTH+.1,minZ:group.caged||this.rounds?0:undefined,iterations:6});
      for(const b of bodies){b.enemy.slotX=b.x;b.enemy.slotZ=b.z;}
    }
  }
  /** Separate formations that catch one another: per-wave contacts alone cannot do this. */
  private separateEnemyGroups(dt:number){
    for(const lane of [-1,1] as const){
      const units=this.enemies.filter(e=>!e.dead&&!e.boss&&!e.entry&&!e.escaped&&e.lane===lane);
      if(new Set(units.map(e=>e.wave)).size<2)continue;
      const bodies=units.map(enemy=>({id:enemy.id,x:enemy.x-lane*LANE_X,z:enemy.distance,tx:0,tz:0,enemy}));
      fluidStep(bodies,dt,{radius:INFANTRY_SEPARATION,stiffness:1,follow:0,halfWidth:CROWD_HALF_WIDTH+.1,minZ:this.rounds&&lane===this.lane?this.playerDistance+.5:undefined,iterations:12});
      for(const b of bodies){
        const e=b.enemy,group=this.formations.get(e.wave);
        e.x=b.x+lane*LANE_X;e.distance=b.z;
        if(group){e.slotX=e.x-group.x;e.slotZ=e.distance-group.distance;}
      }
    }
  }
  private explode(bullet:Bullet){
    bullet.dead=true;this.events.push({type:'explosion',x:bullet.x,distance:bullet.distance,silent:bullet.explosionSound===false});
    for(const target of this.powerups)if(!target.collected&&target.hp>0&&target.lane===bullet.lane&&Math.abs(target.distance-bullet.distance)<3)this.hitPowerup(target,bullet.empowered?10:6);
    const impactDamage=rangedDamage(bullet.damage,Math.max(0,bullet.distance-(bullet.origin??bullet.distance)),bullet.range);
    for(const barricade of [...this.barricades])if(barricade.lane===bullet.lane&&Math.abs(barricade.distance-bullet.distance)<3)this.hitBarricade(barricade,impactDamage,bullet.x);
    let hit=false;const damageByGroup=new Map<number,{target:Enemy;damage:number}>();
    for(const enemy of this.enemies){
      if(enemy.dead||enemy.entry||enemy.escaped||enemy.caged||enemy.lane!==bullet.lane)continue;
      const distance=Math.hypot(enemy.x-bullet.x,enemy.distance-bullet.distance);
      if(distance>(bullet.empowered?4.5:3)+enemy.radius)continue;
      // Walls shield targets from explosions as well as direct projectiles.
      if(this.obstacles.some(o=>(enemy.lane===-1?o.left:o.right).kind==='wall'&&o.distance>Math.min(bullet.distance,enemy.distance)&&o.distance<Math.max(bullet.distance,enemy.distance)))continue;
      const damage=impactDamage*Math.max(.35,1-distance/5);hit=true;
      const group=this.formations.get(enemy.wave);
      if(!enemy.boss&&group){const entry=damageByGroup.get(enemy.wave);if(entry)entry.damage=Math.max(entry.damage,damage);else damageByGroup.set(enemy.wave,{target:enemy,damage});}
      else this.damageFormation(enemy,damage,bullet);
    }
    // One blast has a bounded damage budget per formation, independent of crowd density.
    for(const raider of this.skyRaiders)if(raider.landed&&!raider.dead&&raider.lane===bullet.lane&&Math.hypot(raider.x-bullet.x,raider.distance-bullet.distance)<(bullet.empowered?4.5:3))this.hitSkyRaider(raider,rangedDamage(bullet.damage,bullet.travelled??Math.max(0,bullet.distance-(bullet.origin??bullet.distance)),bullet.range));
    for(const {target,damage} of damageByGroup.values()){
      const group=this.formations.get(target.wave)!;
      this.damageFormation(target,Math.min(damage,group.unitHp*(bullet.blastLimit??6)),bullet);
    }
    if(hit){this.stats.hits++;this.waveStats.hits++;}
  }
  private addGate(){
    const id=this.gateId++,distance=this.nextGate;
    if(id===0)this.gates.push({id,distance,passed:false,...this.director.gate(this.soldiers,this.elapsed)});
    else{
      const encounter:Encounter=(['swarm','giant','shooters'] as const)[(id-1)%3];
      const lane:Lane=this.director.random()<.5?-1:1,weapon:WeaponMode=encounter==='swarm'?'grenade':encounter==='giant'?'heavy':'piercing';
      const trade:GateChoice={op:'−',value:clamp(Math.round(this.soldiers*.1),2,5),weapon};
      const recruits:GateChoice={op:'+',value:this.soldiers<16?10:7};
      this.gates.push({id,distance,passed:false,lucky:false,encounter,threatLane:lane,left:lane===-1?trade:recruits,right:lane===1?trade:recruits});
    }
    this.nextGate+=70;
  }
  private addObstacle(){}
  private addPowerup(reward?:ShootPowerup['reward'],lane:Lane=this.lane,distance=this.nextPowerup,hp=50){
    const id=this.powerupId++;
    this.powerups.push({id,lane,distance,hp,maxHp:hp,reward:reward??(id%2?'heavy':'troops'),collected:false});
    if(!reward)this.nextPowerup+=60;
  }
  private hitPowerup(target:ShootPowerup,hits:number){
    if(target.collected||target.hp<=0)return;
    // The painted number counts hits: one per bullet, more for an explosion.
    target.hp=Math.max(0,target.hp-Math.max(1,Math.round(hits)));
    if(target.hp===0){this.events.push({type:'crate-break',x:target.lane*LANE_X,distance:target.distance});this.collectPowerup(target);}
  }
  private hitBarricade(barricade:Barricade,damage:number,x:number){
    if(!this.barricades.includes(barricade))return;
    barricade.hp=Math.max(0,barricade.hp-damage);
    this.events.push({type:'barricade-hit',x,distance:barricade.distance});
    if(barricade.hp<=0)this.releaseHorde(barricade,true);
  }
  /** Shot down: the horde charges from far away. Broken out: it is already close. */
  private releaseHorde(barricade:Barricade,shot:boolean){
    this.barricades=this.barricades.filter(b=>b!==barricade);
    for(const wave of barricade.waves){
      const group=this.formations.get(wave);if(group){group.caged=undefined;group.releaseAt=this.elapsed;}
      for(const e of this.enemies)if(e.wave===wave&&!e.dead){e.caged=undefined;if(e.shooter)e.fireTimer=.6+(e.id%5)*.3;}
    }
    if(shot){this.coinCarry+=3;}
    this.events.push({type:'barricade-break',x:barricade.lane*LANE_X,distance:barricade.distance,text:shot?'shot':'breakout'});
  }
  /** Horde finale: barricade and caged waves in one lane, "+1" corridor and a reward crate in the other. */
  private placeHorde(spec:GroupSpec,waves:number[],lead=0){
    const segment=spec.segment!,lane=spec.lane,other=(-lane) as Lane,base=this.playerDistance+lead;
    this.barricades.push({id:this.id++,lane,distance:base+segment.barrierGap,hp:segment.barrierHp,maxHp:segment.barrierHp,waves});
    const {from,to,step,value}=segment.corridor;
    for(let gap=from;gap<=to+1e-6;gap+=step)this.pickups.push({id:this.pickupId++,lane:other,distance:base+gap,value,taken:false});
    if(segment.container)this.addPowerup(segment.container.reward,other,base+segment.container.gap,segment.container.hp);
  }
  /** Shots into a growing gate raise its value, at the cost of not shooting the enemies behind it. */
  private growGate(gate:Gate,lane:Lane,x:number){
    const choice=lane<0?gate.left:gate.right;if(!choice.grow)return;
    choice.charge=(choice.charge??0)+1;
    if(choice.charge>=GROW_HITS){choice.charge=0;choice.value=Math.min(choice.grow,choice.value+1);}
    this.events.push({type:'gate-grow',x,distance:gate.distance});
  }
  private collectPowerup(target:ShootPowerup){
    if(target.collected||target.hp>0)return;
    target.collected=true;
    if(target.reward==='giant'){this.giantUntil=this.elapsed+20;this.giantShot=0;this.nextGiantAt=Math.max(this.nextGiantAt,this.elapsed+180);}
    else if(target.reward==='tank'){this.tankUntil=this.elapsed+TANK_SECONDS;this.tankShot=0;}
    else if(target.reward==='heavy'||target.reward==='grenade'){this.weapon=target.reward;this.weaponUntil=this.elapsed+(target.reward==='grenade'?24:8);}
    else{this.soldiers=Math.min(ARMY_CAP,this.soldiers+5);this.syncTroops();}
    this.events.push({type:'powerup',x:target.lane*LANE_X,distance:target.distance,text:target.reward==='tank'?'CARRO ARMATO':target.reward==='giant'?'GIGANTE ALLEATO · 20 s':target.reward==='heavy'?'COLPI PESANTI':target.reward==='grenade'?'LANCIABOMBE':'RINFORZI +5'});
  }
  private trySkyRaid(){
    if(this.tutorialActive||this.skyRaiders.length||this.elapsed<this.nextSkyRaidAt||this.elapsed<this.skyRecoveryUntil||this.soldiers<20||this.powerupBreather)return false;
    if(this.enemies.some(e=>!e.dead)||this.enemyBullets.some(b=>!b.dead))return false;
    const near=(distance:number)=>distance>=this.playerDistance-1&&distance-this.playerDistance<PLAYER_SPEED*5;
    if(this.gates.some(g=>!g.passed&&near(g.distance))||this.powerups.some(p=>!p.collected&&near(p.distance))||near(this.nextPowerup))return false;
    const count=skyRaidLoss(this.soldiers,this.director.random()),lane=this.lane,center=lane*LANE_X;
    this.skyRaids.push({startedAt:this.elapsed,startArmy:this.soldiers,plannedLoss:count,actualLoss:0});if(this.skyRaids.length>16)this.skyRaids.shift();
    this.skyRaiders=Array.from({length:count},(_,i)=>{
      const row=Math.floor(i/5),columns=Math.min(5,count-row*5),slotX=((i%5)-(columns-1)/2)*.55;
      return {id:this.id++,x:center+slotX,distance:this.playerDistance+PLAYER_SPEED*1.6+7+row*.65,slotX,gap:7+row*.65,y:12,age:0,delay:i/Math.max(1,count-1)*.5,landed:false,dead:false,scale:SOLDIER_SCALE,lane,hp:1,maxHp:1,warning:1.6};
    });
    this.events.push({type:'airdrop',x:center,distance:this.playerDistance+7,text:lane===-1?'INCURSIONE A SINISTRA · CAMBIA CORSIA':'INCURSIONE A DESTRA · CAMBIA CORSIA'});
    return true;
  }
  private hitSkyRaider(enemy:SkyRaider,damage:number){
    if(enemy.dead||!enemy.landed)return;enemy.hp-=damage;
    if(enemy.hp<=0){enemy.dead=true;this.kills++;this.stats.kills++;this.stats.nearKills++;this.runCoins++;if(!this.abilityActive)this.abilityCharge=Math.min(100,this.abilityCharge+1);this.events.push({type:'kill',x:enemy.x,distance:enemy.distance,fallen:{id:enemy.id,scale:enemy.scale}});}
  }
  private updateSkyRaid(dt:number){
    if(!this.skyRaiders.length)return;
    const report=this.skyRaids.at(-1)!;
    for(const enemy of this.skyRaiders){
      if(enemy.dead)continue;enemy.age+=dt;
      const fall=Math.max(0,enemy.age-enemy.warning-enemy.delay)/.75;
      enemy.y=12*(1-Math.min(1,fall*fall));
      if(fall>=1){
        if(!enemy.landed){enemy.landed=true;this.events.push({type:'drop-land',x:enemy.x,distance:enemy.distance});}
        enemy.distance-=dt*5;
      }
      if(enemy.landed&&enemy.distance<=this.playerDistance+.65){
        enemy.dead=true;
        if(enemy.lane===this.lane&&Math.abs(enemy.x-this.troops.center(this.x))<this.troops.halfWidth+.4&&this.soldiers>0){
          this.loss(1,enemy.x,true);this.stats.contacts++;report.actualLoss++;
          this.events.push({type:'drop-contact',x:enemy.x,distance:enemy.distance,fallen:{id:enemy.id,scale:enemy.scale}});
        }
        // Incursions target the squad; successfully dodged drops do not damage bridge defense.
      }
    }
    this.skyRaiders=this.skyRaiders.filter(e=>!e.dead);
    if(!this.skyRaiders.length){
      report.finishedAt=this.elapsed;report.endArmy=this.soldiers;
      this.skyRecoveryUntil=this.elapsed+3;this.recoveryUntil=Math.max(this.recoveryUntil,this.skyRecoveryUntil);
      this.nextSkyRaidAt=this.elapsed+48+this.director.random()*26;
    }
  }
  private spawnContext():SpawnContext{
    const recent=this.waveResults.slice(-3);
    const pending:ShootPowerup={id:-1,lane:this.lane,distance:this.nextPowerup,hp:50,maxHp:50,collected:false,reward:this.powerupId%2?'heavy':'troops'};
    return {army:this.soldiers,readyArmy:this.troops.units.filter(u=>!u.joining).length,power:this.save.power,runWeapon:this.runWeapon,
      weapon:this.weapon,weaponRemaining:this.weaponSeconds,giantRemaining:this.giantSeconds,elapsed:this.elapsed,distance:this.playerDistance,
      progress:this.director.pacing(this.elapsed).progress,accuracy:this.director.performance.accuracy,
      recentLosses:recent.reduce((sum,w)=>sum+w.losses,0)/Math.max(1,recent.length),gates:this.gates,powerups:[...this.powerups,pending]};
  }
  private spawnWave(opening=false,tutorial?:{count:number;gap:number;lane:Lane;hp:number;speed?:number;shooters?:number;boss?:boolean;weight?:number;dense?:boolean;caged?:boolean}){
    this.observeWave();const plan=this.director.plan(++this.wave,this.soldiers,this.save.power,this.elapsed,this.lane);
    if(opening){plan.count=clamp(this.soldiers*3,30,120);plan.shooters=1;plan.hp=.55;plan.gap=23;}
    const gate=!opening&&!tutorial?this.gates.find(g=>g.encounter&&!g.deployed&&g.distance-this.playerDistance<40&&g.distance>this.playerDistance-25):undefined;
    const massive=!opening&&!tutorial&&!gate&&this.wave%4===0;
    const mixed=massive||(!opening&&!tutorial&&!gate&&plan.kind==='giant'&&this.wave%2===0);
    if(gate){gate.deployed=true;plan.lane=gate.threatLane!;plan.gap=Math.max(34,gate.distance-this.playerDistance+30);plan.kind=gate.encounter==='giant'?'giant':'formation';plan.count=gate.encounter==='giant'?1:gate.encounter==='swarm'?100:45;plan.hp=gate.encounter==='giant'?80:.65;plan.scale=gate.encounter==='giant'?2.6:.8;plan.speed=gate.encounter==='giant'?1.6:3.2;plan.shooters=gate.encounter==='shooters'?4:0;}
    if(tutorial){plan.kind=tutorial.boss?'giant':'formation';plan.scale=tutorial.boss?2.6:.8;plan.count=tutorial.count;plan.gap=tutorial.gap;plan.lane=tutorial.lane;plan.hp=tutorial.hp;plan.shooters=tutorial.shooters??0;plan.speed=tutorial.speed??2.2;plan.pace='build';}

    if(mixed){plan.kind='formation';plan.count=massive?180:90;plan.hp=Math.min(1.1,Math.max(.35,plan.hp>5?.7:plan.hp));plan.speed=3.2;plan.gap=massive?52:40;plan.shooters=Math.min(5,plan.shooters);plan.contactDamage=1;}
    if(massive&&this.elapsed>=this.nextGiantAt&&!this.powerups.some(p=>!p.collected&&p.reward==='giant')){this.nextGiantAt=this.elapsed+180;this.addPowerup('giant',plan.lane,this.playerDistance+12);this.events.push({type:'powerup',x:plan.lane*LANE_X,distance:this.playerDistance,text:'ORDA IN ARRIVO · SBLOCCA IL GIGANTE'});}
    const context=this.spawnContext();
    if(plan.kind!=='giant')plan.speed=Math.min(plan.speed,3.2+context.progress);
    const forecast=forecastSpawn(plan,context);
    this.spawnForecasts.push(forecast);if(this.spawnForecasts.length>32)this.spawnForecasts.shift();
    const escortHp=this.rounds?0:budgetEncounter(plan,this.soldiers,this.save.power,this.runWeapon,context.progress,context.accuracy,mixed,forecast,this.director.pacing(this.elapsed).pressure);
    if(tutorial){plan.count=tutorial.count;plan.hp=tutorial.hp;plan.shooters=tutorial.shooters??0;plan.speed=tutorial.speed??2.2;}
    this.plans.push(plan);if(this.plans.length>32)this.plans.shift();this.waveStats=metrics();
    const obstacle=this.obstacles.find(o=>!o.passed&&o.distance<this.playerDistance+plan.gap+6);
    if(obstacle?.left.kind==='wall')plan.lane=1;else if(obstacle?.right.kind==='wall')plan.lane=-1;
    // Broad waiting ranks keep the road readable; contact deforms them without shrinking units.
    const dense=!!tutorial?.dense&&plan.kind!=='giant',caged=!!tutorial?.caged;
    const columns=plan.kind==='giant'?1:Math.min(plan.count,dense?HORDE_COLUMNS:5);
    const spacing=dense?DENSE_SPACING:ENEMY_SPACING;
    const slots=plan.kind==='giant'?undefined:rankSlots(plan.count,spacing,CROWD_HALF_WIDTH);
    const halfWidth=slots?Math.max(...slots.map(p=>Math.abs(p.x))):1.5;
    const center=plan.lane*LANE_X;
    this.formations.set(this.wave,{lane:plan.lane,wave:this.wave,x:center,distance:this.playerDistance+plan.gap,speed:plan.speed,halfWidth,hp:plan.hp*plan.count,unitHp:plan.hp,columns,spacing,caged:caged||undefined,releaseAt:caged?Infinity:undefined});
    for(let i=0;i<plan.count;i++){
      const shooter=i>=plan.count-plan.shooters;
      const slotX=slots?slots[i].x:0,slotZ=slots?slots[i].z:0;
      const scale=plan.kind==='giant'?plan.scale:SOLDIER_SCALE;
      this.enemies.push({lane:plan.lane,id:this.id++,x:center+slotX,distance:this.playerDistance+plan.gap+slotZ,hp:plan.hp,maxHp:plan.hp,speed:plan.speed,charging:true,boss:plan.kind==='giant',dead:false,shooter,fireTimer:.8+(i%5)*.37,wave:this.wave,slotX,slotZ,scale,radius:plan.kind==='giant'?1.5:Math.max(.12,scale*.65),contactDamage:plan.contactDamage,weight:tutorial?.weight,caged:caged||undefined});
    }
    if(mixed){this.enemies.push({id:this.id++,lane:plan.lane,x:center,distance:this.playerDistance+plan.gap-3,hp:escortHp,maxHp:escortHp,speed:plan.speed,charging:true,boss:true,dead:false,shooter:false,fireTimer:0,wave:this.wave,slotX:0,slotZ:-3,scale:2.1,radius:1.3,contactDamage:1});}
    this.stats.spawned+=plan.count+(mixed?1:0);this.waveStats.spawned=plan.count+(mixed?1:0);
    this.events.push({type:'wave',x:0,distance:this.playerDistance,text:plan.kind==='giant'?'GIGANTE IN ARRIVO':plan.pace==='surge'?'ASSALTO ELITE':plan.pace==='relief'?'RIPRENDI FIATO':plan.pace==='close'?'RESISTI ALL’ASSALTO':'NEMICI IN ARRIVO'});
  }
  private observeWave(){
    if(this.wave<=this.recordedWave)return;
    this.director.observe(this.waveStats,this.plans.at(-1)?.kind==='giant');this.recordedWave=this.wave;
    this.waveResults.push({wave:this.wave,troops:this.soldiers,losses:this.waveStats.losses,pace:this.plans.at(-1)?.pace??'build'});if(this.waveResults.length>32)this.waveResults.shift();
  }
  start(weapon?:WeaponMode,options:{guided?:boolean;trial?:boolean;choreographed?:boolean;rounds?:boolean}={}){
    if(this.phase!=='ready')return false;
    if(weapon&&!weaponUnlocked(this.save,weapon))return false;
    if(options.trial&&(!weapon||!trialAvailable(this.save,weapon)))return false;
    const cost=weapon&&!options.trial?RUN_WEAPON_COST[weapon]:0;
    if(!Number.isFinite(cost)||this.save.coins<cost)return false;
    this.save.coins-=cost;this.runWeapon=options.trial?undefined:weapon;
    if(options.trial&&weapon){this.save.weaponTrials.push(weapon);this.trialMode=weapon;this.weapon=weapon;this.weaponUntil=TRIAL_SECONDS;}
    if(weapon){
      const plan=this.plans[0],group=this.formations.get(1)!;
      const context=this.spawnContext(),forecast=forecastSpawn(plan,context);this.spawnForecasts[0]=forecast;
      budgetEncounter(plan,this.soldiers,this.save.power,weapon,0,this.director.performance.accuracy,false,forecast,this.director.pacing(0).pressure);
      plan.count=Math.min(plan.count,this.enemies.length);
      this.enemies=this.enemies.slice(0,plan.count);
      group.hp=plan.hp*plan.count;group.unitHp=plan.hp;group.speed=plan.speed;
      this.enemies.forEach((e,i)=>{e.hp=e.maxHp=plan.hp;e.speed=plan.speed;e.shooter=i>=plan.count-plan.shooters;});
      this.stats.spawned=this.waveStats.spawned=plan.count;
    }
    this.phase='playing';
    if(options.rounds)this.beginRounds();else if(options.choreographed)this.beginSequence(!!options.guided);else if(options.guided&&!this.save.tutorialComplete&&!weapon)this.beginTutorial();
    return true;
  }
  finish(){
    if(this.phase!=='playing'&&this.phase!=='paused'&&this.phase!=='shopping'&&this.phase!=='overrun')return;
    this.observeWave();this.phase='lost';this.newRecord=this.elapsed>this.save.bestTime;
    this.earned=runReward(this.elapsed,this.runCoins);this.save.coins+=this.earned;this.save.best=Math.max(this.save.best,this.kills);this.save.bestTime=Math.max(this.save.bestTime,this.elapsed);this.save.bestWave=Math.max(this.save.bestWave,this.rounds?this.round:this.wave);this.save.runs++;
    if(this.elapsed>=30)this.save.completedRuns++;
    if(this.guided&&this.elapsed>=60)this.save.tutorialComplete=true;
    this.save.lossStreak=this.elapsed<40?Math.min(4,this.save.lossStreak+1):0;this.save.performance={...this.director.performance};
    this.events.push({type:'end',x:0,distance:this.playerDistance});
  }
  private loss(amount:number,x:number,bypassPacing=false){const reserve=!bypassPacing&&this.tutorialActive?3:0;const damage=Math.min(Math.max(0,this.soldiers-reserve),amount);if(damage<=0)return;const casualties=this.troops.remove(Math.min(damage,this.troops.units.length),x-this.troops.center(this.x));this.soldiers-=damage;this.syncTroops();this.stats.losses+=damage;this.waveStats.losses+=damage;this.events.push({type:'hurt',x,distance:this.playerDistance,text:`−${damage}`,loss:damage,troops:this.soldiers,casualties});}
  private enemyFire(enemy:Enemy){
    // Aim once, with enough travel time to change lanes. Never steer a shot after launch.
    const speed=14,gap=Math.max(1,enemy.distance-.5-this.playerDistance-.65),flight=gap/(speed+PLAYER_SPEED);
    this.enemyBullets.push({id:this.id++,x:enemy.x,distance:enemy.distance-.5,damage:1,dead:false,vx:(this.troops.center(this.x)-enemy.x)/flight,vz:-speed});
    this.stats.enemyShots++;this.waveStats.enemyShots++;this.events.push({type:'enemy-shot',x:enemy.x,distance:enemy.distance});
  }
  private beginRounds(){
    this.rounds=true;this.guided=false;this.choreographed=false;this.pickups=[];this.barricades=[];this.enemies=[];this.formations.clear();this.gates=[];this.powerups=[];this.bullets=[];this.enemyBullets=[];this.events=[];this.wave=0;this.plans=[];this.recordedWave=0;this.stats=metrics();this.waveStats=metrics();
    this.nextSkyRaidAt=Infinity;this.nextPowerup=Infinity;this.nextGate=Infinity;
    // Health budgets use permanent upgrades only; purchases in the run retain their advantage.
    this.roundDirector=new RoundDirector(()=>this.director.random(),this.save.lossStreak);
    this.beginRound();
    // Opening hook: a ×3 portal on the current lane after 3 s, then a crowd to mow down.
    const boost:GateChoice={op:'×',value:3},small:GateChoice={op:'+',value:6};
    this.gates.push({id:this.gateId++,distance:this.playerDistance+PLAYER_SPEED*3,passed:false,lucky:true,left:this.lane<0?boost:small,right:this.lane<0?small:boost});
    this.roundNextAt=this.roundHoldUntil=this.elapsed+3.1;
  }
  private beginRound(){
    this.round++;this.roundStarted=this.elapsed;this.roundSpawned=0;this.roundNextAt=this.elapsed;this.roundLastSpawn=this.elapsed;this.roundSupply=false;this.roundKills=this.kills;this.roundLosses=this.stats.losses;this.roundIntensity=0;this.shopOffers=[];this.phase='playing';this.shotTimer=0;
    this.roundSlots=roundSlots(this.round,roundSpec(this.round).groups,()=>this.director.random());this.slotRound=this.round;
  }
  buyRoundOffer(id:RoundOffer['id']){
    if(this.phase!=='shopping')return false;
    const offer=this.shopOffers.find(o=>o.id===id);
    if(!offer||this.roundCoins<offer.price)return false;
    this.roundCoins-=offer.price;
    if(id==='recruits'){this.soldiers=Math.min(ARMY_CAP,this.soldiers+offer.amount);this.syncTroops();}
    if(id==='power')this.roundPower++;
    if(id==='guard')this.guard+=offer.amount;
    if(id==='weapon'){this.runWeapon=offer.weapon;this.weapon=undefined;this.weaponUntil=0;}
    this.beginRound();return true;
  }
  skipRoundShop(){if(this.phase!=='shopping')return false;this.beginRound();return true;}
  private completeRound(){
    if(this.roundSpawned<roundSpec(this.round).groups||this.enemies.some(e=>!e.dead)||this.enemyBullets.some(b=>!b.dead))return;
    if(this.gates.some(g=>!g.passed)||this.powerups.some(p=>!p.collected)||this.pickups.some(p=>!p.taken)||this.barricades.length)return;
    this.roundLastReward=roundReward(this.round,this.kills-this.roundKills);this.roundCoins+=this.roundLastReward;
    this.shopOffers=roundOffers(this.round,this.soldiers,this.runWeapon);this.phase='shopping';this.ammoPickups=[];this.bullets=[];this.bridges=[];this.giantUntil=0;this.tankUntil=0;this.pickups=[];
    if(!this.save.tutorialComplete){this.save.tutorialComplete=true;this.events.push({type:'tutorial',x:this.x,distance:this.playerDistance});}
    this.events.push({type:'round-clear',x:this.x,distance:this.playerDistance});
  }
  private updateRounds(dt:number){
    const spec=roundSpec(this.round),live=this.enemies.filter(e=>!e.dead);
    const losses=this.stats.losses-this.roundLosses;this.roundLosses=this.stats.losses;
    const close=live.filter(e=>!e.entry&&e.distance-this.playerDistance<14);
    this.roundIntensity=clamp(this.roundIntensity-dt*.12+losses*.14+close.length*dt*.012,0,1);
    this.bridges=this.bridges.filter(b=>b.distance>this.playerDistance-14);
    // Mid-round reinforcement is a visible lane decision, not a second weapon shop.
    if(!this.roundSupply&&this.roundSpawned>=Math.ceil(spec.groups/2)){
      this.roundSupply=true;
      // One side is a safe +6, the other starts low and grows with every few bullets it absorbs.
      if(this.soldiers<ARMY_CAP-6){const growing:GateChoice={op:'+',value:1,grow:99},safe:GateChoice={op:'+',value:10},side=this.director.random()<.5;
        this.gates.push({id:this.gateId++,distance:this.playerDistance+26,passed:false,lucky:false,left:side?growing:safe,right:side?safe:growing});}
      if(this.round%3===0)this.addPowerup(this.elapsed>=this.nextGiantAt?'giant':'troops',this.lane,this.playerDistance+24);
      if(this.powerups.some(p=>p.reward==='giant'))this.nextGiantAt=this.elapsed+180;
    }
    if(this.roundSpawned>=spec.groups||this.elapsed<this.roundHoldUntil)return;
    const near=live.some(e=>!e.entry&&e.distance-this.playerDistance<18);
    const empty=!live.length;
    // Clear victories shorten the wait. Under pressure, finish the engagement first.
    if(empty)this.roundNextAt=Math.min(this.roundNextAt,this.roundLastSpawn+roundDelay(this.roundIntensity,false,true));
    if(this.slotRound!==this.round){this.roundSlots=roundSlots(this.round,spec.groups,()=>this.director.random());this.slotRound=this.round;}
    // The static finale is placed HORDE_LEAD further out, and that much earlier.
    const finaleNext=this.roundSlots[this.roundSpawned]?.kind==='horde';
    if(this.elapsed<this.roundNextAt-(finaleNext?HORDE_LEAD/PLAYER_SPEED:0))return;
    if(near){this.roundNextAt=this.elapsed+1;return;}
    const batch=this.roundSpawned++,slot=this.roundSlots[batch]??{kind:'line',tension:1};
    const director=this.roundDirector??=new RoundDirector(()=>this.director.random(),this.save.lossStreak);
    const specs=director.spec(slot,this.round,batch,{army:this.soldiers,power:this.save.power,lane:this.lane}),caged:number[]=[];
    // Moving groups start out in the fog, keeping their distances from each other.
    const moving=specs.filter(s=>!s.caged&&!s.overpass),lead=moving.length?Math.max(0,ENEMY_HORIZON-Math.min(...moving.map(s=>s.gap))):0;
    for(const group of specs){
      const extra=group.caged?HORDE_LEAD:group.overpass?0:lead;
      const approach=group.caged?HORDE_LEAD/PLAYER_SPEED:extra/(PLAYER_SPEED+group.speed+APPROACH_BOOST);
      this.spawnWave(false,{lane:group.lane,count:group.count,gap:group.gap+extra,hp:group.hp,speed:group.speed,shooters:group.shooters,boss:group.boss,weight:group.weight,dense:group.dense,caged:group.caged});
      if(group.caged)caged.push(this.wave);else if(extra)this.formations.get(this.wave)!.approachGap=group.gap;
      this.groupTrack.set(this.wave,{spawnedAt:this.elapsed,eta:group.eta+approach+(group.overpass?4.4:0),contacts:0,army:this.soldiers,heart:false});
      if(group.overpass){
        const formation=this.formations.get(this.wave)!;const bridge:Bridge={id:this.id++,distance:formation.distance,lane:group.lane,until:this.elapsed+16};this.bridges.push(bridge);
        const members=this.enemies.filter(e=>e.wave===this.wave),rows=Math.ceil(members.length/5);formation.releaseAt=this.elapsed+4.4+(rows-1)*.075;
        members.forEach((e,i)=>{e.entry={bridgeId:bridge.id,starts:this.elapsed,lands:this.elapsed+4.4+Math.floor(i/5)*.075,from:group.lane<0?-13:13,distance:e.distance};});
      }
    }
    const finale=specs.find(s=>s.segment);if(finale)this.placeHorde(finale,caged,HORDE_LEAD);
    this.roundLastSpawn=this.elapsed;this.roundNextAt=this.elapsed+roundDelay(this.roundIntensity,false,false);
  }
  private beginSequence(guided:boolean){
    this.choreographed=true;this.guided=guided;this.enemies=[];this.formations.clear();this.gates=[];this.powerups=[];this.bullets=[];this.events=[];this.wave=0;this.plans=[];this.recordedWave=0;this.stats=metrics();this.waveStats=metrics();
    this.lastEncounterArmy=this.soldiers;this.nextSkyRaidAt=Infinity;
    this.sequenceGate(10,8);this.scheduleEncounter('build');this.openingStep=1;
  }
  private sequenceGate(seconds:number,amount:number){
    const reward=Math.min(amount,Math.max(2,42-this.soldiers));
    const trade:GateChoice={op:'−',value:Math.max(2,Math.min(5,Math.round(this.soldiers*.1))),weapon:this.gateId%2?'piercing':'heavy'};
    const recruits:GateChoice={op:'+',value:reward};
    this.gates.push({id:this.gateId++,distance:this.playerDistance+PLAYER_SPEED*seconds,passed:false,lucky:false,left:recruits,right:this.elapsed<20?{op:'+',value:4}:trade});
  }
  private scheduleEncounter(kind:Pattern){
    this.encounterSerial++;
    const army=this.soldiers,primary=this.lane,secondary=(-primary) as Lane;
    const record={at:this.elapsed,kind,army,waves:[] as number[],predictedLoss:0};this.encounterHistory.push(record);if(this.encounterHistory.length>24)this.encounterHistory.shift();
    const pressure=this.director.pacing(this.elapsed).pressure;
    const low=army<18,recentLoss=Math.max(0,this.lastEncounterArmy-army);this.lastEncounterArmy=army;
    const assault=kind==='overpass'||kind==='siege';
    const wanted=kind==='build'||kind==='recover'?0:Math.round(army*(assault?.38:army>=40?.3:.18)*Math.min(1.3,pressure));
    const queue=(lane:Lane,gap:number,share:number,delay=0,overpass=false)=>{
      const projectedWeapon=this.weaponSeconds>10?this.activeWeapon:this.runWeapon;
      let count=Math.max(8,Math.min(110,Math.round(army*(kind==='recover'?1.5:1.9)*share)));
      if(projectedWeapon==='grenade'&&army<40)count=Math.min(count,Math.max(8,Math.round(army*share)));
      const speed=kind==='recover'?2.4:3.2;
      const effectiveGap=Math.max(8,(overpass?18:lane===secondary?gap-26:gap)-(projectedWeapon==='grenade'?9:projectedWeapon==='shotgun'?5:0));
      const shooters=Math.min(3,Math.max(1,Math.floor(count/18)));
      // Reserve part of the encounter's loss budget for dodgeable incoming fire.
      const rangedBudget=Math.min(Math.floor(army*.2),shooters*2+Math.min(2,this.enemyBullets.length));
      const contactArmy=Math.max(1,army-rangedBudget);
      if(projectedWeapon==='grenade'&&army<40)count=Math.min(count,Math.max(6,Math.round(contactArmy*share)));
      const estimate=planClash({army:contactArmy,power:this.save.power,weapon:projectedWeapon,count,gap:effectiveGap,speed,accuracy:projectedWeapon==='shotgun'?.36:overpass?.88:projectedWeapon==='rapid'?.5:.65,burstSeconds:Math.max(0,this.abilitySeconds-(overpass?4.4:0))},low?0:Math.max(0,Math.round(wanted*share)-rangedBudget));
      // Preserve a meaningful weapon advantage instead of exactly matching every upgrade.
      const hp=estimate.hp*(kind==='build'?.65:kind==='recover'?.55:kind==='pincer'?(army>=40?1.05:.7):1.1);
      let bridge:Bridge|undefined;
      if(overpass){bridge={id:this.id++,distance:this.playerDistance+gap+delay*PLAYER_SPEED,lane,until:this.elapsed+16};this.bridges.push(bridge);}
      this.stagedGroups.push({at:this.elapsed+delay,lane,count,gap,hp,speed,shooters,bridge});record.predictedLoss+=estimate.losses;
    };
    if(kind==='build'||kind==='recover'){
      queue(primary,kind==='build'?26:40,1);
      if(kind==='recover'){if(army<40)this.sequenceGate(6,army<25?10:4);else this.addPowerup('heavy',primary,this.playerDistance+32);if(army<24)this.addPowerup('troops',primary,this.playerDistance+24);}
    }else{
      queue(primary,kind==='pincer'?28:26,.65);
      queue(secondary,kind==='pincer'&&army<40?52:46,.75,army>=40?3:0,assault||army>=40);
      if(kind==='siege'&&this.elapsed>=120&&!low&&army>42)queue(primary,38,.45,6);
    }
    this.nextEncounterAt=this.elapsed+(kind==='recover'?16:18)+(recentLoss>army*.25?4:0);
    this.supplyAt=kind==='build'&&this.elapsed<1?0:this.elapsed+(assault?11:13);
    this.nextPreviewAt=this.elapsed+12;
    if(this.elapsed>=180&&this.encounterSerial%4===0&&!low){
      this.stagedGroups.push({at:this.elapsed+4,lane:primary,count:1,gap:48,hp:squadDps(this.save.power,army)*3,speed:1.6,shooters:0,boss:true});
      if(this.elapsed>=this.nextGiantAt){this.nextGiantAt=this.elapsed+180;this.addPowerup('giant',primary,this.playerDistance+24);}
    }
  }
  private updateSequence(dt:number){
    this.highArmySeconds=this.soldiers>=45?this.highArmySeconds+dt:Math.max(0,this.highArmySeconds-dt*2);
    if(this.guided&&this.elapsed>=60&&!this.save.tutorialComplete){this.save.tutorialComplete=true;this.events.push({type:'tutorial',x:this.x,distance:this.playerDistance});}
    this.bridges=this.bridges.filter(b=>b.distance>this.playerDistance-14);
    const busy=this.enemies.some(e=>!e.dead&&!this.formations.get(e.wave)?.ambient)||this.stagedGroups.length>0;
    if(this.openingStep<OPENING.length&&this.elapsed>=OPENING[this.openingStep].at-(this.openingStep===1&&this.highArmySeconds>10?8:0)&&!busy){this.scheduleEncounter(OPENING[this.openingStep++].kind);}
    else if(this.elapsed>=120&&!busy&&this.elapsed>=this.nextEncounterAt){
      const lost=Math.max(0,this.lastEncounterArmy-this.soldiers);
      const previous=this.encounterHistory.at(-1)?.kind;
      const recover=this.soldiers<20||lost>this.lastEncounterArmy*.25||previous==='siege'||previous==='overpass';
      const roll=this.director.random();
      this.scheduleEncounter(recover?'recover':this.highArmySeconds>8?'siege':roll<.35?'overpass':roll<.8?'pincer':'build');
    }
    // Visible reinforcements follow the clash, never an invisible restoration of units.
    if(this.supplyAt>0&&this.elapsed>=this.supplyAt&&!this.gates.some(g=>!g.passed)){
      this.supplyAt=0;if(this.soldiers>=40)this.addPowerup('heavy',this.lane,this.playerDistance+30);else this.sequenceGate(5,this.soldiers<25?10:6);
    }
    for(const pending of this.stagedGroups.filter(p=>p.at<=this.elapsed)){
      this.spawnWave(false,pending);const wave=this.wave;this.encounterHistory.at(-1)?.waves.push(wave);
      if(pending.bridge){
        const group=this.formations.get(wave)!;group.distance=pending.bridge.distance;
        const start=this.elapsed,rows=Math.ceil(pending.count/5);group.releaseAt=start+4.4+(rows-1)*.075;
        for(const e of this.enemies.filter(e=>e.wave===wave)){
          e.distance=group.distance+e.slotZ;e.entry={bridgeId:pending.bridge.id,starts:start,lands:start+4.4+Math.floor((e.id-this.enemies.find(n=>n.wave===wave)!.id)/5)*.075,from:pending.lane<0?-13:13,distance:e.distance};
        }
      }
    }
    this.stagedGroups=this.stagedGroups.filter(p=>p.at>this.elapsed);
    this.populateApproach();
  }
  private populateApproach(){
    const visible=this.enemies.filter(e=>!e.dead&&e.distance>this.playerDistance+2&&e.distance<this.playerDistance+65);
    // Keep an approaching formation on the horizon, even during reward windows.
    if(visible.some(e=>e.distance>this.playerDistance+24)&&this.elapsed<this.nextPreviewAt)return;
    if(visible.length&&this.elapsed<this.nextPreviewAt)return;
    const ambient=[...this.formations.values()].filter(f=>f.ambient);
    if(ambient.length>=2)return;
    const mainLanes=new Set(this.enemies.filter(e=>!e.dead&&!this.formations.get(e.wave)?.ambient).map(e=>e.lane));
    const lanes:Lane[]=visible.length?[(-this.lane) as Lane]:[this.lane,(-this.lane) as Lane];
    for(const lane of lanes){
      if([...this.formations.values()].some(f=>f.ambient&&f.lane===lane)||this.enemies.filter(e=>!e.dead).length>210)continue;
      if(visible.length&&mainLanes.has(lane))continue;
      const gap=lane===this.lane?49:61;
      this.spawnWave(false,{lane,count:Math.max(8,Math.min(20,Math.round(this.soldiers*.4))),gap,hp:Math.max(.16,bulletDamage(this.save.power,this.soldiers)*1.1),speed:1.8,shooters:1});
      this.formations.get(this.wave)!.ambient=true;
    }
    this.nextPreviewAt=this.elapsed+4;
  }
  private beginTutorial(){
    this.guided=true;this.enemies=[];this.formations.clear();this.gates=[];this.powerups=[];this.bullets=[];this.events=[];this.wave=0;this.plans=[];this.recordedWave=0;this.waveStats=metrics();this.stats=metrics();
    this.nextSkyRaidAt=80;this.nextPowerup=PLAYER_SPEED*72;this.nextGate=PLAYER_SPEED*64;this.gateId=1;
    this.gates.push({id:0,distance:PLAYER_SPEED*10,passed:false,lucky:false,left:{op:'+',value:5},right:{op:'+',value:2}});
    this.spawnWave(false,{count:8,gap:18,lane:1,hp:.25});
  }
  private updateTutorial(){
    if(!this.guided)return;
    if(this.tutorialStep<1&&this.elapsed>=16){this.tutorialStep=1;this.addPowerup('grenade',this.lane,this.playerDistance+PLAYER_SPEED*8);}
    if(this.tutorialStep<2&&this.elapsed>=30){this.tutorialStep=2;this.nextTutorialWave=30;}
    if(this.tutorialStep<3&&this.elapsed>=43){
      this.tutorialStep=3;
      this.gates.push({id:this.gateId++,distance:this.playerDistance+PLAYER_SPEED*9,passed:false,lucky:false,encounter:'giant',threatLane:1,left:{op:'+',value:7},right:{op:'−',value:2,weapon:'heavy'}});
    }
    if(this.tutorialStep<4&&this.elapsed>=60){this.tutorialStep=4;this.save.tutorialComplete=true;if(!this.gates.some(g=>!g.passed))this.addGate();this.events.push({type:'tutorial',x:this.x,distance:this.playerDistance,text:'ADDESTRAMENTO COMPLETATO'});}
    if(this.elapsed>=30&&this.elapsed<43&&this.elapsed>=this.nextTutorialWave&&!this.enemies.some(e=>!e.dead)){
      this.nextTutorialWave=this.elapsed+7;this.spawnWave(false,{count:32,gap:50,lane:this.lane,hp:.2});
    }
  }
  /** Something worth shooting in the current lane: enemies, a crate, a barricade or a growing gate. */
  private targetAhead(playerDistance:number){
    return this.enemies.some(e=>!e.dead&&!e.entry&&!e.escaped&&!e.caged&&e.lane===this.lane&&e.distance>playerDistance)
      ||this.powerups.some(p=>!p.collected&&p.lane===this.lane)||this.barricades.some(b=>b.lane===this.lane)
      ||this.gates.some(g=>!g.passed&&g.distance>playerDistance&&!!(this.lane<0?g.left:g.right).grow);
  }
  /** Feed each finished group to the round director: time to clear, contacts and hearts. */
  private resolveGroups(){
    for(const [wave,track] of this.groupTrack){
      if(this.enemies.some(e=>e.wave===wave&&!e.dead&&!e.escaped))continue;
      this.groupTrack.delete(wave);
      const base=weaponDps(this.soldiers,this.save.power),boosted=weaponDps(this.soldiers,this.save.power,this.activeWeapon)*this.damageMultiplier;
      this.roundDirector?.observe({eta:track.eta,seconds:this.elapsed-track.spawnedAt,contacts:track.contacts,army:track.army,heart:track.heart,boost:boosted/Math.max(1e-6,base)});
    }
  }
  /** Once per run, the first serious setback brings visible reinforcements from below. */
  private tryRescue(){
    this.peakArmy=Math.max(this.peakArmy,this.soldiers);
    if(this.rescueUsed||this.phase!=='playing'||this.soldiers<=0)return;
    if(this.defense>=HEARTS&&this.soldiers>Math.max(4,Math.floor(this.peakArmy*.3)))return;
    this.rescueUsed=true;const before=this.soldiers;
    this.soldiers=Math.min(ARMY_CAP,this.soldiers+RESCUE_TROOPS);this.syncTroops();
    this.events.push({type:'rescue',x:this.x,distance:this.playerDistance,gain:this.soldiers-before,troops:this.soldiers});
  }
  update(dt:number){
    if(this.phase==='overrun'){dt=clamp(dt,0,.05);if(dt)this.updateOverrun(dt);return;}
    if(this.phase!=='playing')return;dt=clamp(dt,0,.05);if(!dt)return;
    this.syncTroops();
    // Dense assaults refill quickly; every other portal creates a deliberate breathing window.
    // Existing enemies finish their approach naturally; no visible units are despawned.
    if(!this.rounds&&!this.choreographed&&!this.enemies.some(e=>!e.dead)&&!this.skyRaiders.length&&(!this.tutorialActive||this.elapsed>=46)){
      this.emptyFieldTime+=dt;
      if(!this.powerupBreather&&this.emptyFieldTime>=.35){this.emptyFieldTime=0;if(!this.trySkyRaid())this.spawnWave();}
    }else this.emptyFieldTime=0;
    const previousCenter=this.troops.center(this.x);
    const previousPosition=this.playerDistance;this.elapsed+=dt;this.distance+=dt*PLAYER_SPEED;
    this.targetX=(this.targetX<0?-1:1)*LANE_X;
    for(const o of this.obstacles)if(o.passed&&this.playerDistance-o.distance<7.5){const side=this.targetX<0?o.left:o.right;if(side.kind==='wall')this.targetX=-Math.sign(this.targetX)*LANE_X;}
    this.x+=(this.targetX-this.x)*Math.min(1,dt*16);
    this.targetOffset=clamp(this.targetOffset,-MANEUVER_BACK,MANEUVER_FORWARD);const shift=this.targetOffset-this.offset;
    this.offset+=Math.sign(shift)*Math.min(Math.abs(shift),MANEUVER_SPEED*dt);this.offset=clamp(this.offset,-Math.min(MANEUVER_BACK,this.distance),MANEUVER_FORWARD);
    const blockers:CrowdBlocker[]=[];let frontGap=Infinity;
    for(const enemy of this.enemies)if(!enemy.dead&&!enemy.entry&&!enemy.escaped&&enemy.lane===this.lane&&enemy.distance>=this.playerDistance)frontGap=Math.min(frontGap,enemy.distance-this.playerDistance);
    for(const obstacle of this.obstacles)for(const lane of [-1,1] as const){
      const side=lane<0?obstacle.left:obstacle.right,gap=obstacle.distance-this.playerDistance;
      if(side.kind==='open'||obstacle.brokenLane===lane)continue;
      if(!obstacle.passed&&lane===this.lane&&gap>=0)frontGap=Math.min(frontGap,gap);
      if(side.kind==='wall'&&gap<12&&gap> -this.troops.depth-2)blockers.push({left:lane*LANE_X-2.025,right:lane*LANE_X+2.025,back:gap-.35,front:gap+.35});
    }
    for(const barrier of this.barricades)if(barrier.lane===this.lane)frontGap=Math.min(frontGap,barrier.distance-this.playerDistance);
    this.troops.update(dt,this.troops.center(this.x)-previousCenter,this.troops.center(this.x),{pressure:clamp((22-frontGap)/16,0,1),blockers});
    const playerDistance=this.playerDistance;
    if(this.rounds)this.updateRounds(dt);else if(this.choreographed)this.updateSequence(dt);else this.updateTutorial();this.updateSkyRaid(dt);
    this.updateAmmoSupply();this.collectAmmo();
    // Save a full charge during quiet stretches; fire automatically into a reachable target.
    const ahead=(target:{lane?:Lane;distance:number})=>target.lane===this.lane&&target.distance>playerDistance&&target.distance-playerDistance<65;
    if(this.abilityCharge>=100&&(this.enemies.some(e=>!e.dead&&!e.entry&&!e.escaped&&!e.caged&&ahead(e))||this.skyRaiders.some(e=>e.landed&&!e.dead&&ahead(e))||this.powerups.some(p=>!p.collected&&p.hp>0&&ahead(p))))this.activateAbility();
    if(this.soldiers<=0){this.endReason='La squadra è stata eliminata. Usa la raffica o cambia corsia per evitare gli impatti.';this.finish();return;}
    for(const gate of this.gates)if(!gate.passed&&playerDistance>=gate.distance){
      // Record the fight before the portal replenishes the squad.
      gate.passed=true;this.lastGateDistance=gate.distance;const choice=this.x<0?gate.left:gate.right,before=this.soldiers;
      const rejected=!!choice.weapon&&before<=choice.value;
      if(choice.weapon&&!rejected){
        // A voluntary purchase pays the full displayed cost, bypassing combat protection.
        this.loss(choice.value,this.x,true);this.weapon=choice.weapon;this.weaponUntil=this.elapsed+WEAPON_DURATION;
      }else if(!choice.weapon){this.soldiers=applyGate(before,choice.op,choice.value);this.syncTroops();}
      this.events.push({type:'gate',x:this.x,distance:playerDistance,text:choice.op+choice.value,gain:this.soldiers-before,multiplier:choice.op==='×',weapon:choice.weapon,rejected,troops:this.soldiers});
      if(gate.id>0&&gate.id%2===0)this.recoveryUntil=this.elapsed+2.2;
      if(!this.rounds&&!this.choreographed&&(!this.tutorialActive||this.elapsed>45))this.addGate();
    }
    this.gates=this.gates.filter(g=>!g.passed||playerDistance-g.distance<5);
    for(const pickup of this.pickups)if(!pickup.taken&&playerDistance>=pickup.distance){
      pickup.taken=true;if(this.lane!==pickup.lane)continue;
      const before=this.soldiers;this.soldiers=Math.min(ARMY_CAP,this.soldiers+pickup.value);this.syncTroops();
      this.events.push({type:'pickup',x:this.x,distance:pickup.distance,gain:this.soldiers-before,troops:this.soldiers});
    }
    this.pickups=this.pickups.filter(p=>!p.taken||playerDistance-p.distance<3);
    // A horde left behind its barricade breaks out by itself when the squad comes close.
    for(const barricade of [...this.barricades])if(barricade.distance-playerDistance<=BREAKOUT_GAP)this.releaseHorde(barricade,false);
    for(const obstacle of this.obstacles)if(!obstacle.passed&&playerDistance>=obstacle.distance-.6){
      obstacle.passed=true;const choice=this.lane<0?obstacle.left:obstacle.right;
      if(choice.kind==='wall'){this.endReason='Hai colpito un muro. Cambia corsia prima del blocco.';this.loss(this.soldiers,this.x,true);this.events.push({type:'obstacle',x:this.x,distance:obstacle.distance,text:'MURO COLPITO'});}
      if(choice.kind==='bars'){obstacle.brokenLane=this.lane;this.loss(choice.cost,this.x);this.events.push({type:'obstacle',x:this.x,distance:obstacle.distance,text:'BARRIERA SFONDATA'});}
      this.addObstacle();
      if(!this.soldiers){this.finish();return;}
    }
    this.obstacles=this.obstacles.filter(o=>!o.passed||playerDistance-o.distance<9);
    const fighting=this.enemies.some(e=>!e.dead&&e.distance-playerDistance<42&&e.lane===this.lane);
    if(fighting){this.stats.seconds+=dt;this.waveStats.seconds+=dt;}
    this.shotTimer-=dt;
    if(this.ammo>0&&this.shotTimer<=0&&(!this.rounds||this.targetAhead(playerDistance))&&Math.abs(this.x-this.targetX)<.25){
      const mode=this.activeWeapon,weapon=mode?WEAPONS[mode]:undefined;
      const interval=(weapon?.interval??FIRE_INTERVAL)*(this.abilityActive?.55:1);
      this.shotTimer=interval;
      const count=mode==='grenade'?Math.min(5,Math.ceil(this.soldiers/10)):shotCount(this.soldiers);
      const damage=bulletDamage(this.save.power,this.soldiers)*this.damageMultiplier*this.soldiers/Math.max(1,count)*(weapon?.damage??1),center=this.troops.center(this.x);
      const ready=this.troops.units.filter(u=>!u.joining),frontZ=Math.max(-100,...ready.map(u=>u.z));
      const front=ready.filter(u=>u.z>=frontZ-.85).sort((a,b)=>a.x-b.x);
      // Queue staggered launches; only the volley event plays audio. Muzzles follow actual launches.
      const ordinary=mode==='grenade'?undefined:planVolley(ready,count,interval,this.id);
      let delay=0;
      if(front.length)this.spendAmmo(ammoCost(mode));
      if(front.length)for(let i=0;i<count;i++){
        const unit=ordinary?ordinary[i].unit:front[count>1?Math.round(i*(front.length-1)/(count-1)):0];
        const jitter=((this.id*37+unit.id*17)%101)/100;
        if(ordinary)delay=ordinary[i].delay;else if(i)delay+=.12+jitter*.045;
        for(let pellet=0;pellet<(weapon?.pellets??1);pellet++)this.bullets.push({empowered:this.abilityActive,delay,launched:false,explosionSound:i===0,blastLimit:Math.max(4,Math.ceil(this.soldiers/4))*(this.abilityActive?2:1),flight:0,flightTime:.64+i*.035,travelled:0,range:weapon?.range??40,vx:(pellet-((weapon?.pellets??1)-1)/2)*(weapon?.spread??0),id:this.id++,troopId:unit.id,lane:this.lane,x:center+unit.x-.2*unit.scale,y:.99*unit.scale,distance:playerDistance+unit.z+1.05*unit.scale,scale:unit.scale,damage:damage/(weapon?.pellets??1),dead:false,weapon:mode,remainingHits:this.abilityActive?Math.max(3,weapon?.targets??1):(weapon?.targets??1),retention:this.abilityActive?1:(weapon?.retention??1),hitIds:[]});
      }
      if(front.length){if(fighting){this.stats.shots+=count*(weapon?.pellets??1);this.waveStats.shots+=count*(weapon?.pellets??1);}this.events.push({type:'shot',x:this.x,distance:playerDistance});}
    }
    if(this.giantActive){
      this.giantShot-=dt;
      if(this.giantShot<=0&&this.spendAmmo(1)){
        this.giantShot=.08;
        const x=this.troops.center(this.x),distance=playerDistance+4.4;
        this.bullets.push({id:this.id++,x,y:2.1,distance,scale:2,damage:bulletDamage(this.save.power,this.soldiers)*this.damageMultiplier*this.soldiers*.6,dead:false,lane:this.lane,weapon:'heavy',range:48,travelled:0});
        this.events.push({type:'shot',x,distance,muzzles:[{x,y:2.1,distance}]});
      }
    }
    if(this.tankActive){
      // The allied tank rolls behind the squad and fires piercing shells over it.
      this.tankShot-=dt;
      if(this.tankShot<=0&&(!this.rounds||this.targetAhead(playerDistance))&&this.spendAmmo(1)){
        this.tankShot=.5;
        const x=this.troops.center(this.x),distance=playerDistance-this.troops.depth-1.4;
        this.bullets.push({id:this.id++,x,y:1.45,distance,origin:distance,scale:1.8,damage:bulletDamage(this.save.power,this.soldiers)*this.damageMultiplier*Math.max(12,this.soldiers)*.9,dead:false,lane:this.lane,weapon:'heavy',range:50,travelled:0,remainingHits:4,retention:.85,hitIds:[]});
        this.events.push({type:'shot',x,distance,muzzles:[{x,y:1.45,distance:distance+1.3}]});
      }
    }
    // Survivors smoothly fill the front ranks of their shared formation.
    this.reformEnemies(dt);
    for(const group of this.formations.values()){
      if(this.elapsed>=(group.releaseAt??0)){
        // Groups that spawned out in the fog march in fast until they reach their planned gap.
        const approaching=group.approachGap!==undefined&&group.distance-playerDistance>group.approachGap;
        if(!approaching)group.approachGap=undefined;
        group.distance-=dt*(group.speed+(approaching?APPROACH_BOOST:0));
        // A defending crowd holds the contact line. Rear ranks fill the casualties' gaps
        // instead of the entire formation origin marching through the allied army.
        if(this.rounds&&group.lane===this.lane&&this.enemies.some(e=>e.wave===group.wave&&!e.dead&&!e.escaped&&!e.entry))
          group.distance=Math.max(group.distance,playerDistance+.5);
      }
      group.x=group.lane*LANE_X;
    }
    for(const enemy of this.enemies){
      if(enemy.dead)continue;
      if(enemy.entry){if(this.elapsed<enemy.entry.lands)continue;enemy.entry=undefined;if(enemy.shooter)enemy.fireTimer=0;this.events.push({type:'entry-land',x:enemy.x,distance:enemy.distance});}
      const group=this.formations.get(enemy.wave);
      if(group){enemy.x=group.x+enemy.slotX;enemy.distance=group.distance+enemy.slotZ;}
      const gap=enemy.distance-playerDistance;
      if(enemy.escaped){if(gap<-12)enemy.dead=true;continue;}
      if(enemy.shooter&&!enemy.caged&&gap>10&&gap<58){
        enemy.fireTimer-=dt*(1+.25*Math.floor(this.elapsed/60));
        if(enemy.fireTimer<=0&&this.enemyBullets.filter(b=>!b.dead).length<5){
          this.enemyFire(enemy);enemy.fireTimer=3.2+(enemy.id%4)*.25;
        }
      }
    }
    this.separateEnemyGroups(dt);
    // Spatial queries still resolve every projectile independently, including against a giant.
    const grid=new EnemyGrid(this.enemies.filter(e=>!e.entry&&!e.escaped&&!e.caged));
    for(const bullet of this.bullets){
      if(bullet.launched===false){
        bullet.delay=Math.max(0,(bullet.delay??0)-dt);
        if(bullet.delay>0)continue;
        const unit=this.troops.units.find(u=>u.id===bullet.troopId&&!u.joining);
        // A fallen soldier or a changed lane cannot fire a delayed phantom shot.
        if(!unit||bullet.lane!==this.lane||Math.abs(this.x-this.targetX)>.25){bullet.dead=true;continue;}
        bullet.launched=true;
        bullet.x=this.troops.center(this.x)+unit.x-.2*unit.scale;
        bullet.y=.99*unit.scale;bullet.distance=playerDistance+unit.z+1.05*unit.scale;
        bullet.origin=bullet.distance;
        if(bullet.weapon==='grenade'){
          const target=this.enemies.filter(e=>!e.dead&&!e.entry&&!e.escaped&&!e.caged&&e.lane===bullet.lane&&e.distance>playerDistance+4).sort((a,b)=>a.distance-b.distance)[0];
          const crate=[...this.powerups.filter(p=>!p.collected&&p.hp>0),...this.barricades].filter(p=>p.lane===bullet.lane&&p.distance>playerDistance+2).sort((a,b)=>a.distance-b.distance)[0];
          // Re-aim every launch at the advancing front, adding a small depth variation.
          const drift=((bullet.id*29)%11)/10*.9;
          bullet.landing=crate&&(!target||crate.distance<target.distance)?crate.distance:playerDistance+clamp((target?target.distance-target.speed*(bullet.flightTime??.7):playerDistance+16)-playerDistance+drift,6,bullet.range??20);
        }
        this.events.push({type:'muzzle',x:bullet.x,distance:bullet.distance,muzzles:[{x:bullet.x,y:bullet.y,distance:bullet.distance}]});
      }
      if(bullet.weapon==='grenade'){
        const before=bullet.distance;bullet.flight=(bullet.flight??0)+dt;
        const t=Math.min(1,bullet.flight/(bullet.flightTime??.7));
        bullet.distance=(bullet.origin??before)+((bullet.landing??before)-(bullet.origin??before))*t;
        bullet.y=.8*(1-t)+4*4*t*(1-t);
        const wall=this.obstacles.find(o=>(bullet.lane===-1?o.left:o.right).kind==='wall'&&before<=o.distance+.35&&bullet.distance>=o.distance-.35);
        if(wall){bullet.distance=wall.distance-.4;this.explode(bullet);}
        else if(t>=1)this.explode(bullet);
        continue;
      }
      const before=bullet.distance;bullet.distance+=dt*42;bullet.x+=(bullet.vx??0)*dt;bullet.travelled=(bullet.travelled??0)+dt*42;
      if(bullet.travelled>PROJECTILE_TRAVEL){bullet.dead=true;continue;}
      const crate=this.powerups.filter(p=>!p.collected&&p.hp>0&&p.lane===bullet.lane&&before<=p.distance+.5&&bullet.distance>=p.distance-.5).sort((a,b)=>a.distance-b.distance)[0];
      if(crate){const first=grid.firstHit(bullet.x,before,bullet.distance,bullet.lane);if(!first||crate.distance-.5<first.distance-first.radius){this.hitPowerup(crate,bullet.scale===1.8?4:1);bullet.dead=true;continue;}}
      const barricade=this.barricades.find(b=>b.lane===bullet.lane&&before<=b.distance+.4&&bullet.distance>=b.distance-.4);
      if(barricade){const first=grid.firstHit(bullet.x,before,bullet.distance,bullet.lane);if(!first||barricade.distance-.4<first.distance-first.radius){this.hitBarricade(barricade,rangedDamage(bullet.damage,bullet.travelled??0,bullet.range),bullet.x);bullet.dead=true;continue;}}
      const portal=this.gates.find(g=>!g.passed&&!!(bullet.lane===-1?g.left:g.right).grow&&before<=g.distance+.3&&bullet.distance>=g.distance-.3);
      if(portal&&bullet.lane){const first=grid.firstHit(bullet.x,before,bullet.distance,bullet.lane);if(!first||portal.distance-.3<first.distance-first.radius){this.growGate(portal,bullet.lane,bullet.x);bullet.dead=true;continue;}}
      const wall=this.obstacles.find(o=>{const side=bullet.lane===-1?o.left:o.right;return side.kind==='wall'&&before<=o.distance+.35&&bullet.distance>=o.distance-.35;});
      for(const raider of this.skyRaiders){
        if(bullet.dead)break;
        if(raider.dead||!raider.landed||raider.lane!==bullet.lane||Math.abs(raider.x-bullet.x)>.6||raider.distance<before-.5||raider.distance>bullet.distance+.5||bullet.hitIds?.includes(raider.id))continue;
        this.hitSkyRaider(raider,rangedDamage(bullet.damage,bullet.travelled??Math.max(0,bullet.distance-(bullet.origin??bullet.distance)),bullet.range));(bullet.hitIds??=[]).push(raider.id);bullet.remainingHits=(bullet.remainingHits??1)-1;bullet.dead=bullet.remainingHits<=0;
      }
      while(!bullet.dead){
        const enemy=grid.firstHit(bullet.x,before,bullet.distance,bullet.lane,bullet.hitIds);
        if(wall&&(!enemy||wall.distance-.35<enemy.distance-enemy.radius)){bullet.dead=true;this.events.push({type:'hit',x:bullet.x,distance:wall.distance});break;}
        if(!enemy)break;
        bullet.hitIds??=[];
        // Accuracy counts successful projectiles, not all penetrated targets.
        if(!bullet.hitIds.length){this.stats.hits++;this.waveStats.hits++;}
        bullet.hitIds.push(enemy.id);this.damageFormation(enemy,rangedDamage(bullet.damage,bullet.travelled??0,bullet.range),undefined,bullet.weapon);
        bullet.remainingHits=(bullet.remainingHits??1)-1;bullet.dead=bullet.remainingHits<=0;
        bullet.damage*=bullet.retention??1;
        this.events.push({type:'hit',x:bullet.x,distance:enemy.distance});
      }
    }
    if(!this.rounds&&!this.choreographed&&this.playerDistance+38>=this.nextPowerup&&!this.powerups.some(p=>!p.collected&&p.distance>this.playerDistance+3))this.addPowerup();
    for(const target of this.powerups)if(!target.collected&&target.distance<=playerDistance+1&&target.distance>=playerDistance-1.5&&target.lane===this.lane)this.collectPowerup(target);
    this.powerups=this.powerups.filter(p=>!p.collected&&p.distance>=playerDistance-2);
    for(const enemy of this.enemies)if(!enemy.dead&&!enemy.entry&&!enemy.escaped&&!enemy.caged&&enemy.distance<playerDistance+(enemy.boss?1.5:.65)){
      const touching=enemy.lane===this.lane&&Math.abs(enemy.x-this.troops.center(this.x))<this.troops.halfWidth+enemy.radius;
      if(!touching){
        if(enemy.distance<playerDistance-1){this.breach(enemy);if(this.phase!=='playing')return;}
        continue;
      }
      enemy.dead=true;
      const group=this.formations.get(enemy.wave);
      if(group&&!enemy.boss){const survivors=this.enemies.filter(e=>!e.dead&&!e.boss&&e.wave===enemy.wave).length;group.hp=Math.min(group.hp,survivors*group.unitHp);}
      this.stats.contacts++;this.waveStats.contacts++;const track=this.groupTrack.get(enemy.wave);if(track)track.contacts++;
      // Crowd clash: every enemy that reaches the squad takes exactly one soldier with it.
      this.loss(1,enemy.x,true);
      if(this.soldiers===0)break;
    }
    for(const bullet of this.enemyBullets){
      const oldX=bullet.x,oldGap=bullet.distance-previousPosition;bullet.x+=bullet.vx*dt;bullet.distance+=bullet.vz*dt;const gap=bullet.distance-playerDistance;
      if(oldGap>=0&&gap<=.65){const t=clamp((oldGap-.65)/Math.max(.001,oldGap-gap),0,1),hitX=oldX+(bullet.x-oldX)*t;bullet.dead=true;if(Math.abs(hitX-(previousCenter+(this.troops.center(this.x)-previousCenter)*t))<Math.max(.55,this.troops.halfWidth+.18)){this.stats.enemyHits++;this.waveStats.enemyHits++;if(this.guard>0){this.guard--;this.events.push({type:'guard',x:hitX,distance:playerDistance});}else this.loss(bullet.damage,hitX);}}
      if(gap< -3)bullet.dead=true;
    }
    this.bullets=this.bullets.filter(b=>!b.dead);this.enemyBullets=this.enemyBullets.filter(b=>!b.dead);this.enemies=this.enemies.filter(e=>!e.dead);
    const activeWaves=new Set(this.enemies.map(e=>e.wave));for(const wave of this.formations.keys())if(!activeWaves.has(wave))this.formations.delete(wave);
    if(this.rounds){this.resolveGroups();this.tryRescue();}
    if(this.rounds&&this.soldiers>0)this.completeRound();
    if(this.soldiers<=0){this.soldiers=0;this.endReason='La squadra è stata eliminata. Usa la raffica o cambia corsia per evitare gli impatti.';this.finish();}
  }
}
