import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave} from './game';
import {skyRaidLoss} from './sky-raid';
function ready(army=40){
 const g=new Game(freshSave(),997);g.start();g.soldiers=army;g.troops.reset(army);g.elapsed=60;g.enemies=[];g.enemyBullets=[];g.formations.clear();g.gates=[];g.powerups=[];g.events=[];
 Reflect.set(g,'nextSkyRaidAt',0);Reflect.set(g,'nextPowerup',Infinity);Object.defineProperty(g,'spawnWave',{value:()=>{}});return g;
}
test('all supported armies get an integer 30–50% quota with at least half surviving',()=>{
 for(let army=20;army<=50;army++)for(let i=0;i<=100;i++){
  const loss=skyRaidLoss(army,i/100);assert.ok(loss/army>=.3&&loss/army<=.5);assert.ok(army-loss>=10);
 }
 assert.equal(skyRaidLoss(19,.9),0);
});
test('sky infantry falls, lands, pursues lane changes and causes the exact nonlethal quota',()=>{
 for(const army of [20,35,50]){
  const g=ready(army);assert.equal(Reflect.get(g,'trySkyRaid').call(g),true);const count=g.skyRaiders.length;
  assert.ok(g.skyRaiders.every(e=>e.y===12&&!e.landed));assert.equal(g.soldiers,army);
  const target=g.director.targetDuration,casualties=new Set<number>();let landed=0;
  for(let i=0;i<240;i++){
   if(i%20===0)g.selectLane(i%40===0?-1:1);g.targetOffset=i<60?3.8:-2.2;
   g.update(1/60);
   for(const event of g.events){if(event.type==='drop-land')landed++;if(event.type==='hurt')for(const c of event.casualties??[])casualties.add(c.id);}
   g.events=[];assert.equal(g.enemyBullets.length,0);assert.ok(g.soldiers>0);
  }
  assert.equal(g.skyRaiders.length,0);assert.equal(landed,count);assert.equal(casualties.size,count);assert.equal(g.soldiers,army-count);
  assert.equal(g.skyRaids[0].actualLoss,count);assert.equal(g.skyRaids[0].endArmy,army-count);assert.equal(g.stats.contacts,count);
  assert.equal(g.director.targetDuration,target);assert.equal(g.phase,'playing');assert.equal(g.runCoins,0);
 }
});
test('raids wait for safe gaps and never overlap danger, purchases or the finale',()=>{
 const small=ready(19);assert.equal(Reflect.get(small,'trySkyRaid').call(small),false);
 const late=ready();late.elapsed=late.director.targetDuration-44;assert.equal(Reflect.get(late,'trySkyRaid').call(late),false);
 const g=ready(),tryDrop=()=>Reflect.get(g,'trySkyRaid').call(g);
 g.enemyBullets=[{id:900,x:g.x,distance:10,damage:100,vx:0,vz:-18,dead:false}];assert.equal(tryDrop(),false);g.enemyBullets=[];
 const fixture=new Game(freshSave(),1);g.enemies=fixture.enemies;assert.equal(tryDrop(),false);g.enemies=[];
 g.gates=[{id:1,distance:10,passed:false,lucky:false,left:{op:'−',value:7,weapon:'heavy'},right:{op:'+',value:5}}];assert.equal(tryDrop(),false);g.gates=[];
 g.powerups=[{id:1,distance:10,lane:1,hp:0,maxHp:50,reward:'troops',collected:false}];assert.equal(tryDrop(),false);g.powerups=[];
 assert.equal(tryDrop(),true);assert.equal(tryDrop(),false);
});
test('pause freezes descent, reset clears raids and no consecutive raid bypasses recovery',()=>{
 const g=ready();Reflect.get(g,'trySkyRaid').call(g);g.update(.05);g.phase='paused';const snapshot=JSON.stringify(g.skyRaiders),elapsed=g.elapsed;
 g.update(.05);assert.equal(JSON.stringify(g.skyRaiders),snapshot);assert.equal(g.elapsed,elapsed);
 g.phase='playing';for(let i=0;i<70;i++)g.update(.05);assert.equal(g.skyRaiders.length,0);assert.equal(Reflect.get(g,'trySkyRaid').call(g),false);
 g.reset();assert.equal(g.skyRaids.length,0);assert.equal(g.skyRaiders.length,0);
});
