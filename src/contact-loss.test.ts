import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave} from './game';
function contact(army:number,enemies:number,boss=false){
 const g=new Game(freshSave(),42);g.start();g.soldiers=army;g.troops.reset(army);g.shotTimer=999;
 const template=g.enemies[0];g.formations.clear();g.gates=[];g.powerups=[];g.enemyBullets=[];
 g.enemies=Array.from({length:enemies},(_,i)=>({...template,id:900+i,x:g.x,lane:g.lane,distance:.2,shooter:false,boss,contactDamage:99}));
 Object.defineProperty(g,'spawnWave',{value:()=>{}});Object.defineProperty(g,'nextPowerup',{value:Infinity,writable:true});
 return g;
}
test('each enemy contact removes one distinct visible soldier, once per enemy',()=>{
 const g=contact(12,5);g.update(.01);
 assert.equal(g.soldiers,7);assert.equal(g.stats.contacts,5);assert.equal(g.stats.losses,5);
 const losses=g.events.filter(e=>e.type==='hurt');assert.equal(losses.length,5);
 assert.ok(losses.every(e=>e.loss===1&&e.casualties?.length===1));
 assert.equal(new Set(losses.flatMap(e=>e.casualties!.map(u=>u.id))).size,5);
 assert.equal(g.enemies.length,0);assert.equal(g.troops.units.length,7);
 g.events=[];g.update(.01);assert.equal(g.soldiers,7);assert.ok(!g.events.some(e=>e.type==='hurt'));
});
test('contact can kill the final soldier immediately without a hidden survival reserve',()=>{
 for(const army of [1,3,7]){
  const g=contact(army,army+2);assert.equal(g.director.pacing(0).reserve,0);g.update(.01);
  assert.equal(g.soldiers,0);assert.equal(g.phase,'lost');assert.equal(g.stats.contacts,army);
  assert.equal(g.events.filter(e=>e.type==='hurt').length,army);assert.equal(g.events.filter(e=>e.type==='end').length,1);
  const runs=g.save.runs;g.update(.01);assert.equal(g.save.runs,runs);
 }
});
test('giant contact also costs exactly one soldier and pause freezes collisions',()=>{
 const g=contact(4,1,true);g.phase='paused';g.update(.05);assert.equal(g.soldiers,4);
 g.phase='playing';g.update(.01);assert.equal(g.soldiers,3);assert.equal(g.stats.contacts,1);
 assert.equal(g.events.find(e=>e.type==='hurt')?.loss,1);
});
