import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave,HEARTS} from './game';
import {ARMY_CAP} from './progression';
import {roundSpec,roundReward} from './rounds';
import {ENEMY_HORIZON,APPROACH_BOOST} from './round-director';
// Skip the opening ×3 portal: these tests start directly with the first group.
function start(){const g=new Game(freshSave(),42);g.start(undefined,{rounds:true});g.gates=[];Reflect.set(g,'roundNextAt',g.elapsed);Reflect.set(g,'roundHoldUntil',0);return g;}
function clear(g:Game){g.roundSpawned=roundSpec(g.round).groups;g.enemies=[];g.enemyBullets=[];g.formations.clear();g.gates=[];g.powerups=[];g.pickups=[];g.barricades=[];Reflect.set(g,'roundSupply',true);g.update(.01);}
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
 g.soldiers=ARMY_CAP;g.troops.reset(ARMY_CAP);clear(g);assert.ok(g.shopOffers.some(o=>o.id==='guard'));assert.equal(g.buyRoundOffer('guard'),true);assert.equal(g.guard,3);
 g.roundSpawned=roundSpec(g.round).groups;Reflect.set(g,'roundSupply',true);g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];g.enemyBullets=[{id:999,x:g.x,distance:g.playerDistance+1,damage:1,dead:false,vx:0,vz:-18}];
 g.update(.05);assert.equal(g.guard,2);assert.equal(g.soldiers,ARMY_CAP);assert.ok(g.events.some(e=>e.type==='guard'));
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
test('an escape on the last heart still ends a round, and leaving a shop settles only once',()=>{
 const g=start();g.update(.01);const e=g.enemies[0];g.defense=1;g.formations.clear();g.enemies=[{...e,x:-g.x,lane:-g.lane as -1|1,distance:-2,shooter:false}];g.shotTimer=999;g.update(.01);assert.equal(g.phase,'overrun');
 const shop=start();clear(shop);shop.finish();assert.equal(shop.phase,'lost');assert.equal(shop.save.runs,1);shop.finish();assert.equal(shop.save.runs,1);
});
test('even rounds end with a caged horde and a giant waiting at its back',()=>{
 const g=start();g.round=4;g.roundSpawned=roundSpec(4).groups-1;Reflect.set(g,'roundSupply',true);g.update(.01);
 const boss=g.enemies.find(e=>e.boss);assert.ok(boss);assert.equal(boss.scale,2.6);assert.equal(boss.caged,true);
 const horde=g.enemies.filter(e=>!e.boss);assert.ok(horde.length>=100);assert.ok(horde.every(e=>e.lane===boss.lane&&e.distance<boss.distance&&e.caged));
 assert.equal(g.formations.size,2);assert.equal(g.barricades.length,1);assert.deepEqual(g.barricades[0].waves.length,2);
});
test('opening: a ×3 portal on the current lane after about 3 s, then a large weak crowd',()=>{
 const g=new Game(freshSave(),42);g.start(undefined,{rounds:true});
 const gate=g.gates[0],choice=g.lane<0?gate.left:gate.right;assert.equal(choice.op,'×');assert.equal(choice.value,3);
 assert.equal(g.enemies.length,0,'no enemy before the portal');
 for(let i=0;i<64;i++)g.update(.05);
 assert.equal(g.soldiers,36,'12 soldiers become 36');assert.ok(g.enemies.length>=20,'a crowd follows the portal');
 assert.ok(g.elapsed<3.5);
 // The crowd marches in from the fog, then keeps its normal pace for the last stretch.
 const e=g.enemies[0],group=g.formations.get(e.wave)!,gap=e.distance-g.playerDistance,planned=group.approachGap??gap;
 assert.ok(gap>ENEMY_HORIZON-6&&gap>planned+10,'the crowd enters from beyond the camera before its final approach');
 const arrival=(gap-planned)/(5.2+e.speed+APPROACH_BOOST)+planned/(5.2+e.speed);assert.ok(g.elapsed+arrival<10.5,'battle within 10 s of start');
});
test('rescue: once per run, the first lost heart brings ten visible reinforcements',()=>{
 const g=start();g.update(.01);const template=g.enemies[0];g.formations.clear();g.shotTimer=999;
 g.enemies=[{...template,id:990,wave:90,x:-g.x,lane:-g.lane as -1|1,distance:g.playerDistance-2,shooter:false}];g.events=[];g.update(.01);
 assert.equal(g.defense,HEARTS-1);assert.equal(g.soldiers,22);assert.equal(g.events.filter(e=>e.type==='rescue').length,1);assert.ok(g.troops.units.some(u=>u.joining));
 g.enemies=[{...template,id:991,wave:91,x:-g.x,lane:-g.lane as -1|1,distance:g.playerDistance-2,shooter:false}];g.events=[];g.update(.01);
 assert.equal(g.defense,HEARTS-2);assert.equal(g.soldiers,22,'no second rescue');g.reset();assert.equal(g.rescueUsed,false);assert.equal(g.defense,HEARTS);
});
test('defeat sequence stays under two seconds on screen, even with a full squad',()=>{
 const g=start();g.update(.01);const template=g.enemies[0];g.soldiers=50;g.troops.reset(50);g.formations.clear();g.shotTimer=999;g.defense=1;
 g.enemies=Array.from({length:10},(_,i)=>({...template,id:900+i,wave:90,x:-g.x,lane:-g.lane as -1|1,distance:g.playerDistance-1.2-i*.1,shooter:false}));
 g.update(.01);assert.equal(g.phase,'overrun');let t=0;while(g.phase==='overrun'&&t<10){g.update(.05);t+=.05;}
 assert.equal(g.phase,'lost');assert.ok(t<=1.75,`defeat took ${t.toFixed(2)} s`);
});
