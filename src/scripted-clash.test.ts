import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave} from './game';
test('all infantry can be eliminated before contact, including during a pressure peak',()=>{
 for(const elapsed of [24,180,330,600,900]){
  const g=new Game(freshSave(),42);g.start();g.soldiers=50;g.elapsed=elapsed;g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];
  Reflect.get(g,'spawnWave').call(g);const target=g.enemies.find(e=>!e.boss)!;
  Reflect.get(g,'damageFormation').call(g,target,1e9);
  assert.equal(g.enemies.filter(e=>!e.dead&&!e.boss).length,0);assert.equal(g.soldiers,50);
 }
});
test('stronger weapons retain an advantage instead of receiving an equal HP penalty',()=>{
 const g=new Game({...freshSave(),completedRuns:6,coins:100},42);const base=g.formations.get(1)!.hp;g.start('heavy');
 assert.ok(g.formations.get(1)!.hp<=base*1.1);assert.equal(g.activeWeapon,'heavy');
});
