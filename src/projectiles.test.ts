import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave} from './game';
import {rangedDamage,PROJECTILE_TRAVEL} from './projectiles';
test('distant tracers still hit real enemies with bounded damage falloff',()=>{
 const g=new Game(freshSave(),42);g.start();const e={...g.enemies[0],id:900,lane:1 as const,x:g.x,distance:85,hp:100,maxHp:100,shooter:false,boss:true};
 g.enemies=[e];g.formations.clear();g.gates=[];g.powerups=[];g.shotTimer=999;
 g.bullets=[{id:901,x:g.x,distance:84,travelled:84,range:20,lane:1,damage:10,dead:false}];g.update(.05);
 assert.ok(e.hp<100&&e.hp>=90);assert.equal(g.stats.hits,1);
 assert.equal(rangedDamage(10,10,20),10);assert.equal(rangedDamage(10,150,20),.05);assert.ok(PROJECTILE_TRAVEL>=150);
});

test('distance bands preserve close damage and strongly attenuate the horizon for every range',()=>{
 for(const range of [14,20,36,40,55]){
  assert.equal(rangedDamage(100,range*.5,range),100);
  assert.ok(Math.abs(rangedDamage(100,range*.6,range)-55)<1e-10);
  assert.equal(rangedDamage(100,range*.9,range),20);
  assert.equal(rangedDamage(100,range*1.3,range),4);
  assert.equal(rangedDamage(100,range*2,range),.5);
 }
});
