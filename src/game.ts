import {WEAPONS,WEAPON_DURATION,type WeaponMode,type GateChoice} from './weapons';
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
export type EnemyFormation={lane:Lane;wave:number;x:number;distance:number;speed:number;halfWidth:number};
export type Bullet={id:number;x:number;distance:number;damage:number;dead:boolean;y?:number;scale?:number;troopId?:number;lane?:Lane;weapon?:WeaponMode;remainingHits?:number;hitIds?:number[];retention?:number};
export type EnemyBullet=Bullet&{vx:number;vz:number;pressure?:boolean;finale?:boolean};
export type GameEvent={type:'shot'|'enemy-shot'|'gate'|'hit'|'kill'|'hurt'|'wave'|'pressure'|'obstacle'|'end';x:number;distance:number;text?:string;gain?:number;multiplier?:boolean;weapon?:WeaponMode;rejected?:boolean;troops?:number;loss?:number;casualties?:Troop[];muzzles?:{x:number;y:number;distance:number}[]};
export type ObstacleChoice={kind:'wall'|'bars'|'open';cost:number};
export type Obstacle={id:number;distance:number;passed:boolean;brokenLane?:Lane;left:ObstacleChoice;right:ObstacleChoice};
export type Metrics={shots:number;hits:number;kills:number;seconds:number;distance:number;spawned:number;contacts:number;enemyShots:number;enemyHits:number;losses:number;nearKills:number;midKills:number;farKills:number;pressureShots:number;pressureHits:number};
const metrics=():Metrics=>({shots:0,hits:0,kills:0,seconds:0,distance:0,spawned:0,contacts:0,enemyShots:0,enemyHits:0,losses:0,nearKills:0,midKills:0,farKills:0,pressureShots:0,pressureHits:0});
export class Game{
  weapon:WeaponMode|undefined;weaponUntil=0;
  get activeWeapon(){return this.weaponUntil>this.elapsed?this.weapon:undefined;}
  get weaponSeconds(){return Math.max(0,Math.ceil(this.weaponUntil-this.elapsed));}
  phase:Phase='ready';distance=0;x=LANE_X;targetX=LANE_X;offset=0;targetOffset=0;soldiers=12;kills=0;earned=0;elapsed=0;shotTimer=0;id=0;wave=0;runCoins=0;newRecord=false;
  obstacles:Obstacle[]=[];private nextObstacle=24;private obstacleId=0;endReason='';
  get lane():Lane{return this.x<0?-1:1;}
  selectLane(lane:Lane){this.targetX=lane*LANE_X;}
  troops=new TroopFormation();formations=new Map<number,EnemyFormation>();private pendingWave=false;private emptyFieldTime=0;private pressureCooldown=0;private pressureWarning=0;private finaleTimer=0;private finaleWarned=false;
  bullets:Bullet[]=[];enemyBullets:EnemyBullet[]=[];enemies:Enemy[]=[];gates:Gate[]=[];events:GameEvent[]=[];
  director!:Director;stats=metrics();waveStats=metrics();plans:WavePlan[]=[];waveResults:{wave:number;troops:number;losses:number;pace:string}[]=[];
  private nextGate=0;private lastGateDistance=0;private recordedWave=0;private gateId=0;
  constructor(public save:Save,private seed?:number){this.reset();}
  get config(){return coastConfig(this.elapsed);}
  get playerDistance(){return this.distance+this.offset;}
  get gateProgress(){const next=this.gates.find(g=>!g.passed);return next?clamp((this.playerDistance-this.lastGateDistance)/(next.distance-this.lastGateDistance),0,1):0;}
  reset(){
    this.phase='ready';this.weapon=undefined;this.weaponUntil=0;this.distance=0;this.x=LANE_X;this.targetX=LANE_X;this.offset=0;this.targetOffset=0;this.soldiers=startingArmy(this.save.army);this.kills=0;this.earned=0;this.elapsed=0;this.shotTimer=0;this.id=0;this.wave=0;this.runCoins=0;this.newRecord=false;
    this.obstacles=[];this.nextObstacle=24;this.obstacleId=0;this.endReason='';
    this.troops.reset(this.soldiers);this.formations.clear();this.pendingWave=false;this.emptyFieldTime=0;this.pressureCooldown=0;this.pressureWarning=0;this.finaleTimer=0;this.finaleWarned=false;
    this.bullets=[];this.enemyBullets=[];this.enemies=[];this.gates=[];this.events=[];this.stats=metrics();this.waveStats=metrics();this.plans=[];this.waveResults=[];this.recordedWave=0;this.gateId=0;this.lastGateDistance=0;
    this.director=new Director(this.seed??((this.save.runs+1)*7919+Math.floor(Math.random()*1e8)),this.save.performance,this.save.lossStreak);
    this.nextGate=8;this.addGate();this.addObstacle();this.spawnWave(true);this.events=[];
  }
  private addGate(){this.gates.push({id:this.gateId++,distance:this.nextGate,passed:false,...this.director.gate(this.soldiers,this.elapsed)});this.nextGate+=34;}
  private addObstacle(){
    const id=this.obstacleId++,roll=this.director.random(),wallLeft=this.director.random()<.5;
    const cost=Math.min(8,Math.max(2,Math.round(2+this.soldiers*.08+this.director.performance.skill)));
    const wall:ObstacleChoice={kind:'wall',cost:0},bars:ObstacleChoice={kind:'bars',cost},open:ObstacleChoice={kind:'open',cost:0};
    const forced=id%3===1||roll<.3;
    const pair=forced?[wall,bars]:roll<.8?[wall,open]:[bars,open];
    this.obstacles.push({id,distance:this.nextObstacle,passed:false,left:pair[wallLeft?0:1],right:pair[wallLeft?1:0]});this.nextObstacle+=34;
  }
  private spawnWave(opening=false){
    this.observeWave();const plan=this.director.plan(++this.wave,this.soldiers,this.save.power,this.elapsed,this.lane);
    if(opening){plan.count=Math.max(6,this.soldiers-5);plan.shooters=1;plan.hp=1.8;plan.gap=23;}
    this.plans.push(plan);if(this.plans.length>32)this.plans.shift();this.waveStats=metrics();
    const obstacle=this.obstacles.find(o=>!o.passed&&o.distance<this.playerDistance+plan.gap+6);
    if(obstacle?.left.kind==='wall')plan.lane=1;else if(obstacle?.right.kind==='wall')plan.lane=-1;
    const columns=plan.kind==='giant'?1:Math.min(plan.count,Math.max(3,Math.ceil(Math.sqrt(plan.count*.65))));
    const spacing=Math.min(.8,3.3/Math.max(1,columns-1));
    const rowSpacing=Math.min(.75,12/Math.ceil(plan.count/columns));
    const halfWidth=plan.kind==='giant'?1.5:(columns-1)*spacing/2;
    const center=plan.lane*LANE_X;
    this.formations.set(this.wave,{lane:plan.lane,wave:this.wave,x:center,distance:this.playerDistance+plan.gap,speed:plan.speed,halfWidth});
    for(let i=0;i<plan.count;i++){
      const shooter=i<plan.shooters,row=Math.floor(i/columns),inRow=Math.min(columns,plan.count-row*columns);
      const slotX=((i%columns)-(inRow-1)/2)*spacing,slotZ=row*rowSpacing;
      const scale=plan.kind==='giant'?plan.scale:Math.min(.8,spacing/.8*.8,rowSpacing/.75*.8);
      this.enemies.push({lane:plan.lane,id:this.id++,x:center+slotX,distance:this.playerDistance+plan.gap+slotZ,hp:plan.hp,maxHp:plan.hp,speed:plan.speed,charging:true,boss:plan.kind==='giant',dead:false,shooter,fireTimer:.60+(i%4)*.16,wave:this.wave,slotX,slotZ,scale,radius:plan.kind==='giant'?1.5:Math.max(.12,scale*.65),contactDamage:plan.contactDamage});
    }
    this.stats.spawned+=plan.count;this.waveStats.spawned=plan.count;
    this.events.push({type:'wave',x:0,distance:this.playerDistance,text:plan.kind==='giant'?'GIGANTE IN ARRIVO':plan.pace==='surge'?'ASSALTO ELITE':plan.pace==='relief'?'RIPRENDI FIATO':plan.pace==='close'?'RESISTI ALL’ASSALTO':'NEMICI IN ARRIVO'});
  }
  private observeWave(){
    if(this.wave<=this.recordedWave)return;
    this.director.observe(this.waveStats,this.plans.at(-1)?.kind==='giant');this.recordedWave=this.wave;
    this.waveResults.push({wave:this.wave,troops:this.soldiers,losses:this.waveStats.losses,pace:this.plans.at(-1)?.pace??'build'});if(this.waveResults.length>32)this.waveResults.shift();
  }
  start(){if(this.phase==='ready')this.phase='playing';}
  finish(){
    if(this.phase!=='playing'&&this.phase!=='paused')return;
    this.observeWave();this.phase='lost';this.newRecord=this.elapsed>this.save.bestTime;
    this.earned=this.runCoins+Math.floor(this.elapsed/5);this.save.coins+=this.earned;this.save.best=Math.max(this.save.best,this.kills);this.save.bestTime=Math.max(this.save.bestTime,this.elapsed);this.save.bestWave=Math.max(this.save.bestWave,this.wave);this.save.runs++;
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
    // The next group is independent of portal timing. Keep at most a brief breath
    // between formations; new groups begin in view, further down the road.
    if(!this.enemies.some(e=>!e.dead)){
      this.emptyFieldTime+=dt;
      if(this.pendingWave||this.emptyFieldTime>=.35){this.pendingWave=false;this.emptyFieldTime=0;this.spawnWave();}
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
    for(const gate of this.gates)if(!gate.passed&&playerDistance>=gate.distance){
      // Record the fight before the portal replenishes the squad.
      gate.passed=true;this.lastGateDistance=gate.distance;const choice=this.x<0?gate.left:gate.right,before=this.soldiers;
      const rejected=!!choice.weapon&&before<=choice.value;
      if(choice.weapon&&!rejected){
        // A voluntary purchase pays the full displayed cost, bypassing combat protection.
        this.loss(choice.value,this.x,true);this.weapon=choice.weapon;this.weaponUntil=this.elapsed+WEAPON_DURATION;
      }else if(!choice.weapon){this.soldiers=applyGate(before,choice.op,choice.value);this.troops.sync(this.soldiers);}
      this.events.push({type:'gate',x:this.x,distance:playerDistance,text:choice.op+choice.value,gain:this.soldiers-before,multiplier:choice.op==='×',weapon:choice.weapon,rejected,troops:this.soldiers});
      // The initial scouts are already charging; subsequent gates start fresh waves.
      if(gate.id>0){if(this.enemies.length)this.pendingWave=true;else this.spawnWave();}this.addGate();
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
      this.shotTimer=FIRE_INTERVAL;const weapon=this.activeWeapon?WEAPONS[this.activeWeapon!]:undefined;const count=shotCount(this.soldiers),damage=bulletDamage(this.save.power,this.soldiers)*this.soldiers/Math.max(1,count)*(weapon?.damage??1),center=this.troops.center(this.x);
      // A few bright tracer streaks carry the squad's full DPS; the latest design replaces one bullet per soldier.
      const muzzles:{x:number;y:number;distance:number}[]=[];
      const ready=this.troops.units.filter(u=>!u.joining),frontZ=Math.max(-100,...ready.map(u=>u.z));
      const front=ready.filter(u=>u.z>=frontZ-.2).sort((a,b)=>a.x-b.x);
      if(front.length)for(let i=0;i<count;i++){
        const unit=front[count>1?Math.round(i*(front.length-1)/(count-1)):0];
        this.bullets.push({id:this.id++,troopId:unit.id,lane:this.lane,x:center+unit.x-.2*unit.scale,y:.99*unit.scale,distance:playerDistance+unit.z+1.05*unit.scale,scale:unit.scale,damage,dead:false,weapon:this.activeWeapon,remainingHits:weapon?.targets??1,retention:weapon?.retention??1,hitIds:[]});
      }
      for(const b of this.bullets.slice(-count))if(front.length)muzzles.push({x:b.x,y:b.y??.8,distance:b.distance});
      if(front.length){if(fighting){this.stats.shots+=count;this.waveStats.shots+=count;}this.events.push({type:'shot',x:this.x,distance:playerDistance,muzzles});}
    }
    // Each wave holds its chosen lane and all row/column offsets.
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
      const before=bullet.distance;bullet.distance+=dt*42;
      if(bullet.distance-playerDistance>40){bullet.dead=true;continue;}
      const wall=this.obstacles.find(o=>{const side=bullet.lane===-1?o.left:o.right;return side.kind==='wall'&&before<=o.distance+.35&&bullet.distance>=o.distance-.35;});
      while(!bullet.dead){
        const enemy=grid.firstHit(bullet.x,before,bullet.distance,bullet.lane,bullet.hitIds);
        if(wall&&(!enemy||wall.distance-.35<enemy.distance-enemy.radius)){bullet.dead=true;this.events.push({type:'hit',x:bullet.x,distance:wall.distance});break;}
        if(!enemy)break;
        bullet.hitIds??=[];
        // Accuracy counts successful projectiles, not all penetrated targets.
        if(!bullet.hitIds.length){this.stats.hits++;this.waveStats.hits++;}
        bullet.hitIds.push(enemy.id);enemy.hp-=bullet.damage;
        bullet.remainingHits=(bullet.remainingHits??1)-1;bullet.dead=bullet.remainingHits<=0;
        bullet.damage*=bullet.retention??1;
        this.events.push({type:'hit',x:bullet.x,distance:enemy.distance});
        if(enemy.hp<=0){
          enemy.dead=true;this.kills++;this.stats.kills++;this.waveStats.kills++;
          const gap=Math.max(0,enemy.distance-playerDistance);this.stats.distance+=gap;this.waveStats.distance+=gap;
          const band=gap<10?'nearKills':gap<22?'midKills':'farKills';this.stats[band]++;this.waveStats[band]++;
          this.runCoins+=(enemy.boss?10:1)*Math.min(6,2+Math.floor(this.elapsed/90));this.events.push({type:'kill',x:enemy.x,distance:enemy.distance});
        }
      }
    }
    for(const enemy of this.enemies)if(!enemy.dead&&enemy.distance<playerDistance+(enemy.boss?1.5:.65)){
      enemy.dead=true;
      if(enemy.lane===this.lane&&Math.abs(enemy.x-this.troops.center(this.x))<this.troops.halfWidth+enemy.radius){this.stats.contacts++;this.waveStats.contacts++;this.loss(enemy.contactDamage,enemy.x);}
    }
    for(const bullet of this.enemyBullets){
      if(bullet.pressure)bullet.vx=((bullet.lane===this.lane?this.x:(bullet.lane??1)*LANE_X)-bullet.x)*12;
      const oldX=bullet.x,oldGap=bullet.distance-previousPosition;bullet.x+=bullet.vx*dt;if(bullet.lane)bullet.x=clamp(bullet.x,bullet.lane*LANE_X-1.8,bullet.lane*LANE_X+1.8);bullet.distance+=bullet.vz*dt;const gap=bullet.distance-playerDistance;
      if(oldGap>=0&&gap<=.65){const t=clamp((oldGap-.65)/Math.max(.001,oldGap-gap),0,1),hitX=oldX+(bullet.x-oldX)*t;bullet.dead=true;if((!bullet.lane||bullet.lane===this.lane)&&Math.abs(hitX-this.x)<1.15){if(bullet.pressure){if(bullet.finale||this.soldiers>42){this.stats.pressureHits++;this.waveStats.pressureHits++;this.loss(bullet.finale?bullet.damage:1,hitX);}}else{this.stats.enemyHits++;this.waveStats.enemyHits++;this.loss(bullet.damage,hitX);}}}
      if(gap< -3)bullet.dead=true;
    }
    this.bullets=this.bullets.filter(b=>!b.dead);this.enemyBullets=this.enemyBullets.filter(b=>!b.dead);this.enemies=this.enemies.filter(e=>!e.dead);
    const activeWaves=new Set(this.enemies.map(e=>e.wave));for(const wave of this.formations.keys())if(!activeWaves.has(wave))this.formations.delete(wave);
    if(this.soldiers<=0){this.soldiers=0;this.finish();}
  }
}
