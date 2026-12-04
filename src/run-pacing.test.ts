import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Director} from './director';
import {Game,freshSave} from './game';
import {runPacing,RUN_MIN,RUN_MAX} from './run-pacing';

test('Gaussian mixture concentrates run targets near 5–6 minutes with rare bounded tails',()=>{
 let total=0,central=0,near=0,short=0,long=0;const n=50000;
 for(let seed=1;seed<=n;seed++){
  const t=new Director(Math.imul(seed,2654435761)).targetDuration;
  assert.ok(t>=RUN_MIN&&t<=RUN_MAX);total+=t;
  if(t>=300&&t<=360)central++;if(t>=270&&t<=390)near++;
  if(t<210)short++;if(t>570)long++;
 }
 assert.ok(Math.abs(total/n-330)<1,`mean ${total/n}`);
 assert.ok(central/n>.65&&central/n<.7);assert.ok(near/n>.93);
 assert.ok(short>0&&short/n<.005);assert.ok(long>0&&long/n<.005);
});
test('pacing increases smoothly and protects a minimum combat reserve until the target',()=>{
 for(const target of [180,330,600]){
  let previous=0;
  for(let second=0;second<=600;second++){
   const p=runPacing(second,target);assert.ok(p.pressure>=previous);previous=p.pressure;
   if(second<180)assert.ok(p.reserve>=4);
  }
  assert.ok(runPacing(target-12,target).finale);
  assert.equal(runPacing(Math.min(target,598),target).reserve,0);
 }
});
test('enemy gunfire retains the early reserve, while legacy wall collisions remain lethal',()=>{
 const g=new Game(freshSave(),8);g.start();g.gates=[];g.obstacles=[];g.enemies=[];g.formations.clear();
 g.elapsed=179;g.enemyBullets=[{id:999,x:g.x,distance:g.playerDistance+1,damage:100,dead:false,vx:0,vz:-18}];g.update(.05);
 assert.ok(g.soldiers>=4);assert.equal(g.phase,'playing');
 const lost=g.events.filter(e=>e.type==='hurt').flatMap(e=>e.casualties??[]);assert.equal(lost.length,12-g.soldiers);
 g.obstacles=[{id:9,distance:g.playerDistance+.6,passed:false,left:{kind:'wall',cost:0},right:{kind:'wall',cost:0}}];g.update(.01);assert.equal(g.phase,'lost');
});
test('the finale is telegraphed, travels as projectiles and removes exact visible units',()=>{
 const g=new Game({...freshSave(),army:20},8);g.start();g.gates=[];g.obstacles=[];g.enemies=[];g.formations.clear();g.elapsed=g.director.targetDuration-12;Object.defineProperty(g,'spawnWave',{value:()=>{}});g.powerups=[];Object.defineProperty(g,'nextPowerup',{value:Infinity,writable:true});
 g.update(.01);assert.ok(g.events.some(e=>e.type==='pressure'));assert.equal(g.soldiers,50);assert.equal(g.enemyBullets.length,0);
 const ids=new Set<number>();g.events=[];
 for(let i=0;i<60*15&&g.phase==='playing';i++){
  g.update(1/60);for(const e of g.events)if(e.type==='hurt')for(const u of e.casualties??[]){assert.ok(!ids.has(u.id));ids.add(u.id);}g.events=[];
 }
 assert.equal(g.phase,'lost');assert.equal(ids.size,50);assert.ok(g.elapsed>=180&&g.elapsed<=600);assert.ok(Math.abs(g.elapsed-g.director.targetDuration)<1);
 assert.equal(g.stats.enemyShots,0);assert.ok(g.stats.pressureShots>0);
});
test('finale deadlines are in active game time and freeze during pause',()=>{
 const g=new Game(freshSave(),9);g.start();g.elapsed=g.director.targetDuration-12;g.update(.01);g.phase='paused';
 const before=JSON.stringify({elapsed:g.elapsed,bullets:g.enemyBullets,army:g.soldiers});for(let i=0;i<200;i++)g.update(.05);
 assert.equal(JSON.stringify({elapsed:g.elapsed,bullets:g.enemyBullets,army:g.soldiers}),before);
});

test('extreme target times and rapid lane changes stay within the combat duration bounds',()=>{
 for(const target of [180,600])for(const dt of [1/60,.05]){
  const g=new Game({...freshSave(),army:99,power:99},1);g.start();Object.defineProperty(g.director,'targetDuration',{value:target});
  g.elapsed=target-12;g.enemies=[];g.formations.clear();g.obstacles=[];g.events=[];Object.defineProperty(g,'spawnWave',{value:()=>{}});g.powerups=[];Object.defineProperty(g,'nextPowerup',{value:Infinity,writable:true});
  for(let i=0;i<20/dt&&g.phase==='playing';i++){
   g.selectLane(Math.sin(i*.27)>0?1:-1);g.targetOffset=Math.sin(i*.19)>0?3.8:-2.2;g.update(dt);g.events=[];
  }
  assert.equal(g.phase,'lost');assert.ok(g.elapsed>=180&&g.elapsed<=600,`${target}: ${g.elapsed}`);
 }
});
