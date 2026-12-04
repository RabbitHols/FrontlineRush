import {skyRaidLoss,type SkyRaider,type SkyRaidReport} from './sky-raid';
import {PROJECTILE_TRAVEL,rangedDamage} from './projectiles';
import {squadRhythm} from './squad-rhythm';
import {forecastSpawn,type SpawnForecast,type SpawnContext} from './spawn-forecast';
import {budgetEncounter} from './encounter-budget';
import {runReward} from './economy';
import {WEAPONS,WEAPON_DURATION,RUN_WEAPON_COST,type WeaponMode,type GateChoice} from './weapons';
import {TroopFormation,type Troop} from './troops';
import {EnemyGrid} from './enemy-grid';
import { ARMY_CAP,LANE_X,type Lane,FIRE_INTERVAL,PLAYER_SPEED,MANEUVER_BACK,MANEUVER_FORWARD,MANEUVER_SPEED,bulletDamage,coastConfig,shotCount,startingArmy } from './progression';
import { Director,initialPerformance,clamp,type Performance,type WavePlan } from './director';
export {upgradeCost} from './progression';
export type Phase='ready'|'playing'|'paused'|'lost';
export type Save={version:3;locale?:string;coins:number;army:number;power:number;best:number;sound:boolean;bestTime:number;bestWave:number;runs:number;lossStreak:number;performance:Performance};
export const freshSave=():Save=>({version:3,coins:0,army:0,power:0,best:0,sound:true,bestTime:0,bestWave:0,runs:0,lossStreak:0,performance:initialPerformance()});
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
  return s;
}
export const applyGate=(count:number,op:string,value:number)=>clamp(op==='×'?count*value:op==='+'?count+value:count-value,1,ARMY_CAP);
export type Gate={id:number;distance:number;passed:boolean;lucky:boolean;left:GateChoice;right:GateChoice};
export type Enemy={lane:Lane;id:number;x:number;distance:number;hp:number;maxHp:number;speed:number;charging:boolean;boss:boolean;dead:boolean;shooter:boolean;fireTimer:number;wave:number;slotX:number;slotZ:number;scale:number;radius:number;contactDamage:number};
export type EnemyFormation={lane:Lane;wave:number;x:number;distance:number;speed:number;halfWidth:number;hp:number;unitHp:number;columns:number;contactQuota?:number};
export type Bullet={id:number;x:number;distance:number;damage:number;dead:boolean;delay?:number;launched?:boolean;blastLimit?:number;explosionSound?:boolean;flight?:number;flightTime?:number;origin?:number;landing?:number;travelled?:number;range?:number;vx?:number;y?:number;scale?:number;troopId?:number;lane?:Lane;weapon?:WeaponMode;remainingHits?:number;hitIds?:number[];retention?:number};
export type EnemyBullet=Bullet&{vx:number;vz:number;pressure?:boolean;pressureFloor?:number;finale?:boolean};
export type GameEvent={type:'airdrop'|'drop-land'|'drop-contact'|'muzzle'|'powerup'|'explosion'|'shot'|'enemy-shot'|'gate'|'hit'|'kill'|'hurt'|'wave'|'pressure'|'obstacle'|'end';x:number;distance:number;silent?:boolean;text?:string;gain?:number;multiplier?:boolean;weapon?:WeaponMode;rejected?:boolean;fallen?:{id:number;scale:number};victim?:{id:number;scale:number;blastX:number;blastDistance:number};troops?:number;loss?:number;casualties?:Troop[];muzzles?:{x:number;y:number;distance:number}[]};
export type ObstacleChoice={kind:'wall'|'bars'|'open';cost:number};
export type Obstacle={id:number;distance:number;passed:boolean;brokenLane?:Lane;left:ObstacleChoice;right:ObstacleChoice};
export type ShootPowerup={id:number;lane:Lane;distance:number;hp:number;maxHp:number;reward:'giant'|'troops'|'heavy';collected:boolean};
export type Metrics={shots:number;hits:number;kills:number;seconds:number;distance:number;spawned:number;contacts:number;enemyShots:number;enemyHits:number;losses:number;nearKills:number;midKills:number;farKills:number;pressureShots:number;pressureHits:number};
const metrics=():Metrics=>({shots:0,hits:0,kills:0,seconds:0,distance:0,spawned:0,contacts:0,enemyShots:0,enemyHits:0,losses:0,nearKills:0,midKills:0,farKills:0,pressureShots:0,pressureHits:0});
export class Game{
  skyRaiders:SkyRaider[]=[];skyRaids:SkyRaidReport[]=[];private nextSkyRaidAt=45;private skyRecoveryUntil=0;
  spawnForecasts:SpawnForecast[]=[];powerups:ShootPowerup[]=[];giantUntil=0;private nextClashAt=22;private giantShot=0;private nextGiantAt=180;private nextPowerup=26;private powerupId=0;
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
  troops=new TroopFormation();formations=new Map<number,EnemyFormation>();private recoveryUntil=0;private emptyFieldTime=0;private pressureCooldown=0;private pressureWarning=0;private finaleTimer=0;private finaleWarned=false;
  bullets:Bullet[]=[];enemyBullets:EnemyBullet[]=[];enemies:Enemy[]=[];gates:Gate[]=[];events:GameEvent[]=[];
  director!:Director;stats=metrics();waveStats=metrics();plans:WavePlan[]=[];waveResults:{wave:number;troops:number;losses:number;pace:string}[]=[];
  private nextGate=0;private lastGateDistance=0;private recordedWave=0;private gateId=0;
  constructor(public save:Save,private seed?:number){this.reset();}
  get config(){return coastConfig(this.elapsed);}
  get playerDistance(){return this.distance+this.offset;}
  get powerupBreather(){
    if(this.director.pacing(this.elapsed).finale)return false;
    const gate=this.gates.find(g=>!g.passed&&g.id>0&&g.id%2===0);
    return this.elapsed<this.recoveryUntil||!!(gate&&gate.distance-this.playerDistance>=0&&gate.distance-this.playerDistance<=12);
  }
  get gateProgress(){const next=this.gates.find(g=>!g.passed);return next?clamp((this.playerDistance-this.lastGateDistance)/(next.distance-this.lastGateDistance),0,1):0;}
  reset(){
    this.skyRaiders=[];this.skyRaids=[];this.nextSkyRaidAt=45;this.skyRecoveryUntil=0;
    this.phase='ready';this.runWeapon=undefined;this.weapon=undefined;this.weaponUntil=0;this.distance=0;this.x=LANE_X;this.targetX=LANE_X;this.offset=0;this.targetOffset=0;this.soldiers=startingArmy(this.save.army);this.kills=0;this.earned=0;this.elapsed=0;this.shotTimer=0;this.id=0;this.wave=0;this.runCoins=0;this.newRecord=false;
    this.spawnForecasts=[];this.powerups=[];this.giantUntil=0;this.nextClashAt=22;this.giantShot=0;this.nextGiantAt=180;this.nextPowerup=26;this.powerupId=0;
    this.obstacles=[];this.nextObstacle=24;this.obstacleId=0;this.endReason='';
    this.troops.reset(this.soldiers);this.formations.clear();this.recoveryUntil=0;this.emptyFieldTime=0;this.pressureCooldown=0;this.pressureWarning=0;this.finaleTimer=0;this.finaleWarned=false;
    this.bullets=[];this.enemyBullets=[];this.enemies=[];this.gates=[];this.events=[];this.stats=metrics();this.waveStats=metrics();this.plans=[];this.waveResults=[];this.recordedWave=0;this.gateId=0;this.lastGateDistance=0;
    this.director=new Director(this.seed??((this.save.runs+1)*7919+Math.floor(Math.random()*1e8)),this.save.performance,this.save.lossStreak);
    this.nextGate=8;this.addGate();this.addPowerup();this.spawnWave(true);this.nextSkyRaidAt=38+this.director.random()*18;this.events=[];
  }
  private killEnemy(enemy:Enemy,blast?:Bullet){
    if(enemy.dead)return;
    enemy.dead=true;this.kills++;this.stats.kills++;this.waveStats.kills++;
    const gap=Math.max(0,enemy.distance-this.playerDistance);this.stats.distance+=gap;this.waveStats.distance+=gap;
    const band=gap<10?'nearKills':gap<22?'midKills':'farKills';this.stats[band]++;this.waveStats[band]++;
    this.runCoins+=enemy.boss?5:1;
    this.events.push({type:'kill',x:enemy.x,distance:enemy.distance,fallen:{id:enemy.id,scale:enemy.scale},victim:blast?{id:enemy.id,scale:enemy.scale,blastX:blast.x,blastDistance:blast.distance}:undefined});
  }
  private damageFormation(target:Enemy,damage:number,blast?:Bullet){
    const group=this.formations.get(target.wave);
    if(target.boss||!group){target.hp-=damage;if(target.hp<=0)this.killEnemy(target,blast);return;}
    // Infantry has one shared health pool. Meshes represent its remaining strength.
    const members=this.enemies.filter(e=>!e.dead&&!e.boss&&e.wave===target.wave).sort((a,b)=>a.slotZ-b.slotZ||a.id-b.id);
    // Deliberate director intervention: the final few infantry survive fire until contact.
    // The quota shrinks if the player's army is already suffering, and stops in the finale.
    const quota=this.director.pacing(this.elapsed).finale?0:Math.min(group.contactQuota??0,members.length,Math.max(0,this.soldiers-12));
    group.contactQuota=quota;
    group.hp=Math.max(quota*group.unitHp,group.hp-damage,0);
    const remaining=Math.ceil(Math.max(0,group.hp-1e-8)/group.unitHp);
    const losses=Math.max(0,members.length-remaining);
    for(let i=0;i<losses;i++)this.killEnemy(members[i],blast);
  }
  private reformEnemies(dt:number){
    const blend=1-Math.exp(-10*dt);
    for(const group of this.formations.values()){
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
    for(const target of this.powerups)if(!target.collected&&target.hp>0&&target.lane===bullet.lane&&Math.abs(target.distance-bullet.distance)<3)this.hitPowerup(target,bullet.damage);
    let hit=false;const damageByGroup=new Map<number,{target:Enemy;damage:number}>();
    for(const enemy of this.enemies){
      if(enemy.dead||enemy.lane!==bullet.lane)continue;
      const distance=Math.hypot(enemy.x-bullet.x,enemy.distance-bullet.distance);
      if(distance>3+enemy.radius)continue;
      // Walls shield targets from explosions as well as direct projectiles.
      if(this.obstacles.some(o=>(enemy.lane===-1?o.left:o.right).kind==='wall'&&o.distance>Math.min(bullet.distance,enemy.distance)&&o.distance<Math.max(bullet.distance,enemy.distance)))continue;
      const damage=bullet.damage*Math.max(.35,1-distance/5);hit=true;
      const group=this.formations.get(enemy.wave);
      if(!enemy.boss&&group){const entry=damageByGroup.get(enemy.wave);if(entry)entry.damage=Math.max(entry.damage,damage);else damageByGroup.set(enemy.wave,{target:enemy,damage});}
      else this.damageFormation(enemy,damage,bullet);
    }
    // One blast has a bounded damage budget per formation, independent of crowd density.
    for(const {target,damage} of damageByGroup.values()){
      const group=this.formations.get(target.wave)!;
      this.damageFormation(target,Math.min(damage,group.unitHp*(bullet.blastLimit??6)),bullet);
    }
    if(hit){this.stats.hits++;this.waveStats.hits++;}
  }
  private addGate(){this.gates.push({id:this.gateId++,distance:this.nextGate,passed:false,...this.director.gate(this.soldiers,this.elapsed)});this.nextGate+=42;}
  private addObstacle(){}
  private addPowerup(reward?:ShootPowerup['reward'],lane:Lane=this.lane,distance=this.nextPowerup){
    const id=this.powerupId++;
    this.powerups.push({id,lane,distance,hp:50,maxHp:50,reward:reward??(id%2?'heavy':'troops'),collected:false});
    if(!reward)this.nextPowerup+=60;
  }
  private hitPowerup(target:ShootPowerup,damage:number){
    if(target.hp<=0)return;
    target.hp=Math.max(0,target.hp-Math.max(1,Math.ceil(damage*4)));
  }
  private collectPowerup(target:ShootPowerup){
    if(target.collected||target.hp>0)return;
    target.collected=true;
    if(target.reward==='giant'){this.giantUntil=this.elapsed+20;this.giantShot=0;this.nextGiantAt=Math.max(this.nextGiantAt,this.elapsed+180);}
    else if(target.reward==='heavy'){this.weapon='heavy';this.weaponUntil=this.elapsed+8;}
    else{this.soldiers=Math.min(ARMY_CAP,this.soldiers+5);this.troops.sync(this.soldiers);}
    this.events.push({type:'powerup',x:target.lane*LANE_X,distance:target.distance,text:target.reward==='giant'?'GIGANTE ALLEATO · 20 s':target.reward==='heavy'?'COLPI PESANTI':'RINFORZI +5'});
  }
  private trySkyRaid(){
    // Schedule into a clear gap: no simultaneous infantry, bullets, purchases or finale.
    if(this.skyRaiders.length||this.elapsed<this.nextSkyRaidAt||this.elapsed<this.skyRecoveryUntil||this.soldiers<20||this.director.targetDuration-this.elapsed<45||this.powerupBreather)return false;
    if(this.enemies.some(e=>!e.dead)||this.enemyBullets.some(b=>!b.dead))return false;
    const near=(distance:number)=>distance>=this.playerDistance-1&&distance-this.playerDistance<PLAYER_SPEED*4.5;
    if(this.gates.some(g=>!g.passed&&near(g.distance))||this.powerups.some(p=>!p.collected&&near(p.distance))||near(this.nextPowerup))return false;
    const count=skyRaidLoss(this.soldiers,this.director.random()),center=this.troops.center(this.x);
    this.skyRaids.push({startedAt:this.elapsed,startArmy:this.soldiers,plannedLoss:count,actualLoss:0});if(this.skyRaids.length>16)this.skyRaids.shift();
    this.skyRaiders=Array.from({length:count},(_,i)=>{
      const row=Math.floor(i/5),columns=Math.min(5,count-row*5),slotX=((i%5)-(columns-1)/2)*.55;
      return {id:this.id++,x:center+slotX,distance:this.playerDistance+5+row*.4,slotX,gap:5+row*.4,y:12,age:0,delay:i/Math.max(1,count-1)*.7,landed:false,dead:false,scale:.8};
    });
    this.pressureWarning=0;this.nextClashAt=Math.max(this.nextClashAt,this.elapsed+18);
    this.events.push({type:'airdrop',x:center,distance:this.playerDistance+5,text:'INCURSIONE DALL’ALTO'});
    return true;
  }
  private updateSkyRaid(dt:number){
    if(!this.skyRaiders.length)return;
    const report=this.skyRaids.at(-1)!;
    for(const enemy of this.skyRaiders){
      enemy.age+=dt;enemy.x+=(this.troops.center(this.x)+enemy.slotX-enemy.x)*(1-Math.exp(-10*dt));
      const fall=Math.max(0,enemy.age-enemy.delay)/.85;
      enemy.y=12*(1-Math.min(1,fall*fall));
      if(fall>=1){
        if(!enemy.landed){enemy.landed=true;this.events.push({type:'drop-land',x:enemy.x,distance:this.playerDistance+enemy.gap});}
        enemy.gap=Math.max(.5,enemy.gap-dt*10);
      }
      enemy.distance=this.playerDistance+enemy.gap;
      if(enemy.landed&&enemy.gap<=.65&&Math.abs(enemy.x-this.troops.center(this.x))<this.troops.halfWidth+.4){
        enemy.dead=true;
        if(this.soldiers>1){this.loss(1,enemy.x,true);this.stats.contacts++;report.actualLoss++;}
        this.events.push({type:'drop-contact',x:enemy.x,distance:enemy.distance,fallen:{id:enemy.id,scale:enemy.scale}});
      }
    }
    this.skyRaiders=this.skyRaiders.filter(e=>!e.dead);
    if(!this.skyRaiders.length){
      report.finishedAt=this.elapsed;report.endArmy=this.soldiers;
      this.skyRecoveryUntil=this.elapsed+3;this.recoveryUntil=Math.max(this.recoveryUntil,this.skyRecoveryUntil);
      this.nextSkyRaidAt=this.elapsed+48+this.director.random()*26;
      this.nextClashAt=Math.max(this.nextClashAt,this.elapsed+15);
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
  private spawnWave(opening=false){
    this.observeWave();const plan=this.director.plan(++this.wave,this.soldiers,this.save.power,this.elapsed,this.lane);
    if(opening){plan.count=clamp(this.soldiers*3,30,120);plan.shooters=1;plan.hp=.55;plan.gap=23;}
    const massive=!opening&&this.wave%4===0;
    const mixed=massive||(!opening&&plan.kind==='giant'&&this.wave%2===0);
    if(mixed){plan.kind='formation';plan.count=massive?180:90;plan.hp=Math.min(1.1,Math.max(.35,plan.hp>5?.7:plan.hp));plan.speed=3.2;plan.gap=massive?52:40;plan.shooters=Math.min(5,plan.shooters);plan.contactDamage=1;}
    if(massive&&this.elapsed>=this.nextGiantAt&&!this.powerups.some(p=>!p.collected&&p.reward==='giant')){this.nextGiantAt=this.elapsed+180;this.addPowerup('giant',plan.lane,this.playerDistance+12);this.events.push({type:'powerup',x:plan.lane*LANE_X,distance:this.playerDistance,text:'ORDA IN ARRIVO · SBLOCCA IL GIGANTE'});}
    const context=this.spawnContext();
    if(plan.kind!=='giant')plan.speed=Math.min(plan.speed,3.2+context.progress);
    const forecast=forecastSpawn(plan,context);
    this.spawnForecasts.push(forecast);if(this.spawnForecasts.length>32)this.spawnForecasts.shift();
    const escortHp=budgetEncounter(plan,this.soldiers,this.save.power,this.runWeapon,context.progress,context.accuracy,mixed,forecast);
    this.plans.push(plan);if(this.plans.length>32)this.plans.shift();this.waveStats=metrics();
    const obstacle=this.obstacles.find(o=>!o.passed&&o.distance<this.playerDistance+plan.gap+6);
    if(obstacle?.left.kind==='wall')plan.lane=1;else if(obstacle?.right.kind==='wall')plan.lane=-1;
    const columns=plan.kind==='giant'?1:Math.min(plan.count,5);
    const spacing=.68;
    const rowSpacing=.75;
    const halfWidth=plan.kind==='giant'?1.5:(columns-1)*spacing/2;
    const center=plan.lane*LANE_X;
    this.formations.set(this.wave,{lane:plan.lane,wave:this.wave,x:center,distance:this.playerDistance+plan.gap,speed:plan.speed,halfWidth,hp:plan.hp*plan.count,unitHp:plan.hp,columns});
    if(!opening&&plan.kind==='formation'&&this.elapsed>=this.nextClashAt&&squadRhythm(this.elapsed).assault&&this.soldiers>=18&&!this.director.pacing(this.elapsed).finale){
      const group=this.formations.get(this.wave)!;
      group.contactQuota=Math.min(plan.count,12,Math.max(4,Math.round(this.soldiers*.25)),this.soldiers-12);
      this.nextClashAt=this.elapsed+28+this.director.random()*8;
      plan.pace='close';
    }
    for(let i=0;i<plan.count;i++){
      const shooter=i>=plan.count-plan.shooters,row=Math.floor(i/columns),inRow=Math.min(columns,plan.count-row*columns);
      const slotX=((i%columns)-(inRow-1)/2)*spacing,slotZ=row*rowSpacing;
      const scale=plan.kind==='giant'?plan.scale:.8;
      this.enemies.push({lane:plan.lane,id:this.id++,x:center+slotX,distance:this.playerDistance+plan.gap+slotZ,hp:plan.hp,maxHp:plan.hp,speed:plan.speed,charging:true,boss:plan.kind==='giant',dead:false,shooter,fireTimer:.60+(i%4)*.16,wave:this.wave,slotX,slotZ,scale,radius:plan.kind==='giant'?1.5:Math.max(.12,scale*.65),contactDamage:plan.contactDamage});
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
  start(weapon?:WeaponMode){
    if(this.phase!=='ready')return false;
    const cost=weapon?RUN_WEAPON_COST[weapon]:0;
    if(!Number.isFinite(cost)||this.save.coins<cost)return false;
    this.save.coins-=cost;this.runWeapon=weapon;
    if(weapon){
      const plan=this.plans[0],group=this.formations.get(1)!;
      const context=this.spawnContext(),forecast=forecastSpawn(plan,context);this.spawnForecasts[0]=forecast;
      budgetEncounter(plan,this.soldiers,this.save.power,weapon,0,this.director.performance.accuracy,false,forecast);
      plan.count=Math.min(plan.count,this.enemies.length);
      this.enemies=this.enemies.slice(0,plan.count);
      group.hp=plan.hp*plan.count;group.unitHp=plan.hp;group.speed=plan.speed;
      this.enemies.forEach((e,i)=>{e.hp=e.maxHp=plan.hp;e.speed=plan.speed;e.shooter=i>=plan.count-plan.shooters;});
      this.stats.spawned=this.waveStats.spawned=plan.count;
    }
    this.phase='playing';return true;
  }
  finish(){
    if(this.phase!=='playing'&&this.phase!=='paused')return;
    this.observeWave();this.phase='lost';this.newRecord=this.elapsed>this.save.bestTime;
    this.earned=runReward(this.elapsed,this.runCoins);this.save.coins+=this.earned;this.save.best=Math.max(this.save.best,this.kills);this.save.bestTime=Math.max(this.save.bestTime,this.elapsed);this.save.bestWave=Math.max(this.save.bestWave,this.wave);this.save.runs++;
    this.save.lossStreak=this.elapsed<40?Math.min(4,this.save.lossStreak+1):0;this.save.performance={...this.director.performance};
    this.events.push({type:'end',x:0,distance:this.playerDistance});
  }
  private loss(amount:number,x:number,bypassPacing=false){const reserve=bypassPacing?0:this.director.pacing(this.elapsed).reserve;const damage=Math.min(Math.max(0,this.soldiers-reserve),amount);if(damage<=0)return;const casualties=this.troops.remove(damage,x-this.troops.center(this.x));this.soldiers-=damage;this.stats.losses+=damage;this.waveStats.losses+=damage;this.events.push({type:'hurt',x,distance:this.playerDistance,text:`−${damage}`,loss:damage,troops:this.soldiers,casualties});}
  private enemyFire(enemy:Enemy){
    const gap=Math.max(1,enemy.distance-this.playerDistance),flight=gap/(18+PLAYER_SPEED);
    this.enemyBullets.push({id:this.id++,x:enemy.x,distance:enemy.distance-.5,damage:1,dead:false,lane:enemy.lane,vx:clamp(((enemy.lane===this.lane?this.x:enemy.lane*LANE_X)-enemy.x)/flight,-5,5),vz:-18});
    this.stats.enemyShots++;this.waveStats.enemyShots++;this.events.push({type:'enemy-shot',x:enemy.x,distance:enemy.distance});
  }
  private updatePressure(dt:number){
    if(this.skyRaiders.length||this.elapsed<this.skyRecoveryUntil)return;
    if(this.director.pacing(this.elapsed).finale){
      if(!this.finaleWarned){this.finaleWarned=true;this.finaleTimer=.8;this.events.push({type:'pressure',x:this.x,distance:this.playerDistance,text:'FUOCO DI SBARRAMENTO'});}
      this.finaleTimer-=dt;
      if(this.finaleTimer<=0){
        this.finaleTimer=.25;
        // Both lanes are visibly under fire. Real projectiles travel before doing damage.
        for(const lane of [-1,1] as const){const x=lane*LANE_X,distance=this.playerDistance+10;
          this.enemyBullets.push({id:this.id++,x,distance,damage:8,dead:false,vx:0,vz:-18,pressure:true,finale:true,lane});
          this.stats.pressureShots++;this.waveStats.pressureShots++;this.events.push({type:'enemy-shot',x,distance});
        }
      }
      return;
    }
    const rhythm=squadRhythm(this.elapsed);
    if(this.powerupBreather||!rhythm.assault||[...this.formations.values()].some(g=>(g.contactQuota??0)>0)){this.pressureWarning=0;return;}
    this.pressureCooldown=Math.max(0,this.pressureCooldown-dt);
    if(this.pressureWarning>0){
      this.pressureWarning=Math.max(0,this.pressureWarning-dt);
      if(this.pressureWarning===0&&this.soldiers>42){
        const count=Math.min(this.soldiers-42,4+Math.floor(this.director.random()*4));
        for(let i=0;i<count;i++){
          const x=this.lane*LANE_X+(i%2?1:-1)*1.3,distance=this.playerDistance+10+i*.55;
          this.enemyBullets.push({id:this.id++,x,distance,damage:1,dead:false,vx:0,vz:-18,pressure:true,lane:this.lane});
          this.stats.pressureShots++;this.waveStats.pressureShots++;this.events.push({type:'enemy-shot',x,distance});
        }
      }
    }else if(this.soldiers>=45&&this.pressureCooldown===0){
      this.pressureWarning=.65;this.pressureCooldown=3.8;
      this.events.push({type:'pressure',x:this.x,distance:this.playerDistance,text:'FUOCO DI SBARRAMENTO'});
    }
  }
  update(dt:number){
    if(this.phase!=='playing')return;dt=clamp(dt,0,.05);if(!dt)return;
    this.troops.sync(this.soldiers);
    // Dense assaults refill quickly; every other portal creates a deliberate breathing window.
    // Existing enemies finish their approach naturally; no visible units are despawned.
    if(!this.enemies.some(e=>!e.dead)&&!this.skyRaiders.length){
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
    this.updateSkyRaid(dt);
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
      this.addGate();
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
    this.updatePressure(dt);
    this.shotTimer-=dt;
    if(this.shotTimer<=0&&Math.abs(this.x-this.targetX)<.25){
      const mode=this.activeWeapon,weapon=mode?WEAPONS[mode]:undefined;
      const interval=weapon?.interval??FIRE_INTERVAL;
      this.shotTimer=interval;
      const count=mode==='grenade'?Math.min(5,Math.ceil(this.soldiers/10)):shotCount(this.soldiers);
      const damage=bulletDamage(this.save.power,this.soldiers)*this.soldiers/Math.max(1,count)*(weapon?.damage??1),center=this.troops.center(this.x);
      const ready=this.troops.units.filter(u=>!u.joining),frontZ=Math.max(-100,...ready.map(u=>u.z));
      const front=ready.filter(u=>u.z>=frontZ-.2).sort((a,b)=>a.x-b.x);
      // Queue staggered launches; only the volley event plays audio. Muzzles follow actual launches.
      let delay=0;
      if(front.length)for(let i=0;i<count;i++){
        const unit=front[count>1?Math.round(i*(front.length-1)/(count-1)):0];
        const jitter=((this.id*37+unit.id*17)%101)/100;
        if(i)delay+=mode==='grenade'?.12+jitter*.045:interval/count*(.6+jitter*.3);
        for(let pellet=0;pellet<(weapon?.pellets??1);pellet++)this.bullets.push({delay,launched:false,explosionSound:i===0,blastLimit:Math.max(4,Math.ceil(this.soldiers/4)),flight:0,flightTime:.64+i*.035,travelled:0,range:weapon?.range??40,vx:(pellet-((weapon?.pellets??1)-1)/2)*(weapon?.spread??0),id:this.id++,troopId:unit.id,lane:this.lane,x:center+unit.x-.2*unit.scale,y:.99*unit.scale,distance:playerDistance+unit.z+1.05*unit.scale,scale:unit.scale,damage:damage/(weapon?.pellets??1),dead:false,weapon:mode,remainingHits:weapon?.targets??1,retention:weapon?.retention??1,hitIds:[]});
      }
      if(front.length){if(fighting){this.stats.shots+=count*(weapon?.pellets??1);this.waveStats.shots+=count*(weapon?.pellets??1);}this.events.push({type:'shot',x:this.x,distance:playerDistance});}
    }
    if(this.giantActive){
      this.giantShot-=dt;
      if(this.giantShot<=0){
        this.giantShot=.08;
        const x=this.troops.center(this.x),distance=playerDistance+4.4;
        this.bullets.push({id:this.id++,x,y:2.1,distance,scale:2,damage:bulletDamage(this.save.power,this.soldiers)*this.soldiers*.6,dead:false,lane:this.lane,weapon:'heavy',range:48,travelled:0});
        this.events.push({type:'shot',x,distance,muzzles:[{x,y:2.1,distance}]});
      }
    }
    // Survivors smoothly fill the front ranks of their shared formation.
    this.reformEnemies(dt);
    for(const group of this.formations.values()){group.distance-=dt*group.speed;group.x=group.lane*LANE_X;}
    for(const enemy of this.enemies){
      if(enemy.dead)continue;
      const group=this.formations.get(enemy.wave);
      if(group){enemy.x=group.x+enemy.slotX;enemy.distance=group.distance+enemy.slotZ;}
      const gap=enemy.distance-playerDistance;
      if(enemy.shooter&&gap>2&&gap<32){enemy.fireTimer-=dt;if(enemy.fireTimer<=0){this.enemyFire(enemy);enemy.fireTimer=this.plans.find(p=>p.index===enemy.wave)?.fireInterval??1.75;}}
    }
    // Spatial queries still resolve every projectile independently, including against a giant.
    const grid=new EnemyGrid(this.enemies);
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
          const target=this.enemies.filter(e=>!e.dead&&e.lane===bullet.lane&&e.distance>playerDistance+4).sort((a,b)=>a.distance-b.distance)[0];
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
      while(!bullet.dead){
        const enemy=grid.firstHit(bullet.x,before,bullet.distance,bullet.lane,bullet.hitIds);
        if(wall&&(!enemy||wall.distance-.35<enemy.distance-enemy.radius)){bullet.dead=true;this.events.push({type:'hit',x:bullet.x,distance:wall.distance});break;}
        if(!enemy)break;
        bullet.hitIds??=[];
        // Accuracy counts successful projectiles, not all penetrated targets.
        if(!bullet.hitIds.length){this.stats.hits++;this.waveStats.hits++;}
        bullet.hitIds.push(enemy.id);this.damageFormation(enemy,rangedDamage(bullet.damage,bullet.travelled??0,bullet.range));
        bullet.remainingHits=(bullet.remainingHits??1)-1;bullet.dead=bullet.remainingHits<=0;
        bullet.damage*=bullet.retention??1;
        this.events.push({type:'hit',x:bullet.x,distance:enemy.distance});
      }
    }
    if(this.playerDistance+38>=this.nextPowerup&&!this.powerups.some(p=>!p.collected&&p.distance>this.playerDistance+3))this.addPowerup();
    for(const target of this.powerups)if(!target.collected&&target.distance<=playerDistance+1&&target.distance>=playerDistance-1.5&&target.lane===this.lane)this.collectPowerup(target);
    this.powerups=this.powerups.filter(p=>!p.collected&&p.distance>=playerDistance-2);
    for(const enemy of this.enemies)if(!enemy.dead&&enemy.distance<playerDistance+(enemy.boss?1.5:.65)){
      if(enemy.lane!==this.lane){if(enemy.distance>=playerDistance-1)continue;this.endReason='I nemici hanno superato la squadra. Difendi entrambe le corsie.';this.loss(this.soldiers,this.x,true);this.finish();return;}
      enemy.dead=true;
      const group=this.formations.get(enemy.wave);
      if(group&&!enemy.boss){group.contactQuota=Math.max(0,(group.contactQuota??0)-1);const survivors=this.enemies.filter(e=>!e.dead&&!e.boss&&e.wave===enemy.wave).length;group.hp=Math.min(group.hp,survivors*group.unitHp);}
      if(enemy.lane===this.lane&&Math.abs(enemy.x-this.troops.center(this.x))<this.troops.halfWidth+enemy.radius){
        this.stats.contacts++;this.waveStats.contacts++;
        // Every physical contact trades exactly one soldier, even below the pacing reserve.
        this.loss(1,enemy.x,true);
        if(this.soldiers===0)break;
      }
    }
    for(const bullet of this.enemyBullets){
      if(bullet.pressure)bullet.vx=((bullet.lane===this.lane?this.x:(bullet.lane??1)*LANE_X)-bullet.x)*12;
      const oldX=bullet.x,oldGap=bullet.distance-previousPosition;bullet.x+=bullet.vx*dt;if(bullet.lane)bullet.x=clamp(bullet.x,bullet.lane*LANE_X-1.8,bullet.lane*LANE_X+1.8);bullet.distance+=bullet.vz*dt;const gap=bullet.distance-playerDistance;
      if(oldGap>=0&&gap<=.65){const t=clamp((oldGap-.65)/Math.max(.001,oldGap-gap),0,1),hitX=oldX+(bullet.x-oldX)*t;bullet.dead=true;if((!bullet.lane||bullet.lane===this.lane)&&Math.abs(hitX-this.x)<1.15){if(bullet.pressure){if(bullet.finale||this.soldiers>(bullet.pressureFloor??42)){this.stats.pressureHits++;this.waveStats.pressureHits++;this.loss(bullet.finale?bullet.damage:1,hitX);}}else{this.stats.enemyHits++;this.waveStats.enemyHits++;this.loss(bullet.damage,hitX);}}}
      if(gap< -3)bullet.dead=true;
    }
    this.bullets=this.bullets.filter(b=>!b.dead);this.enemyBullets=this.enemyBullets.filter(b=>!b.dead);this.enemies=this.enemies.filter(e=>!e.dead);
    const activeWaves=new Set(this.enemies.map(e=>e.wave));for(const wave of this.formations.keys())if(!activeWaves.has(wave))this.formations.delete(wave);
    if(this.soldiers<=0){this.soldiers=0;this.finish();}
  }
}
