import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave,HEARTS} from './game';
import {skyRaidLoss} from './sky-raid';
function ready(){
 const g=new Game(freshSave(),997);g.start();g.soldiers=40;g.troops.reset(40);g.elapsed=80;g.enemies=[];g.enemyBullets=[];g.formations.clear();g.gates=[];g.powerups=[];g.events=[];g.shotTimer=999;
 Reflect.set(g,'nextSkyRaidAt',0);Reflect.set(g,'nextPowerup',Infinity);Object.defineProperty(g,'spawnWave',{value:()=>{}});return g;
}
test('sky raids retain bounded threat size, but do not guarantee damage',()=>{
 for(let army=20;army<=50;army++)for(let i=0;i<=100;i++){const size=skyRaidLoss(army,i/100);assert.ok(size/army>=.3&&size/army<=.5);}
 assert.equal(skyRaidLoss(19,.9),0);
});
test('warning fixes the landing lane; a timely switch avoids damage and defense loss',()=>{
 const g=ready();assert.equal(Reflect.get(g,'trySkyRaid').call(g),true);const lane=g.lane,positions=g.skyRaiders.map(e=>e.x);
 for(let i=0;i<20;i++)g.update(.05);assert.equal(g.soldiers,40);assert.ok(g.skyRaiders.every(e=>!e.landed&&e.y===12));
 g.selectLane(lane===1?-1:1);
 for(let i=0;i<100;i++){g.update(.05);g.events=[];}
 assert.equal(g.skyRaiders.length,0);assert.equal(g.skyRaids[0].actualLoss,0);assert.equal(g.soldiers,40);assert.equal(g.defense,HEARTS);
 assert.ok(positions.every(x=>Math.sign(x)===lane));
});
test('remaining in the marked lane causes individual contact losses, while landing infantry can be shot',()=>{
 const g=ready();Reflect.get(g,'trySkyRaid').call(g);const count=g.skyRaiders.length;
 const ids=new Set<number>();for(let i=0;i<120;i++){g.update(.05);for(const event of g.events)if(event.type==='hurt')for(const c of event.casualties??[])ids.add(c.id);g.events=[];}
 assert.equal(g.soldiers,40-count);assert.equal(ids.size,count);assert.equal(g.skyRaids[0].actualLoss,count);assert.equal(g.defense,HEARTS);
 const shot=ready();Reflect.get(shot,'trySkyRaid').call(shot);const enemy=shot.skyRaiders[0];enemy.landed=true;enemy.age=2.5;enemy.y=0;enemy.distance=10;
 shot.bullets=[{id:900,x:enemy.x,lane:enemy.lane,distance:9.5,damage:100,dead:false}];shot.update(.05);
 assert.ok(enemy.dead);assert.equal(shot.kills,1);assert.equal(shot.abilityCharge,1);
});
test('pause freezes sky warnings; resets clear raids and cooldown prevents immediate repetition',()=>{
 const g=ready();Reflect.get(g,'trySkyRaid').call(g);g.phase='paused';const before=JSON.stringify(g.skyRaiders);g.update(.05);assert.equal(JSON.stringify(g.skyRaiders),before);
 g.phase='playing';for(let i=0;i<120;i++)g.update(.05);assert.equal(Reflect.get(g,'trySkyRaid').call(g),false);
 g.reset();assert.equal(g.skyRaiders.length,0);assert.equal(g.skyRaids.length,0);
});
