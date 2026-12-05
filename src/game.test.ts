import {AmmoSupply} from './ammo';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,applyGate,freshSave,parseSave} from './game';
import {Director,initialPerformance} from './director';
import {run} from '../scripts/balance';
import {slot} from './troops';
import {ARMY_CAP,START_CAP,VISIBLE_SQUAD,LANE_X,startingArmy,shotCount,bulletDamage} from './progression';
import {EnemyGrid} from './enemy-grid';

test('legacy campaign saves migrate to endless without losing purchases',()=>{
 for(const version of [1,2]){const s=parseSave(JSON.stringify({version,coins:789,army:3,power:4,best:99,level:10,completed:[1,2],sound:false}));assert.equal(s.version,3);assert.equal(s.coins,789);assert.equal(s.army,3);assert.equal(s.power,4);assert.equal(s.best,99);assert.equal(s.bestTime,0);assert.equal(s.sound,false);}
 assert.deepEqual(parseSave(JSON.stringify(freshSave())),freshSave());assert.throws(()=>parseSave(JSON.stringify({...freshSave(),coins:-1})));assert.throws(()=>parseSave(JSON.stringify({...freshSave(),performance:{}})));
});
test('squads grow into the hundreds while at most VISIBLE_SQUAD soldiers are drawn',()=>{
 assert.equal(ARMY_CAP,999);assert.equal(startingArmy(999),START_CAP);assert.equal(applyGate(12,'×',2),24);assert.equal(applyGate(40,'×',3),120);
 for(let army=1;army<=ARMY_CAP;army+=37)for(const op of ['+','×'])assert.ok(applyGate(army,op,100)<=ARMY_CAP);
 const g=new Game({...freshSave(),army:99},1);g.start();assert.equal(g.soldiers,START_CAP);
 g.soldiers=300;g.update(.01);assert.equal(g.troops.units.length,VISIBLE_SQUAD);
 // A loss is shown as a falling soldier, and a replacement runs in while the count stays above the limit.
 Reflect.get(g,'loss').call(g,1,g.x,true);assert.equal(g.soldiers,299);assert.equal(g.troops.units.length,VISIBLE_SQUAD);
 g.soldiers=20;g.update(.01);assert.equal(g.troops.units.length,20);
});
test('stronger squads produce larger waves, and each damage event identifies the visual loss',()=>{
 const small=new Director(7).plan(3,12,1,80),large=new Director(7).plan(3,50,1,80);
 assert.ok(large.count>40&&large.count>small.count);assert.ok(large.shooters>small.shooters);
 const g=new Game(freshSave(),1);g.start();g.soldiers=50;g.troops.reset(50);g.gates=[];g.obstacles=[];g.enemies=[];
 g.enemyBullets=Array.from({length:7},(_,id)=>({id:900+id,x:g.x,distance:1,damage:1,dead:false,vx:0,vz:-18}));
 g.update(.05);assert.equal(g.soldiers,43);
 const hurts=g.events.filter(e=>e.type==='hurt');assert.equal(hurts.length,7);assert.equal(hurts.reduce((sum,e)=>sum+(e.loss??0),0),7);
 assert.deepEqual(hurts.map(e=>e.troops),[49,48,47,46,45,44,43]);
});
test('endless has no finish line and bounds live entity and history counts',()=>{
 const g=new Game({...freshSave(),army:20,power:20},7);g.start();
 for(let i=0;i<60*360;i++){
  // Dedicated soak harness neutralizes damage; duration isn't a gameplay guarantee.
  g.soldiers=50;g.obstacles=[];g.enemies=[];g.enemyBullets=[];g.update(1/60);g.events=[];
  assert.ok(g.gates.length<=3);assert.ok(g.plans.length<=32);assert.ok(g.waveResults.length<=32);assert.ok(g.spawnForecasts.length<=32);
 }
 assert.equal(g.phase,'playing');assert.ok(g.distance>1800);assert.ok(g.wave>45);assert.ok(g.gates.some(gate=>!gate.passed));
});
test('all spawned enemies immediately run, regardless of distance',()=>{
 const g=new Game(freshSave(),1);g.start();const e=g.enemies[0];e.distance=100;const old=e.distance;g.update(.05);assert.ok(e.distance<old);assert.equal(e.charging,true);
});
test('shooter projectiles have travel time and can hit or be dodged',()=>{
 function setup(){const g=new Game(freshSave(),1);g.start();g.gates=[];g.obstacles=[];g.enemies=[];g.enemyBullets=[{id:999,x:g.x,distance:4,damage:1,dead:false,vx:0,vz:-18}];return g;}
 const hit=setup();hit.update(.05);assert.equal(hit.soldiers,12);for(let i=0;i<5;i++)hit.update(.05);assert.equal(hit.soldiers,11);assert.equal(hit.stats.enemyHits,1);
 const dodge=setup();dodge.x=-LANE_X;dodge.selectLane(-1);for(let i=0;i<6;i++)dodge.update(.05);assert.equal(dodge.soldiers,12);assert.equal(dodge.enemyBullets.length,0);
});
test('pause freezes enemies, hostile bullets, skill metrics and maneuver',()=>{
 const g=new Game(freshSave(),1);g.start();g.update(.05);g.phase='paused';g.targetOffset=3.8;
 const before=JSON.stringify({distance:g.distance,offset:g.offset,enemies:g.enemies,stats:g.stats,elapsed:g.elapsed});g.update(.05);
 assert.equal(JSON.stringify({distance:g.distance,offset:g.offset,enemies:g.enemies,stats:g.stats,elapsed:g.elapsed}),before);
});
test('vertical retreat remains bounded and cannot stop forward travel',()=>{
 const g=new Game(freshSave(),1);g.start();g.enemies=[];g.gates=[];g.obstacles=[];Object.defineProperty(g,'spawnWave',{value:()=>{}});g.powerups=[];Object.defineProperty(g,'nextPowerup',{value:Infinity,writable:true});
 for(const target of [100,-100,100,-100]){g.targetOffset=target;for(let i=0;i<180;i++){const before=g.playerDistance;g.update(1/60);g.events=[];assert.ok(g.offset>=-2.2&&g.offset<=3.8);assert.ok(g.playerDistance>before);}assert.equal(g.offset,target>0?3.8:-2.2);}
 g.reset();assert.equal(g.offset,0);
});
test('gate crossing and contact follow the squad instead of the camera',()=>{
 const g=new Game(freshSave(),1);g.start();g.enemies=[];g.distance=5;g.offset=3;g.targetOffset=3;g.update(.01);assert.ok(g.distance<8);assert.equal(g.gates[0].passed,true);
 const rear=new Game(freshSave(),1);rear.start();rear.enemies=[];rear.distance=8;rear.offset=-2.2;rear.targetOffset=-2.2;rear.update(.01);assert.equal(rear.gates[0].passed,false);
});
test('the same run cannot deposit rewards or update the profile twice',()=>{
 const s=freshSave(),g=new Game(s,1);g.start();g.elapsed=62;g.runCoins=100;g.kills=20;g.finish();const snapshot=JSON.stringify(s);g.finish();assert.equal(JSON.stringify(s),snapshot);assert.equal(s.coins,26);assert.equal(s.bestTime,62);assert.equal(s.runs,1);assert.equal(g.phase,'lost');
});
test('bounded luck guarantees a recovery reward within six gates',()=>{
 for(let seed=1;seed<30;seed++){const d=new Director(seed);let dry=0;for(let i=0;i<100;i++){dry=d.gate(30).lucky?0:dry+1;assert.ok(dry<=5);}}
});
test('assaults and close fights are followed by recovery, with 4–7 targets only sometimes',()=>{
 const d=new Director(42);let last='build',close=0,normal=0;
 for(let i=1;i<40;i++){const p=d.plan(i,50,2,i*6);if(last==='surge'||last==='close')assert.equal(p.pace,'relief');if(p.pace==='close'){close++;assert.ok(p.targetSurvivors>=4&&p.targetSurvivors<=7);}else normal++;assert.ok(p.kind==='giant'?p.count===1:p.count>=6);last=p.kind==='giant'?'surge':p.pace;}
 assert.ok(close>0&&normal>close);
});
test('measured distance, accuracy and dodge rates adapt future plans gradually',()=>{
 const good=new Director(6),bad=new Director(6);const base=initialPerformance();
 good.observe({shots:30,hits:25,kills:20,seconds:4,distance:440,spawned:24,contacts:2,enemyShots:10,enemyHits:0});
 bad.observe({shots:30,hits:3,kills:2,seconds:4,distance:8,spawned:24,contacts:20,enemyShots:10,enemyHits:9});
 assert.ok(good.performance.skill>base.skill);assert.ok(bad.performance.skill<base.skill);assert.ok(Math.abs(good.performance.skill-base.skill)<.23);
 assert.ok(good.performance.killDistance>bad.performance.killDistance);assert.notDeepEqual(good.plan(3,40,2,60),bad.plan(3,40,2,60));
});
test('combat counters record seeded runs without requiring a successful dodge to take damage',()=>{
 for(const seed of [997,1994,2991]){const g=new Game(freshSave(),seed);const r=run(g,'active',100);assert.ok(r.kills>0);assert.ok(r.waves>=3);assert.equal(g.stats.nearKills+g.stats.midKills+g.stats.farKills,g.kills);}
});
test('nearby surviving shooters fire and their projectiles cause real losses',()=>{
 const g=new Game(freshSave(),997);g.start();g.gates=[];g.powerups=[];g.bullets=[];g.shotTimer=999;
 const group=g.formations.get(1)!;group.lane=g.lane;group.distance=16;group.speed=0;
 g.enemies.forEach(e=>{e.lane=g.lane;e.shooter=true;e.fireTimer=0;});
 for(let i=0;i<120&&g.phase==='playing';i++)g.update(1/60);
 assert.ok(g.stats.enemyShots>0);assert.ok(g.stats.enemyHits>0);assert.ok(g.stats.losses>0);
});

test('stylized volleys use few muzzle-linked tracers while retaining full squad damage',()=>{
 for(const count of [1,12,37,50]){
  const g=new Game(freshSave(),11);g.start();g.gates=[];g.obstacles=[];g.enemies=[];g.formations.clear();g.soldiers=count;g.troops.reset(count);g.update(.01);
  assert.equal(g.bullets.length,shotCount(count));assert.ok(g.bullets.length<=5);
  assert.ok(Math.abs(g.bullets.reduce((sum,b)=>sum+b.damage,0)-bulletDamage(0,count)*count)<1e-8);
  for(const b of g.bullets){const u=g.troops.units.find(u=>u.id===b.troopId)!;assert.ok(u);assert.equal(b.lane,g.lane);assert.ok(Math.abs(b.x-(g.troops.center(g.x)+u.x-.2*u.scale))<1e-8);}
  assert.equal(g.events.filter(e=>e.type==='shot').length,1);assert.equal(g.events.filter(e=>e.type==='muzzle').length,1);assert.equal(g.bullets.filter(b=>b.launched).length,1);
 }
});
test('reinforcements run from behind at full size, join their slots, and freeze in pause',()=>{
 const g=new Game(freshSave(),11);g.start();g.enemies=[];g.formations.clear();Object.defineProperty(g,'spawnWave',{value:()=>{}});g.powerups=[];Object.defineProperty(g,'nextPowerup',{value:Infinity,writable:true});const previous=new Set(g.troops.units.map(u=>u.id));
 const gate=g.gates[0];g.x=g.targetX=gate.left.op==='×'?-2:2;g.distance=8;g.update(.01);g.gates=[];g.obstacles=[];
 const recruits=g.troops.units.filter(u=>!previous.has(u.id));assert.ok(recruits.length>0);assert.ok(recruits.every(u=>u.joining&&u.z< -g.troops.depth&&u.scale>.3));
 assert.ok(recruits.every(u=>Math.abs(u.x)<.5),'reinforcements enter through a narrow stream');
 const z=recruits[0].z;for(let i=0;i<30;i++){g.update(1/60);g.events=[];}assert.ok(recruits[0].z>z+2);assert.ok(recruits.some(u=>u.joining));
 g.phase='paused';const frozen=JSON.stringify(g.troops.units);g.update(.05);assert.equal(JSON.stringify(g.troops.units),frozen);g.phase='playing';
 for(let i=0;i<150;i++){g.update(1/60);g.events=[];}
 assert.ok(g.troops.units.every(u=>!u.joining));for(let i=0;i<g.troops.units.length;i++){const u=g.troops.units[i],target=slot(i,g.soldiers);assert.ok(Math.abs(u.x-target.x)<.01&&Math.abs(u.z-target.z)<.01);}
});
test('enemy crowds keep their shape and speed with bounded ripples',()=>{
 const g=new Game({...freshSave(),army:20},5);g.start();g.gates=[];g.obstacles=[];g.shotTimer=999;const group=g.formations.get(1)!;group.distance=100;
 const before=g.enemies.map(e=>({id:e.id,x:e.x,z:e.distance}));
 for(let i=0;i<120;i++){g.targetX=i<60?3.5:-3.5;g.update(1/60);g.events=[];}
 assert.equal(new Set(g.enemies.map(e=>e.speed)).size,1);
 for(let i=1;i<g.enemies.length;i++){assert.ok(Math.abs((g.enemies[i].x-g.enemies[0].x)-(before[i].x-before[0].x))<=.35);assert.ok(Math.abs((g.enemies[i].distance-g.enemies[0].distance)-(before[i].z-before[0].z))<.25);}
 assert.ok(group.distance<100);
});
test('giants are occasional single slow enemies with health proportional to squad firepower',()=>{
 const small=new Director(7),large=new Director(7);let giants=0,lastGiant=0,previousGiant=false;
 for(let wave=1;wave<=35;wave++){
  const a=small.plan(wave,12,1,wave*7),b=large.plan(wave,50,1,wave*7);
  if(previousGiant)assert.equal(a.pace,'relief');previousGiant=a.kind==='giant';
  if(a.kind==='giant'){giants++;assert.ok(wave>=4&&wave-lastGiant>=4);lastGiant=wave;assert.equal(a.count,1);assert.equal(a.shooters,0);assert.ok(a.speed<3);assert.ok(a.scale>2);assert.ok(b.hp>a.hp*3);assert.equal(a.contactDamage,1);}
 }
 assert.ok(giants>=4&&giants<=8);
});
test('a live formation finishes before the next wave or giant enters',()=>{
 const g=new Game(freshSave(),9);g.start();g.gates[0].id=1;g.formations.get(1)!.distance=100;g.distance=8;g.update(.01);
 assert.equal(g.wave,1);assert.ok(g.enemies.every(e=>e.wave===1));g.enemies=[];for(let i=0;i<8;i++)g.update(.05);assert.equal(g.wave,2);assert.ok(g.enemies.every(e=>e.wave===2));
});
test('projectiles hit the nearest enemy, including the wider giant hitbox',()=>{
 const g=new Game(freshSave(),9),sample=g.enemies[0];
 const far={...sample,id:200,x:0,distance:11,radius:.4},near={...sample,id:201,x:0,distance:10,radius:.4};
 assert.equal(new EnemyGrid([far,near]).firstHit(0,8,12)?.id,201);
 const giant={...sample,id:202,x:0,distance:12,boss:true,radius:1.5};const grid=new EnemyGrid([giant]);assert.equal(grid.firstHit(1.4,9,13)?.id,202);assert.equal(grid.firstHit(1.6,9,13),undefined);
});

test('a full squad is never damaged by an invisible cap-enforcement barrage',()=>{
 const g=new Game({...freshSave(),army:99},33);g.start();g.elapsed=22;g.gates=[];g.enemies=[];g.formations.clear();g.powerups=[];
 Object.defineProperty(g,'spawnWave',{value:()=>{}});Reflect.set(g,'nextPowerup',Infinity);Reflect.set(g,'nextSkyRaidAt',Infinity);
 for(let i=0;i<600;i++)g.update(.05);
 assert.equal(g.soldiers,START_CAP);assert.equal(g.stats.pressureShots,0);assert.equal(g.enemyBullets.length,0);
});

test('movement snaps to two lanes and no enemy leaves its formation lane',()=>{
 const g=new Game(freshSave(),7);g.start();g.gates=[];g.obstacles=[];g.shotTimer=999;g.formations.get(1)!.distance=100;
 for(const lane of [-1,1,-1] as const){g.selectLane(lane);for(let i=0;i<60;i++){g.update(1/60);g.events=[];}assert.ok(Math.abs(g.x-lane*LANE_X)<.001);assert.equal(g.lane,lane);for(const e of g.enemies)assert.equal(Math.sign(e.x),e.lane);}
});
test('new runs replace obstacles with shootable power-ups',()=>{
 const g=new Game(freshSave(),5);assert.equal(g.obstacles.length,0);assert.equal(g.powerups[0].hp,50);assert.equal(g.powerups[0].maxHp,50);
});

test('mandatory bars remove the advertised soldiers individually; a wall ends the run',()=>{
 function setup(lane:-1|1){const g=new Game(freshSave(),1);g.start();g.gates=[];g.enemies=[];g.formations.clear();g.x=g.targetX=lane*LANE_X;g.distance=.4;g.obstacles=[{id:90,distance:1,passed:false,left:{kind:'wall',cost:0},right:{kind:'bars',cost:3}}];return g;}
 const bars=setup(1);bars.update(.01);assert.equal(bars.soldiers,9);assert.equal(bars.obstacles[0].brokenLane,1);assert.equal(bars.events.find(e=>e.type==='hurt')?.casualties?.length,3);assert.equal(bars.phase,'playing');
 const wall=setup(-1);wall.update(.01);assert.equal(wall.soldiers,0);assert.equal(wall.phase,'lost');assert.match(wall.endReason,/muro/);assert.equal(wall.events.find(e=>e.type==='hurt')?.casualties?.length,12);
});
test('walls stop tracers before enemies, and cross-lane shots never hit',()=>{
 const g=new Game(freshSave(),1);g.start();g.gates=[];g.formations.clear();g.shotTimer=999;
 const enemy={...g.enemies[0],lane:1 as const,x:LANE_X,distance:9,shooter:false};g.enemies=[enemy];
 g.obstacles=[{id:90,distance:7,passed:false,left:{kind:'open',cost:0},right:{kind:'wall',cost:0}}];g.bullets=[{id:999,x:LANE_X,lane:1,distance:6.9,damage:100,dead:false}];g.update(.05);assert.equal(enemy.hp,enemy.maxHp);assert.equal(g.bullets.length,0);
 const grid=new EnemyGrid([enemy]);assert.equal(grid.firstHit(LANE_X,7,10,-1),undefined);
});

test('archived reference samples retain their extraction provenance',()=>{
 const report=JSON.parse(readFileSync(new URL('../public/audio/manifest.json',import.meta.url),'utf8'));
 const active=report.sounds.filter((s:{file:string})=>s.file.startsWith('user-'));
 assert.equal(active.length,6);
 for(const sample of active){assert.ok(sample.originalStart>=5&&sample.originalEnd<=10);assert.ok(sample.seconds>0&&sample.seconds<2);assert.ok(readFileSync(new URL('../public/audio/'+sample.file,import.meta.url)).length>1000);}
 assert.equal(active.find((s:{file:string})=>s.file==='user-powerup.wav').seconds,.115);
});


test('supplied assaults refill outside recovery windows with bounded gaps under extreme firepower',()=>{
 for(const seed of [1,37,500]){
  const g=new Game({...freshSave(),army:20,power:20},seed);g.start();g.gates=[];g.obstacles=[];
  // Exercise continuous-fire pacing with real pickups; scarce runs are covered in ammo.test.ts.
  g.ammoSupply=new AmmoSupply(1);
  let empty=0,longest=0;
  for(let i=0;i<60*90;i++){
   const ammo=g.ammoPickups.find(p=>!p.taken&&p.distance-g.playerDistance>0&&p.distance-g.playerDistance<14);
   g.selectLane(ammo&&g.ammo<=90?ammo.lane:g.enemies[0]?.lane??1);g.update(1/60);g.events=[];
   const visible=g.enemies.filter(e=>!e.dead&&e.distance-g.distance<90&&e.distance-g.distance>-4);
   empty=visible.length||g.skyRaiders.length||g.powerupBreather?0:empty+1/60;longest=Math.max(longest,empty);
   assert.ok(g.formations.size<=1);assert.ok(g.enemies.length<=181);
  }
  assert.ok(longest<=1.5,`empty ${longest}`);assert.ok(g.wave>10);assert.ok(g.plans.some(p=>p.kind==='formation'&&p.gap>=34));
 }
});
test('offscreen remnants do not accumulate; group refill freezes during pause',()=>{
 const g=new Game(freshSave(),19);g.start();g.gates=[];g.obstacles=[];g.enemies=[];g.formations.clear();
 g.update(.05);g.phase='paused';for(let i=0;i<100;i++)g.update(.05);assert.equal(g.wave,1);
 g.phase='playing';for(let i=0;i<7;i++)g.update(.05);assert.equal(g.wave,2);
 const live=g.enemies.filter(e=>!e.dead);assert.ok(live.length>=6);assert.ok(live.every(e=>e.distance-g.distance<90));
 const group=g.formations.get(2)!;for(const e of live){assert.equal(e.lane,group.lane);assert.ok(Math.abs(e.x-group.x-e.slotX)<=.101);}
});
