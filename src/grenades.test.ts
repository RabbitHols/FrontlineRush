import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave,type Enemy} from './game';
function fixture(){
 const g=new Game(freshSave(),42);g.start();const template=g.enemies[0];g.formations.clear();g.gates=[];g.obstacles=[];g.enemyBullets=[];g.shotTimer=999;
 const enemy=(id:number,x:number,distance:number,hp=1,lane:1|-1=1):Enemy=>({...template,id,x,distance,hp,maxHp:hp,lane,speed:0,boss:false,dead:false,shooter:false,radius:.35});
 g.enemies=[enemy(100,2.35,15),enemy(101,2.8,16),enemy(102,-2.35,15,1,-1),enemy(103,2.35,17,100)];
 g.bullets=[{id:500,x:2.35,distance:1,damage:10,dead:false,lane:1,weapon:'grenade',origin:1,landing:15,flight:0,flightTime:.7}];
 return g;
}
test('grenades arc, explode once, damage groups and only launch defeated targets',()=>{
 const g=fixture();for(let i=0;i<35;i++)g.update(.01);assert.ok(g.bullets[0].y!>3);assert.equal(g.kills,0);
 for(let i=0;i<35;i++)g.update(.01);assert.equal(g.kills,2);assert.equal(g.runCoins,2);
 assert.equal(g.events.filter(e=>e.type==='explosion').length,1);
 assert.equal(g.events.filter(e=>e.type==='kill'&&e.victim).length,2);
 assert.equal(g.enemies.find(e=>e.id===102)?.hp,1);assert.ok(g.enemies.find(e=>e.id===103)!.hp<100);
 g.update(.01);assert.equal(g.kills,2);
});
test('wall impact detonates the grenade and shields enemies behind it',()=>{
 const g=fixture();g.obstacles=[{id:90,distance:10,passed:false,left:{kind:'open',cost:0},right:{kind:'wall',cost:0}}];for(let i=0;i<50;i++)g.update(.01);
 assert.equal(g.events.filter(e=>e.type==='explosion').length,1);assert.equal(g.kills,0);assert.equal(g.bullets.length,0);
});
test('pause freezes grenade flight and reset clears it',()=>{
 const g=fixture();g.phase='paused';g.update(1);assert.equal(g.bullets[0].flight,0);g.reset();assert.equal(g.bullets.length,0);
});

test('squad size controls staggered grenade launches with one audio event per volley',()=>{
 for(const [army,count] of [[5,1],[12,2],[40,4],[50,5]]){
  const g=new Game({...freshSave(),completedRuns:6,coins:100},42);g.start('grenade');g.soldiers=army;g.troops.reset(army);g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];
  Object.defineProperty(g,'spawnWave',{value:()=>{}});Object.defineProperty(g,'nextPowerup',{value:Infinity,writable:true});
  g.update(.01);const bullets=[...g.bullets];assert.equal(bullets.length,count);assert.equal(bullets.filter(b=>b.launched).length,1);
  assert.equal(g.events.filter(e=>e.type==='shot').length,1);g.shotTimer=999;
  const delay=bullets.at(-1)!.delay;g.phase='paused';g.update(.05);assert.equal(bullets.at(-1)!.delay,delay);g.phase='playing';
  const launchTimes=[g.elapsed],impactTimes:number[]=[];let explosionSounds=0;
  for(let i=0;i<160;i++){
   g.events=[];g.update(.01);
   for(const e of g.events){if(e.type==='muzzle')launchTimes.push(g.elapsed);if(e.type==='explosion'){impactTimes.push(g.elapsed);if(!e.silent)explosionSounds++;}}
   assert.equal(g.events.filter(e=>e.type==='shot').length,0);
  }
  assert.equal(launchTimes.length,count);assert.equal(impactTimes.length,count);assert.equal(explosionSounds,1);
  for(let i=1;i<count;i++){assert.ok(launchTimes[i]-launchTimes[i-1]>.10);assert.ok(impactTimes[i]-impactTimes[i-1]>.10);}
  g.reset();assert.equal(g.bullets.length,0);
 }
});
test('a blast damages the group once, removes bounded front casualties and preserves the horde',()=>{
 const losses=[];
 for(const army of [5,50]){
  const g=new Game(freshSave(),42);g.start();g.shotTimer=999;g.gates=[];g.powerups=[];g.soldiers=army;g.troops.reset(army);
  const group=g.formations.get(1)!;group.speed=0;
  g.enemies.forEach(e=>{e.shooter=false;});
  const front=g.enemies[0],before=g.enemies.length;
  // Even an overpowered grenade cannot erase this entire shared formation.
  g.bullets=[{id:900,x:front.x,distance:front.distance,origin:front.distance,landing:front.distance,flight:.69,flightTime:.7,damage:10000,blastLimit:4,dead:false,lane:front.lane,weapon:'grenade'}];
  g.update(.02);assert.equal(g.kills,4);assert.equal(g.enemies.length,before-4);losses.push(g.kills);
  const victims=g.events.filter(e=>e.type==='kill').map(e=>e.victim!);assert.equal(new Set(victims.map(v=>v.id)).size,4);
 }
 assert.deepEqual(losses,[4,4]);
});
test('queued muzzle flashes and projectiles are cancelled when their soldier dies',()=>{
 const g=new Game({...freshSave(),completedRuns:6,coins:100},42);g.start('grenade');g.soldiers=50;g.troops.reset(50);g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];
 g.update(.01);g.shotTimer=999;const waiting=g.bullets.find(b=>!b.launched)!;const id=waiting.id;
 g.troops.units.splice(g.troops.units.findIndex(u=>u.id===waiting.troopId),1);g.soldiers--;
 for(let i=0;i<20;i++)g.update(.01);
 assert.ok(!g.bullets.some(b=>b.id===id));
});

test('ordinary volleys stagger visible tracers and flashes without adding shot sounds',()=>{
 for(const mode of [undefined,'rapid','heavy'] as const){
  const g=new Game({...freshSave(),completedRuns:6,coins:100},42);g.start(mode);g.soldiers=50;g.troops.reset(50);g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];
  Object.defineProperty(g,'spawnWave',{value:()=>{}});Object.defineProperty(g,'nextPowerup',{value:Infinity,writable:true});
  g.update(.001);g.shotTimer=999;const launchTimes=[g.elapsed];let shotSounds=g.events.filter(e=>e.type==='shot').length;
  for(let i=0;i<180;i++){
   g.events=[];g.update(.001);shotSounds+=g.events.filter(e=>e.type==='shot').length;
   if(g.events.some(e=>e.type==='muzzle'))launchTimes.push(g.elapsed);
  }
  assert.equal(shotSounds,1);assert.equal(launchTimes.length,5);
  assert.ok(launchTimes.every((time,i)=>i===0||time>launchTimes[i-1]+.01));
  const visible=g.bullets.filter(b=>b.launched);assert.equal(visible.length,5);
  assert.equal(new Set(visible.map(b=>b.distance.toFixed(2))).size,5);
 }
});
