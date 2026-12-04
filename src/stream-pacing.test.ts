import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave} from './game';
import {Director} from './director';
test('opening and regular assaults are dense, weak and bounded',()=>{
 const g=new Game(freshSave(),42);assert.ok(g.enemies.length>=36&&g.enemies.length<=50);assert.ok(g.enemies.every(e=>e.hp>0&&e.hp<=.55));
 const d=new Director(42);for(let i=1;i<30;i++){
  const p=d.plan(i,50,0,60);if(p.kind==='giant')continue;
  assert.ok(p.count>=90&&p.count<=180);assert.ok(p.shooters<=8);assert.ok(p.hp<3);
 }
});
test('power-up windows suppress refills, then assaults resume',()=>{
 const g=new Game(freshSave(),42);g.start();g.shotTimer=999;g.enemies=[];g.formations.clear();g.obstacles=[];
 g.gates=[{id:2,distance:10,passed:false,lucky:false,left:{op:'+',value:5},right:{op:'+',value:5}}];
 const wave=g.wave;assert.equal(g.powerupBreather,true);
 for(let i=0;i<60;i++)g.update(.05);
 assert.equal(g.wave,wave);assert.equal(g.enemies.length,0);assert.ok(g.events.some(e=>e.type==='gate'));
 for(let i=0;i<40;i++)g.update(.05);
 assert.ok(g.wave>wave);assert.ok(g.enemies.length>0);
});
test('breathing windows do not erase live enemies and pause freezes them',()=>{
 const g=new Game(freshSave(),42);g.start();g.gates=[{id:2,distance:10,passed:false,lucky:false,left:{op:'+',value:5},right:{op:'+',value:5}}];
 const ids=g.enemies.map(e=>e.id);g.shotTimer=100;g.update(.01);assert.deepEqual(g.enemies.map(e=>e.id),ids);
 g.phase='paused';const t=g.elapsed;g.update(10);assert.equal(g.elapsed,t);assert.equal(g.powerupBreather,true);
});
