import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave} from './game';
function encounter(army=50){
 const g=new Game(freshSave(),42);g.start();g.soldiers=army;g.troops.reset(army);g.elapsed=24;g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];g.shotTimer=999;
 Reflect.get(g,'spawnWave').call(g);g.x=g.targetX=g.enemies[0].lane*2.35;g.events=[];return g;
}
test('scripted resistance leaves exactly the contact quota, with one real loss per survivor',()=>{
 const g=encounter(),group=g.formations.get(g.wave)!;const quota=group.contactQuota!;assert.equal(quota,12);
 Reflect.get(g,'damageFormation').call(g,g.enemies[0],1e9);
 assert.equal(g.enemies.filter(e=>!e.dead).length,quota);assert.equal(g.soldiers,50);
 Reflect.get(g,'damageFormation').call(g,g.enemies.find(e=>!e.dead),1e9);assert.equal(g.enemies.filter(e=>!e.dead).length,quota);
 group.distance=0;group.speed=0;for(const e of g.enemies){e.slotZ=0;e.slotX=0;e.shooter=false;}
 g.update(.01);assert.equal(g.soldiers,50-quota);assert.equal(g.stats.contacts,quota);assert.equal(group.contactQuota,0);
 const losses=g.events.filter(e=>e.type==='hurt');assert.equal(losses.length,quota);assert.ok(losses.every(e=>e.loss===1&&e.casualties?.length===1));
 assert.equal(new Set(losses.flatMap(e=>e.casualties!.map(u=>u.id))).size,quota);
});
test('intervention reduces its quota for a weakened squad and cannot chain immediately',()=>{
 const small=encounter(12);assert.equal(small.formations.get(small.wave)!.contactQuota,undefined);
 const g=encounter();g.soldiers=14;g.troops.reset(14);Reflect.get(g,'damageFormation').call(g,g.enemies[0],1e9);
 assert.equal(g.enemies.filter(e=>!e.dead).length,2);
 g.enemies=[];g.formations.clear();g.soldiers=50;g.troops.reset(50);Reflect.get(g,'spawnWave').call(g);
 assert.equal(g.formations.get(g.wave)!.contactQuota,undefined);
});
test('pause freezes scripted contacts and the finale removes their protection',()=>{
 const g=encounter(),group=g.formations.get(g.wave)!;const hp=group.hp;
 g.phase='paused';g.update(.05);assert.equal(group.hp,hp);assert.equal(g.elapsed,24);
 g.elapsed=g.director.targetDuration;Reflect.get(g,'damageFormation').call(g,g.enemies[0],1e9);
 assert.equal(g.enemies.filter(e=>!e.dead).length,0);assert.equal(group.contactQuota,0);
 g.reset();assert.equal(g.formations.get(1)!.contactQuota,undefined);
});
