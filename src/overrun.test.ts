import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave,HEARTS} from './game';
function ambush(army:number,count=1,boss=false){
 const g=new Game(freshSave(),42);g.start(undefined,{rounds:true});g.update(.01);const template=g.enemies[0];g.soldiers=army;g.troops.reset(army);g.shotTimer=999;g.formations.clear();g.gates=[];g.powerups=[];
 g.defense=1;g.enemies=Array.from({length:count},(_,i)=>({...template,id:900+i,x:-g.x,lane:-g.lane as -1|1,distance:g.playerDistance-1.1+i*.7,shooter:false,boss,entry:undefined}));g.events=[];g.update(.01);return g;
}
test('one escaped enemy runs behind the squad and eliminates each soldier with an arriving shot',()=>{
 for(const army of [1,12,50]){
  const g=ambush(army),time=g.elapsed,distance=g.distance,original=g.enemies[0].distance;
  assert.equal(g.phase,'overrun');assert.equal(g.soldiers,army);assert.equal(g.save.runs,0);assert.equal(g.bullets.length,0);
  let shots=0,losses=0;const victims=new Set<number>();let sawReverseShot=false;
  for(let i=0;i<200&&g.phase==='overrun';i++){
   g.events=[];const before=g.soldiers;g.update(.05);
   for(const e of g.events){if(e.type==='enemy-shot')shots++;if(e.type==='hurt'){losses++;assert.equal(e.loss,1);victims.add(e.casualties![0].id);}}
   if(g.enemyBullets.length){sawReverseShot=true;assert.ok(g.enemyBullets.every(b=>b.vz>0));assert.ok(g.enemies[0].distance<original);}
   assert.ok(g.soldiers<=before);assert.equal(g.elapsed,time);assert.equal(g.distance,distance);
  }
  assert.ok(sawReverseShot);assert.equal(g.phase,'lost');assert.equal(g.soldiers,0);assert.equal(shots,army);assert.equal(losses,army);assert.equal(victims.size,army);assert.equal(g.save.runs,1);
  g.update(.05);g.finish();assert.equal(g.save.runs,1);
 }
});
test('a passing group turns around; pause freezes bullets and reset clears the sequence',()=>{
 const g=ambush(12,6);for(let i=0;i<100&&!g.enemyBullets.length;i++)g.update(.05);
 assert.equal(g.phase,'overrun');assert.ok(g.enemies.filter(e=>(e.facing??0)>1.5).length>1);
 const state=JSON.stringify({sequence:g.overrun,bullets:g.enemyBullets,soldiers:g.soldiers,positions:g.enemies.map(e=>e.distance)});
 g.phase='paused';for(let i=0;i<30;i++)g.update(.05);
 assert.equal(JSON.stringify({sequence:g.overrun,bullets:g.enemyBullets,soldiers:g.soldiers,positions:g.enemies.map(e=>e.distance)}),state);
 g.phase='overrun';for(let i=0;i<200&&g.phase==='overrun';i++)g.update(.05);assert.equal(g.phase,'lost');
 g.reset();assert.equal(g.overrun,undefined);assert.equal(g.enemyBullets.length,0);assert.equal(g.defense,HEARTS);
});
test('a giant can trigger the sequence and guards cannot reverse an already lost breach',()=>{
 const g=ambush(12,1,true);g.guard=100;
 for(let i=0;i<200&&g.phase==='overrun';i++)g.update(.05);
 assert.equal(g.phase,'lost');assert.equal(g.soldiers,0);assert.equal(g.guard,100);
});
