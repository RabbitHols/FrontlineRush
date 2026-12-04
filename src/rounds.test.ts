import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave} from './game';
import {roundSpec,roundReward} from './rounds';
function start(){const g=new Game(freshSave(),42);g.start(undefined,{rounds:true});return g;}
function clear(g:Game){g.roundSpawned=roundSpec(g.round).groups;g.enemies=[];g.enemyBullets=[];g.formations.clear();g.gates=[];g.powerups=[];Reflect.set(g,'roundSupply',true);g.update(.01);}
test('rounds clear once, freeze combat in shop and keep coins separate from career savings',()=>{
 const g=start();g.update(.01);assert.ok(g.enemies.length);clear(g);
 assert.equal(g.phase,'shopping');assert.equal(g.round,1);assert.equal(g.roundCoins,roundReward(1,0));assert.equal(g.save.coins,0);
 const time=g.elapsed,coins=g.roundCoins;g.update(.05);assert.equal(g.elapsed,time);assert.equal(g.roundCoins,coins);assert.equal(g.events.filter(e=>e.type==='round-clear').length,1);
 assert.equal(g.buyRoundOffer('weapon'),false,'cannot buy an unaffordable offer');assert.equal(g.round,1);
 assert.equal(g.buyRoundOffer('recruits'),true);assert.equal(g.round,2);assert.equal(g.soldiers,18);assert.equal(g.roundCoins,11);assert.equal(g.save.coins,0);
 assert.equal(g.buyRoundOffer('recruits'),false,'cannot purchase twice');assert.equal(g.skipRoundShop(),false);
});
test('enemy health grows with rounds but does not counter a purchased damage upgrade',()=>{
 const g=start();clear(g);g.buyRoundOffer('power');g.update(.01);
 const plain=start();clear(plain);plain.skipRoundShop();plain.update(.01);
 assert.equal(g.enemies[0].maxHp,plain.enemies[0].maxHp);assert.equal(g.damageMultiplier,1.15);
 assert.ok(roundSpec(2).hp>roundSpec(1).hp);assert.ok(roundSpec(10).count>roundSpec(2).count);
 g.reset();assert.equal(g.roundCoins,0);assert.equal(g.roundPower,0);assert.equal(g.round,0);assert.equal(g.damageMultiplier,1);
});
test('weapons bought in shop last this run, guards absorb bullets and recruits respect cap',()=>{
 const g=start();clear(g);g.roundCoins=100;const weapon=g.shopOffers.find(o=>o.id==='weapon')!.weapon;
 assert.equal(g.buyRoundOffer('weapon'),true);assert.equal(g.runWeapon,weapon);
 g.soldiers=50;g.troops.reset(50);clear(g);assert.ok(g.shopOffers.some(o=>o.id==='guard'));assert.equal(g.buyRoundOffer('guard'),true);assert.equal(g.guard,3);
 g.roundSpawned=roundSpec(g.round).groups;Reflect.set(g,'roundSupply',true);g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];g.enemyBullets=[{id:999,x:g.x,distance:g.playerDistance+1,damage:1,dead:false,vx:0,vz:-18}];
 g.update(.05);assert.equal(g.guard,2);assert.equal(g.soldiers,50);assert.ok(g.events.some(e=>e.type==='guard'));
 g.reset();assert.equal(g.guard,0);assert.equal(g.runWeapon,undefined);
});
test('round does not end while a hostile bullet, reward or enemy remains',()=>{
 const g=start();g.update(.01);g.roundSpawned=roundSpec(g.round).groups;Reflect.set(g,'roundSupply',true);g.shotTimer=999;
 g.update(.01);assert.equal(g.phase,'playing');g.enemies=[];g.formations.clear();
 g.enemyBullets=[{id:999,x:g.x,distance:g.playerDistance+30,damage:1,dead:false,vx:0,vz:-14}];g.update(.01);assert.equal(g.phase,'playing');g.enemyBullets=[];
 g.gates=[{id:999,distance:g.playerDistance+5,passed:false,lucky:false,left:{op:'+',value:4},right:{op:'+',value:2}}];g.update(.01);assert.equal(g.phase,'playing');g.gates=[];
 g.update(.01);assert.equal(g.phase,'shopping');
});
test('quick clears advance the next group without mutating living enemy health; pause freezes pacing',()=>{
 const g=start();g.update(.01);const enemy=g.enemies[0],hp=enemy.maxHp;
 g.roundIntensity=1;g.phase='paused';g.update(.05);assert.equal(g.roundSpawned,1);assert.equal(enemy.maxHp,hp);
 g.phase='playing';g.enemies=[];g.formations.clear();for(let i=0;i<20;i++)g.update(.05);
 assert.equal(g.roundSpawned,1,'relief allows a short breath');
 g.roundIntensity=0;g.update(.05);assert.equal(g.roundSpawned,2);
});
test('first escaped enemy still ends a round, and leaving a shop settles only once',()=>{
 const g=start();g.update(.01);const e=g.enemies[0];g.formations.clear();g.enemies=[{...e,x:-g.x,lane:-g.lane as -1|1,distance:-2,shooter:false}];g.shotTimer=999;g.update(.01);assert.equal(g.phase,'overrun');
 const shop=start();clear(shop);shop.finish();assert.equal(shop.phase,'lost');assert.equal(shop.save.runs,1);shop.finish();assert.equal(shop.save.runs,1);
});
test('every fourth round ends with a giant escorted by a separate infantry formation',()=>{
 const g=start();g.round=4;g.roundSpawned=roundSpec(4).groups-1;Reflect.set(g,'roundSupply',true);g.update(.01);
 const boss=g.enemies.find(e=>e.boss);assert.ok(boss);assert.equal(boss.scale,2.6);
 const escort=g.enemies.filter(e=>!e.boss);assert.ok(escort.length>0);assert.ok(escort.every(e=>e.lane===boss.lane&&e.distance>boss.distance));assert.equal(g.formations.size,2);
});
