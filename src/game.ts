import {roundSpec,roundOffers,roundDelay,roundReward,type RoundOffer} from './rounds';
import {OPENING,planClash,type Pattern,type Entry,type Bridge} from './encounter-sequence';
import {weaponUnlocked,trialAvailable,TRIAL_SECONDS,parseTrials} from './career';
import {skyRaidLoss,type SkyRaider,type SkyRaidReport} from './sky-raid';
import {PROJECTILE_TRAVEL,rangedDamage} from './projectiles';
import {forecastSpawn,type SpawnForecast,type SpawnContext} from './spawn-forecast';
import {budgetEncounter} from './encounter-budget';
import {runReward} from './economy';
import {WEAPONS,WEAPON_MODES,WEAPON_DURATION,RUN_WEAPON_COST,type WeaponMode,type GateChoice} from './weapons';
import {TroopFormation,type Troop} from './troops';
import {EnemyGrid} from './enemy-grid';
import { ARMY_CAP,LANE_X,type Lane,FIRE_INTERVAL,PLAYER_SPEED,MANEUVER_BACK,MANEUVER_FORWARD,MANEUVER_SPEED,bulletDamage,squadDps,coastConfig,shotCount,startingArmy } from './progression';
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
export type Enemy={facing?:number;entry?:Entry;lane:Lane;id:number;x:number;distance:number;hp:number;maxHp:number;speed:number;charging:boolean;boss:boolean;dead:boolean;shooter:boolean;fireTimer:number;wave:number;slotX:number;slotZ:number;scale:number;radius:number;contactDamage:number};
export type EnemyFormation={ambient?:boolean;releaseAt?:number;lane:Lane;wave:number;x:number;distance:number;speed:number;halfWidth:number;hp:number;unitHp:number;columns:number};
export type Bullet={empowered?:boolean;id:number;x:number;distance:number;damage:number;dead:boolean;delay?:number;launched?:boolean;blastLimit?:number;explosionSound?:boolean;flight?:number;flightTime?:number;origin?:number;landing?:number;travelled?:number;range?:number;vx?:number;y?:number;scale?:number;troopId?:number;lane?:Lane;weapon?:WeaponMode;remainingHits?:number;hitIds?:number[];retention?:number};
export type EnemyBullet=Bullet&{vx:number;vz:number;victimId?:number;targetX?:number;targetDistance?:number;startX?:number};
export type GameEvent={type:'round-clear'|'guard'|'entry-land'|'crate-break'|'ability'|'breach'|'tutorial'|'airdrop'|'drop-land'|'drop-contact'|'muzzle'|'powerup'|'explosion'|'shot'|'enemy-shot'|'gate'|'hit'|'kill'|'hurt'|'wave'|'pressure'|'obstacle'|'end';x:number;distance:number;silent?:boolean;text?:string;gain?:number;multiplier?:boolean;weapon?:WeaponMode;rejected?:boolean;fallen?:{id:number;scale:number};victim?:{id:number;scale:number;blastX:number;blastDistance:number};troops?:number;loss?:number;casualties?:Troop[];muzzles?:{x:number;y:number;distance:number}[]};
export type ObstacleChoice={kind:'wall'|'bars'|'open';cost:number};
export type Obstacle={id:number;distance:number;passed:boolean;brokenLane?:Lane;left:ObstacleChoice;right:ObstacleChoice};
export type ShootPowerup={id:number;lane:Lane;distance:number;hp:number;maxHp:number;reward:'giant'|'troops'|'heavy'|'grenade';collected:boolean};
export type Metrics={shots:number;hits:number;kills:number;seconds:number;distance:number;spawned:number;contacts:number;enemyShots:number;enemyHits:number;losses:number;nearKills:number;midKills:number;farKills:number;pressureShots:number;pressureHits:number};
const metrics=():Metrics=>({shots:0,hits:0,kills:0,seconds:0,distance:0,spawned:0,contacts:0,enemyShots:0,enemyHits:0,losses:0,nearKills:0,midKills:0,farKills:0,pressureShots:0,pressureHits:0});
export class Game{
  overrun:{age:number;rear:number;army:number;shotTimer:number;attackers:number[];targeted:Set<number>;fireAt:number|null}|undefined;
  rounds=false;round=0;roundCoins=0;roundPower=0;guard=0;shopOffers:RoundOffer[]=[];
  roundStarted=0;roundSpawned=0;roundIntensity=0;roundLastReward=0;
  private roundNextAt=0;private roundLastSpawn=0;private roundKills=0;private roundLosses=0;private roundSupply=false;private roundBaseStrength=1;
  get damageMultiplier(){return 1+this.roundPower*.15;}
  get roundProgress(){return this.rounds?Math.min(1,this.roundSpawned/roundSpec(this.round).groups):0;}
  defense=1;abilityCharge=0;abilityUntil=0;guided=false;trialMode:WeaponMode|undefined;
  private tutorialStep=0;private nextTutorialWave=0;
  choreographed=false;bridges:Bridge[]=[];
  encounterHistory:{at:number;kind:Pattern;army:number;waves:number[];predictedLoss:number}[]=[];
  private encounterSerial=0;private openingStep=0;private nextEncounterAt=0;private highArmySeconds=0;private lastEncounterArmy=12;private supplyAt=0;private nextPreviewAt=0;
  private stagedGroups:{at:number;lane:Lane;count:number;gap:number;hp:number;speed:number;shooters:number;bridge?:Bridge;boss?:boolean}[]=[];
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
    if(this.phase!=='playing'||this.abilityCharge<100||this.abilityActive)return false;
    this.abilityCharge=0;this.abilityUntil=this.elapsed+5;this.shotTimer=0;
    this.events.push({type:'ability',x:this.x,distance:this.playerDistance,text:'RAFFICA SPECIALE'});return true;
  }
  private breach(enemy:Enemy){
    if(this.phase!=='playing'||this.overrun)return;
    this.defense=0;this.phase='overrun';this.bullets=[];this.enemyBullets=[];this.giantUntil=0;this.abilityUntil=0;
    const attackers=this.enemies.filter(e=>!e.dead&&!e.entry&&e.wave===enemy.wave).sort((a,b)=>a.distance-b.distance).slice(0,10);
    this.overrun={age:0,rear:this.playerDistance-Math.max(2,(Math.ceil(this.soldiers/5)-1)*.68)-2.4,army:this.soldiers,shotTimer:0,attackers:attackers.map(e=>e.id),targeted:new Set(),fireAt:null};
    this.events.push({type:'breach',x:enemy.x,distance:enemy.distance});
    this.endReason='La difesa del ponte è caduta. Intercetta i gruppi in entrambe le corsie.';
  }
  private updateOverrun(dt:number){
    const sequence=this.overrun!;sequence.age+=dt;
    // Freeze the road and active-play clock. Recruits finish joining the stranded squad.
    if(sequence.fireAt===null||sequence.age<sequence.fireAt)this.troops.update(dt);
    const attackers=sequence.attackers.map(id=>this.enemies.find(e=>e.id===id)!).filter(Boolean);
    for(let i=0;i<attackers.length;i++){
      const e=attackers[i],destination=sequence.rear-Math.floor(i/5)*.7;
      e.distance=Math.max(destination,e.distance-dt*11);
      if(e.distance<=destination+.05){
        const aim=Math.PI+Math.atan2(this.troops.center(this.x)-e.x,this.playerDistance-e.distance);
        e.facing=(e.facing??0)+(aim-(e.facing??0))*Math.min(1,dt*9);
        sequence.fireAt??=sequence.age+.35;
      }
    }
    if(sequence.fireAt!==null&&sequence.age>=sequence.fireAt){
      sequence.shotTimer-=dt;
      if(sequence.shotTimer<=0){
        const victim=this.troops.units.filter(u=>!sequence.targeted.has(u.id)).sort((a,b)=>a.z-b.z)[0];
        const ready=attackers.filter((e,i)=>e.distance<=sequence.rear-Math.floor(i/5)*.7+.05&&(e.facing??0)>1.5);
        if(victim&&ready.length){
          const shooter=ready[sequence.targeted.size%ready.length];sequence.targeted.add(victim.id);
          const targetX=this.troops.center(this.x)+victim.x,targetDistance=this.playerDistance+victim.z;
          const flightTime=.28+Math.min(.2,Math.abs(targetDistance-shooter.distance)/35);
          this.enemyBullets.push({id:this.id++,x:shooter.x,startX:shooter.x,distance:shooter.distance,origin:shooter.distance,targetX,targetDistance,victimId:victim.id,damage:1,dead:false,vx:(targetX-shooter.x)/flightTime,vz:(targetDistance-shooter.distance)/flightTime,flight:0,flightTime});
          this.events.push({type:'enemy-shot',x:shooter.x,distance:shooter.distance});
          sequence.shotTimer=Math.max(.035,1.8/sequence.army);
        }
      }
    }
    for(const bullet of this.enemyBullets){
      bullet.flight=(bullet.flight??0)+dt;const t=Math.min(1,bullet.flight/(bullet.flightTime??.35));
      bullet.x=bullet.startX!+(bullet.targetX!-bullet.startX!)*t;bullet.distance=bullet.origin!+(bullet.targetDistance!-bullet.origin!)*t;
      if(t>=1){
        bullet.dead=true;const index=this.troops.units.findIndex(u=>u.id===bullet.victimId);
        if(index>=0){const casualty={...this.troops.units.splice(index,1)[0]};this.soldiers--;this.stats.losses++;this.waveStats.losses++;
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
    this.defense=1;this.abilityCharge=0;this.abilityUntil=0;this.guided=false;this.trialMode=undefined;this.tutorialStep=0;this.nextTutorialWave=0;
    this.skyRaiders=[];this.skyRaids=[];this.nextSkyRaidAt=45;this.skyRecoveryUntil=0;
    this.phase='ready';this.runWeapon=undefined;this.weapon=undefined;this.weaponUntil=0;this.distance=0;this.x=LANE_X;this.targetX=LANE_X;this.offset=0;this.targetOffset=0;this.soldiers=startingArmy(this.save.army);this.kills=0;this.earned=0;this.elapsed=0;this.shotTimer=0;this.id=0;this.wave=0;this.runCoins=0;this.newRecord=false;
    this.spawnForecasts=[];this.powerups=[];this.giantUntil=0;this.giantShot=0;this.nextGiantAt=180;this.nextPowerup=26;this.powerupId=0;
    this.obstacles=[];this.nextObstacle=24;this.obstacleId=0;this.endReason='';
    this.troops.reset(this.soldiers);this.formations.clear();this.recoveryUntil=0;this.emptyFieldTime=0;
    this.bullets=[];this.enemyBullets=[];this.enemies=[];this.gates=[];this.events=[];this.stats=metrics();this.waveStats=metrics();this.plans=[];this.waveResults=[];this.recordedWave=0;this.gateId=0;this.lastGateDistance=0;
    this.director=new Director(this.seed??((this.save.runs+1)*7919+Math.floor(Math.random()*1e8)),this.save.performance,this.save.lossStreak);
    this.nextGate=8;this.addGate();this.addPowerup();this.spawnWave(true);this.nextSkyRaidAt=38+this.director.random()*18;this.events=[];
  }
  private killEnemy(enemy:Enemy,blast?:Bullet){
    if(enemy.dead)return;
    enemy.dead=true;if(!this.abilityActive)this.abilityCharge=Math.min(100,this.abilityCharge+(enemy.boss?25:1));this.kills++;this.stats.kills++;this.waveStats.kills++;
    const gap=Math.max(0,enemy.distance-this.playerDistance);this.stats.distance+=gap;this.waveStats.distance+=gap;
    const band=gap<10?'nearKills':gap<22?'midKills':'farKills';this.stats[band]++;this.waveStats[band]++;
    this.runCoins+=enemy.boss?5:1;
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
    const blend=1-Math.exp(-10*dt);
    for(const group of this.formations.values()){
      if(this.elapsed<(group.releaseAt??0))continue;
      const members=this.enemies.filter(e=>!e.dead&&!e.boss&&e.wave===group.wave).sort((a,b)=>a.id-b.id);
      if(!members.length||members[0].boss)continue;
      const available=[...members];
      // Fill complete horizontal ranks first, retaining columns wherever possible.
      // A vacancy recruits the nearest soldier behind it, not a sideways shuffle of every row.
      for(let index=0;index<members.length;index++){
        const row=Math.floor(index/group.columns),inRow=Math.min(group.columns,members.length-row*group.columns);
        const x=((index%group.columns)-(inRow-1)/2)*.68,z=row*.75;
        let best=0,bestCost=Infinity;
        for(let i=0;i<available.length;i++){
          const e=available[i],cost=Math.abs(e.slotX-x)*4+Math.abs(e.slotZ-z);
          if(cost<bestCost){bestCost=cost;best=i;}
        }
        const enemy=available.splice(best,1)[0];
        enemy.slotX+=clamp((x-enemy.slotX)*blend,-dt*4,dt*4);
        const horizontalSettled=Math.abs(x-enemy.slotX)<.18;
        if(horizontalSettled)enemy.slotZ+=clamp((z-enemy.slotZ)*blend,-dt*5,dt*5);
      }
    }
  }
  private explode(bullet:Bullet){
    bullet.dead=true;this.events.push({type:'explosion',x:bullet.x,distance:bullet.distance,silent:bullet.explosionSound===false});
    for(const target of this.powerups)if(!target.collected&&target.hp>0&&target.lane===bullet.lane&&Math.abs(target.distance-bullet.distance)<3)this.hitPowerup(target,rangedDamage(bullet.damage,Math.max(0,bullet.distance-(bullet.origin??bullet.distance)),bullet.range));
    const impactDamage=rangedDamage(bullet.damage,Math.max(0,bullet.distance-(bullet.origin??bullet.distance)),bullet.range);
    let hit=false;const damageByGroup=new Map<number,{target:Enemy;damage:number}>();
    for(const enemy of this.enemies){
      if(enemy.dead||enemy.entry||enemy.lane!==bullet.lane)continue;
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
  private addPowerup(reward?:ShootPowerup['reward'],lane:Lane=this.lane,distance=this.nextPowerup){
    const id=this.powerupId++;
    this.powerups.push({id,lane,distance,hp:50,maxHp:50,reward:reward??(id%2?'heavy':'troops'),collected:false});
    if(!reward)this.nextPowerup+=60;
  }
  private hitPowerup(target:ShootPowerup,damage:number){
    if(target.collected||target.hp<=0)return;
    target.hp=Math.max(0,target.hp-Math.max(1,Math.ceil(damage*4)));
    if(target.hp===0){this.events.push({type:'crate-break',x:target.lane*LANE_X,distance:target.distance});this.collectPowerup(target);}
  }
  private collectPowerup(target:ShootPowerup){
    if(target.collected||target.hp>0)return;
    target.collected=true;
    if(target.reward==='giant'){this.giantUntil=this.elapsed+20;this.giantShot=0;this.nextGiantAt=Math.max(this.nextGiantAt,this.elapsed+180);}
    else if(target.reward==='heavy'||target.reward==='grenade'){this.weapon=target.reward;this.weaponUntil=this.elapsed+(target.reward==='grenade'?24:8);}
    else{this.soldiers=Math.min(ARMY_CAP,this.soldiers+5);this.troops.sync(this.soldiers);}
    this.events.push({type:'powerup',x:target.lane*LANE_X,distance:target.distance,text:target.reward==='giant'?'GIGANTE ALLEATO · 20 s':target.reward==='heavy'?'COLPI PESANTI':target.reward==='grenade'?'LANCIABOMBE':'RINFORZI +5'});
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
      return {id:this.id++,x:center+slotX,distance:this.playerDistance+PLAYER_SPEED*1.6+7+row*.65,slotX,gap:7+row*.65,y:12,age:0,delay:i/Math.max(1,count-1)*.5,landed:false,dead:false,scale:.8,lane,hp:1,maxHp:1,warning:1.6};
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
  private spawnWave(opening=false,tutorial?:{count:number;gap:number;lane:Lane;hp:number;speed?:number;shooters?:number;boss?:boolean}){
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
    const columns=plan.kind==='giant'?1:Math.min(plan.count,5);
    const spacing=.68;
    const rowSpacing=.75;
    const halfWidth=plan.kind==='giant'?1.5:(columns-1)*spacing/2;
    const center=plan.lane*LANE_X;
    this.formations.set(this.wave,{lane:plan.lane,wave:this.wave,x:center,distance:this.playerDistance+plan.gap,speed:plan.speed,halfWidth,hp:plan.hp*plan.count,unitHp:plan.hp,columns});
    for(let i=0;i<plan.count;i++){
      const shooter=i>=plan.count-plan.shooters,row=Math.floor(i/columns),inRow=Math.min(columns,plan.count-row*columns);
      const slotX=((i%columns)-(inRow-1)/2)*spacing,slotZ=row*rowSpacing;
      const scale=plan.kind==='giant'?plan.scale:.8;
      this.enemies.push({lane:plan.lane,id:this.id++,x:center+slotX,distance:this.playerDistance+plan.gap+slotZ,hp:plan.hp,maxHp:plan.hp,speed:plan.speed,charging:true,boss:plan.kind==='giant',dead:false,shooter,fireTimer:.8+(i%5)*.37,wave:this.wave,slotX,slotZ,scale,radius:plan.kind==='giant'?1.5:Math.max(.12,scale*.65),contactDamage:plan.contactDamage});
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
  private loss(amount:number,x:number,bypassPacing=false){const reserve=!bypassPacing&&this.tutorialActive?3:0;const damage=Math.min(Math.max(0,this.soldiers-reserve),amount);if(damage<=0)return;const casualties=this.troops.remove(damage,x-this.troops.center(this.x));this.soldiers-=damage;this.stats.losses+=damage;this.waveStats.losses+=damage;this.events.push({type:'hurt',x,distance:this.playerDistance,text:`−${damage}`,loss:damage,troops:this.soldiers,casualties});}
  private enemyFire(enemy:Enemy){
    // Aim once, with enough travel time to change lanes. Never steer a shot after launch.
    const speed=14,gap=Math.max(1,enemy.distance-.5-this.playerDistance-.65),flight=gap/(speed+PLAYER_SPEED);
    this.enemyBullets.push({id:this.id++,x:enemy.x,distance:enemy.distance-.5,damage:1,dead:false,vx:(this.troops.center(this.x)-enemy.x)/flight,vz:-speed});
    this.stats.enemyShots++;this.waveStats.enemyShots++;this.events.push({type:'enemy-shot',x:enemy.x,distance:enemy.distance});
  }
  private beginRounds(){
    this.rounds=true;this.guided=false;this.choreographed=false;this.enemies=[];this.formations.clear();this.gates=[];this.powerups=[];this.bullets=[];this.enemyBullets=[];this.events=[];this.wave=0;this.plans=[];this.recordedWave=0;this.stats=metrics();this.waveStats=metrics();
    this.nextSkyRaidAt=Infinity;this.nextPowerup=Infinity;this.nextGate=Infinity;
    // Account for permanent starting upgrades once; purchases in the run retain their advantage.
    this.roundBaseStrength=squadDps(this.save.power,this.soldiers)/squadDps(0,12);
    this.beginRound();
  }
  private beginRound(){
    this.round++;this.roundStarted=this.elapsed;this.roundSpawned=0;this.roundNextAt=this.elapsed;this.roundLastSpawn=this.elapsed;this.roundSupply=false;this.roundKills=this.kills;this.roundLosses=this.stats.losses;this.roundIntensity=0;this.shopOffers=[];this.phase='playing';this.shotTimer=0;
  }
  buyRoundOffer(id:RoundOffer['id']){
    if(this.phase!=='shopping')return false;
    const offer=this.shopOffers.find(o=>o.id===id);
    if(!offer||this.roundCoins<offer.price)return false;
    this.roundCoins-=offer.price;
    if(id==='recruits'){this.soldiers=Math.min(ARMY_CAP,this.soldiers+offer.amount);this.troops.sync(this.soldiers);}
    if(id==='power')this.roundPower++;
    if(id==='guard')this.guard+=offer.amount;
    if(id==='weapon'){this.runWeapon=offer.weapon;this.weapon=undefined;this.weaponUntil=0;}
    this.beginRound();return true;
  }
  skipRoundShop(){if(this.phase!=='shopping')return false;this.beginRound();return true;}
  private completeRound(){
    if(this.roundSpawned<roundSpec(this.round).groups||this.enemies.some(e=>!e.dead)||this.enemyBullets.some(b=>!b.dead))return;
    if(this.gates.some(g=>!g.passed)||this.powerups.some(p=>!p.collected))return;
    this.roundLastReward=roundReward(this.round,this.kills-this.roundKills);this.roundCoins+=this.roundLastReward;
    this.shopOffers=roundOffers(this.round,this.soldiers,this.runWeapon);this.phase='shopping';this.bullets=[];this.bridges=[];this.giantUntil=0;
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
      if(this.soldiers<44)this.gates.push({id:this.gateId++,distance:this.playerDistance+22,passed:false,lucky:false,left:{op:'+',value:4},right:{op:'+',value:2}});
      if(this.round%3===0)this.addPowerup(this.elapsed>=this.nextGiantAt?'giant':'troops',this.lane,this.playerDistance+24);
      if(this.powerups.some(p=>p.reward==='giant'))this.nextGiantAt=this.elapsed+180;
    }
    if(this.roundSpawned>=spec.groups)return;
    const near=live.some(e=>!e.entry&&e.distance-this.playerDistance<18);
    const empty=!live.length;
    // Clear victories shorten the wait. Under pressure, finish the engagement first.
    if(empty)this.roundNextAt=Math.min(this.roundNextAt,this.roundLastSpawn+roundDelay(this.roundIntensity,false,true));
    if(this.elapsed<this.roundNextAt)return;
    if(near){this.roundNextAt=this.elapsed+1;return;}
    const batch=this.roundSpawned++,peak=batch>=spec.groups-2;
    const lane:Lane=batch===0?this.lane:batch%2===0?1:-1;
    const overpass=this.round>=3&&batch===spec.groups-2;
    const boss=spec.boss&&batch===spec.groups-1;
    // Faster clears bring the next formation closer, with at least ~3s to react.
    const gap=overpass?42:live.length?48:this.roundIntensity>.6?34:27;
    this.spawnWave(false,{lane,count:boss?1:Math.round(spec.count*(peak?1.25:1)),gap,hp:this.roundBaseStrength*spec.hp*(boss?25:1),speed:boss?1.8:spec.speed,shooters:boss?0:spec.shooters,boss});
    if(boss)this.spawnWave(false,{lane,count:Math.min(20,Math.ceil(spec.count*.5)),gap:gap+7,hp:this.roundBaseStrength*spec.hp,speed:1.8,shooters:1});
    if(overpass&&!boss){
      const group=this.formations.get(this.wave)!;const bridge:Bridge={id:this.id++,distance:group.distance,lane,until:this.elapsed+16};this.bridges.push(bridge);
      const members=this.enemies.filter(e=>e.wave===this.wave),rows=Math.ceil(members.length/5);group.releaseAt=this.elapsed+4.4+(rows-1)*.075;
      members.forEach((e,i)=>{e.entry={bridgeId:bridge.id,starts:this.elapsed,lands:this.elapsed+4.4+Math.floor(i/5)*.075,from:lane<0?-13:13,distance:e.distance};});
    }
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
  update(dt:number){
    if(this.phase==='overrun'){dt=clamp(dt,0,.05);if(dt)this.updateOverrun(dt);return;}
    if(this.phase!=='playing')return;dt=clamp(dt,0,.05);if(!dt)return;
    this.troops.sync(this.soldiers);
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
    this.troops.update(dt,this.troops.center(this.x)-previousCenter);
    const playerDistance=this.playerDistance;
    if(this.rounds)this.updateRounds(dt);else if(this.choreographed)this.updateSequence(dt);else this.updateTutorial();this.updateSkyRaid(dt);
    // Save a full charge during quiet stretches; fire automatically into a reachable target.
    const ahead=(target:{lane?:Lane;distance:number})=>target.lane===this.lane&&target.distance>playerDistance&&target.distance-playerDistance<65;
    if(this.abilityCharge>=100&&(this.enemies.some(e=>!e.dead&&!e.entry&&ahead(e))||this.skyRaiders.some(e=>e.landed&&!e.dead&&ahead(e))||this.powerups.some(p=>!p.collected&&p.hp>0&&ahead(p))))this.activateAbility();
    if(this.soldiers<=0){this.endReason='La squadra è stata eliminata. Usa la raffica o cambia corsia per evitare gli impatti.';this.finish();return;}
    for(const gate of this.gates)if(!gate.passed&&playerDistance>=gate.distance){
      // Record the fight before the portal replenishes the squad.
      gate.passed=true;this.lastGateDistance=gate.distance;const choice=this.x<0?gate.left:gate.right,before=this.soldiers;
      const rejected=!!choice.weapon&&before<=choice.value;
      if(choice.weapon&&!rejected){
        // A voluntary purchase pays the full displayed cost, bypassing combat protection.
        this.loss(choice.value,this.x,true);this.weapon=choice.weapon;this.weaponUntil=this.elapsed+WEAPON_DURATION;
      }else if(!choice.weapon){this.soldiers=applyGate(before,choice.op,choice.value);this.troops.sync(this.soldiers);}
      this.events.push({type:'gate',x:this.x,distance:playerDistance,text:choice.op+choice.value,gain:this.soldiers-before,multiplier:choice.op==='×',weapon:choice.weapon,rejected,troops:this.soldiers});
      if(gate.id>0&&gate.id%2===0)this.recoveryUntil=this.elapsed+2.2;
      if(!this.rounds&&!this.choreographed&&(!this.tutorialActive||this.elapsed>45))this.addGate();
    }
    this.gates=this.gates.filter(g=>!g.passed||playerDistance-g.distance<5);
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
    if(this.shotTimer<=0&&(!this.rounds||this.enemies.some(e=>!e.dead&&!e.entry&&e.lane===this.lane&&e.distance>playerDistance)||this.powerups.some(p=>!p.collected&&p.lane===this.lane))&&Math.abs(this.x-this.targetX)<.25){
      const mode=this.activeWeapon,weapon=mode?WEAPONS[mode]:undefined;
      const interval=(weapon?.interval??FIRE_INTERVAL)*(this.abilityActive?.55:1);
      this.shotTimer=interval;
      const count=mode==='grenade'?Math.min(5,Math.ceil(this.soldiers/10)):shotCount(this.soldiers);
      const damage=bulletDamage(this.save.power,this.soldiers)*this.damageMultiplier*this.soldiers/Math.max(1,count)*(weapon?.damage??1),center=this.troops.center(this.x);
      const ready=this.troops.units.filter(u=>!u.joining),frontZ=Math.max(-100,...ready.map(u=>u.z));
      const front=ready.filter(u=>u.z>=frontZ-.2).sort((a,b)=>a.x-b.x);
      // Queue staggered launches; only the volley event plays audio. Muzzles follow actual launches.
      let delay=0;
      if(front.length)for(let i=0;i<count;i++){
        const unit=front[count>1?Math.round(i*(front.length-1)/(count-1)):0];
        const jitter=((this.id*37+unit.id*17)%101)/100;
        if(i)delay+=mode==='grenade'?.12+jitter*.045:interval/count*(.6+jitter*.3);
        for(let pellet=0;pellet<(weapon?.pellets??1);pellet++)this.bullets.push({empowered:this.abilityActive,delay,launched:false,explosionSound:i===0,blastLimit:Math.max(4,Math.ceil(this.soldiers/4))*(this.abilityActive?2:1),flight:0,flightTime:.64+i*.035,travelled:0,range:weapon?.range??40,vx:(pellet-((weapon?.pellets??1)-1)/2)*(weapon?.spread??0),id:this.id++,troopId:unit.id,lane:this.lane,x:center+unit.x-.2*unit.scale,y:.99*unit.scale,distance:playerDistance+unit.z+1.05*unit.scale,scale:unit.scale,damage:damage/(weapon?.pellets??1),dead:false,weapon:mode,remainingHits:this.abilityActive?Math.max(3,weapon?.targets??1):(weapon?.targets??1),retention:this.abilityActive?1:(weapon?.retention??1),hitIds:[]});
      }
      if(front.length){if(fighting){this.stats.shots+=count*(weapon?.pellets??1);this.waveStats.shots+=count*(weapon?.pellets??1);}this.events.push({type:'shot',x:this.x,distance:playerDistance});}
    }
    if(this.giantActive){
      this.giantShot-=dt;
      if(this.giantShot<=0){
        this.giantShot=.08;
        const x=this.troops.center(this.x),distance=playerDistance+4.4;
        this.bullets.push({id:this.id++,x,y:2.1,distance,scale:2,damage:bulletDamage(this.save.power,this.soldiers)*this.damageMultiplier*this.soldiers*.6,dead:false,lane:this.lane,weapon:'heavy',range:48,travelled:0});
        this.events.push({type:'shot',x,distance,muzzles:[{x,y:2.1,distance}]});
      }
    }
    // Survivors smoothly fill the front ranks of their shared formation.
    this.reformEnemies(dt);
    for(const group of this.formations.values()){if(this.elapsed>=(group.releaseAt??0))group.distance-=dt*group.speed;group.x=group.lane*LANE_X;}
    for(const enemy of this.enemies){
      if(enemy.dead)continue;
      if(enemy.entry){if(this.elapsed<enemy.entry.lands)continue;enemy.entry=undefined;if(enemy.shooter)enemy.fireTimer=0;this.events.push({type:'entry-land',x:enemy.x,distance:enemy.distance});}
      const group=this.formations.get(enemy.wave);
      if(group){enemy.x=group.x+enemy.slotX;enemy.distance=group.distance+enemy.slotZ;}
      const gap=enemy.distance-playerDistance;
      if(enemy.shooter&&gap>10&&gap<58){
        enemy.fireTimer-=dt*(1+.25*Math.floor(this.elapsed/60));
        if(enemy.fireTimer<=0&&this.enemyBullets.filter(b=>!b.dead).length<5){
          this.enemyFire(enemy);enemy.fireTimer=3.2+(enemy.id%4)*.25;
        }
      }
    }
    // Spatial queries still resolve every projectile independently, including against a giant.
    const grid=new EnemyGrid(this.enemies.filter(e=>!e.entry));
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
          const target=this.enemies.filter(e=>!e.dead&&!e.entry&&e.lane===bullet.lane&&e.distance>playerDistance+4).sort((a,b)=>a.distance-b.distance)[0];
          const crate=this.powerups.filter(p=>!p.collected&&p.hp>0&&p.lane===bullet.lane&&p.distance>playerDistance+2).sort((a,b)=>a.distance-b.distance)[0];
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
      if(crate){const first=grid.firstHit(bullet.x,before,bullet.distance,bullet.lane);if(!first||crate.distance-.5<first.distance-first.radius){this.hitPowerup(crate,rangedDamage(bullet.damage,bullet.travelled??0,bullet.range));bullet.dead=true;continue;}}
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
    for(const enemy of this.enemies)if(!enemy.dead&&!enemy.entry&&enemy.distance<playerDistance+(enemy.boss?1.5:.65)){
      const touching=enemy.lane===this.lane&&Math.abs(enemy.x-this.troops.center(this.x))<this.troops.halfWidth+enemy.radius;
      if(!touching){
        if(enemy.distance<playerDistance-1){this.breach(enemy);return;}
        continue;
      }
      enemy.dead=true;
      const group=this.formations.get(enemy.wave);
      if(group&&!enemy.boss){const survivors=this.enemies.filter(e=>!e.dead&&!e.boss&&e.wave===enemy.wave).length;group.hp=Math.min(group.hp,survivors*group.unitHp);}
      this.stats.contacts++;this.waveStats.contacts++;
      // Every physical contact trades exactly one soldier, even below the pacing reserve.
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
    if(this.rounds&&this.soldiers>0)this.completeRound();
    if(this.soldiers<=0){this.soldiers=0;this.endReason='La squadra è stata eliminata. Usa la raffica o cambia corsia per evitare gli impatti.';this.finish();}
  }
}
