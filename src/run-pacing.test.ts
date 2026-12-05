import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Director} from './director';
import {Game,freshSave,HEARTS} from './game';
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
test('Gaussian targets produce pressure peaks and recovery, never a lethal finale',()=>{
 for(const target of [180,330,600]){
  assert.ok(runPacing(target,target).pressure>runPacing(target-70,target).pressure);
  assert.ok(runPacing(target,target).pressure>runPacing(target+70,target).pressure);
  for(const time of [0,target-12,target,target+1,1200]){assert.equal(runPacing(time,target).finale,false);assert.equal(runPacing(time,target).reserve,0);}
 }
});
test('a skilled player can pass every old deadline without forced damage',()=>{
 for(const target of [180,330,600]){
  const g=new Game({...freshSave(),army:20},8);g.start();Object.defineProperty(g.director,'targetDuration',{value:target});
  g.elapsed=target-12;g.enemies=[];g.enemyBullets=[];g.formations.clear();g.gates=[];g.powerups=[];
  Object.defineProperty(g,'spawnWave',{value:()=>{}});Reflect.set(g,'nextSkyRaidAt',Infinity);Reflect.set(g,'nextPowerup',Infinity);
  for(let i=0;i<60*90;i++)g.update(1/60);
  assert.equal(g.phase,'playing');assert.equal(g.stats.losses,0);assert.ok(g.soldiers>=50);assert.equal(g.defense,HEARTS);assert.equal(g.stats.pressureShots,0);assert.ok(g.elapsed>target+70);
 }
});
test('pressure timing freezes during pause',()=>{
 const g=new Game(freshSave(),9);g.start();g.elapsed=g.director.targetDuration;g.phase='paused';
 const before=JSON.stringify({elapsed:g.elapsed,pressure:g.director.pacing(g.elapsed),army:g.soldiers});for(let i=0;i<200;i++)g.update(.05);
 assert.equal(JSON.stringify({elapsed:g.elapsed,pressure:g.director.pacing(g.elapsed),army:g.soldiers}),before);
});
