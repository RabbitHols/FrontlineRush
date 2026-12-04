import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave,type Enemy} from './game';
import {Director} from './director';
import {WEAPON_DURATION,type GateChoice} from './weapons';
import {LANE_X,bulletDamage} from './progression';
function setup(army=12){const g=new Game(freshSave(),19);g.start();g.soldiers=army;g.troops.reset(army);g.enemies=[];g.formations.clear();g.obstacles=[];g.gates=[];g.events=[];g.shotTimer=999;return g;}
function cross(g:Game,choice:GateChoice){g.x=g.targetX=LANE_X;g.gates=[{id:0,distance:g.playerDistance+.01,passed:false,lucky:false,left:{op:'+',value:10},right:choice}];g.update(.01);}
test('tradeoff portals offer one real sacrifice and one positive reinforcement choice',()=>{
 const d=new Director(31);let piercing=0,heavy=0;
 for(let i=0;i<100;i++){const gate=d.gate(30,60),offers=[gate.left,gate.right],trade=offers.find(c=>c.weapon);if(!trade)continue;
  assert.ok(trade.value>=3&&trade.value<=7);assert.equal(trade.op,'−');assert.equal(offers.filter(c=>c.weapon).length,1);assert.ok(offers.some(c=>c.op==='+'&&c.value===7));if(trade.weapon==='piercing')piercing++;else heavy++;
 }assert.ok(piercing>15&&heavy>15);
});
test('weapon purchases charge exact visible casualties even below the survival reserve',()=>{
 const g=setup(5);cross(g,{op:'−',value:4,weapon:'piercing'});assert.equal(g.soldiers,1);assert.equal(g.activeWeapon,'piercing');assert.equal(g.weaponSeconds,WEAPON_DURATION);
 assert.equal(g.events.filter(e=>e.type==='hurt').flatMap(e=>e.casualties??[]).length,4);assert.equal(g.events.find(e=>e.type==='gate')?.gain,-4);
 const army=g.soldiers;g.update(.01);assert.equal(g.soldiers,army);
});
test('unaffordable offers neither remove soldiers nor grant or replace a weapon',()=>{
 const g=setup(4);g.weapon='heavy';g.weaponUntil=10;cross(g,{op:'−',value:4,weapon:'piercing'});
 assert.equal(g.soldiers,4);assert.equal(g.activeWeapon,'heavy');assert.equal(g.weaponUntil,10);assert.ok(g.events.find(e=>e.type==='gate')?.rejected);assert.equal(g.events.filter(e=>e.type==='hurt').length,0);
});
test('weapon effects replace or refresh rather than stack and expire only with active play',()=>{
 const g=setup(30);cross(g,{op:'−',value:4,weapon:'piercing'});g.phase='paused';const until=g.weaponUntil,elapsed=g.elapsed;g.update(.05);assert.equal(g.elapsed,elapsed);assert.equal(g.weaponUntil,until);
 g.phase='playing';cross(g,{op:'−',value:4,weapon:'heavy'});assert.equal(g.activeWeapon,'heavy');assert.equal(g.weaponSeconds,20);
 cross(g,{op:'+',value:10});assert.equal(g.activeWeapon,'heavy');g.elapsed=g.weaponUntil;assert.equal(g.activeWeapon,undefined);g.reset();assert.equal(g.weapon,undefined);assert.equal(g.weaponUntil,0);
});
function collisionSetup(){
 const g=setup(),template=new Game(freshSave(),1).enemies[0];
 g.enemies=[5.9,6.4,6.9,7.4].map((distance,i)=>({...template,id:800+i,x:LANE_X,lane:1,distance,hp:100,maxHp:100,radius:.1,shooter:false,wave:99} as Enemy));
 g.bullets=[{id:900,x:LANE_X,lane:1,distance:5.4,damage:10,dead:false,remainingHits:3,retention:.75,hitIds:[]}];return g;
}
test('piercing hits three distinct enemies in order with reduced damage and one accuracy hit',()=>{
 const g=collisionSetup();g.update(.05);assert.deepEqual(g.enemies.map(e=>e.hp),[90,92.5,94.375,100]);assert.equal(g.bullets.length,0);assert.equal(g.stats.hits,1);
});
test('piercing cannot hit a giant twice across frames or shoot through a wall',()=>{
 const giant=collisionSetup();giant.enemies=[{...giant.enemies[0],distance:6,radius:1.5,boss:true}];giant.bullets[0].distance=4.4;giant.update(.05);giant.update(.05);assert.equal(giant.enemies[0].hp,90);
 const wall=collisionSetup();wall.obstacles=[{id:9,distance:6.35,passed:false,left:{kind:'open',cost:0},right:{kind:'wall',cost:0}}];wall.update(.05);assert.equal(wall.enemies[0].hp,90);assert.equal(wall.enemies[1].hp,100);assert.equal(wall.bullets.length,0);
});
test('heavy ammunition doubles actual volley damage, not just its label',()=>{
 const g=setup();g.weapon='heavy';g.weaponUntil=20;g.shotTimer=0;g.update(.01);
 const normal=bulletDamage(0,12)*12;assert.ok(Math.abs(g.bullets.reduce((sum,b)=>sum+b.damage,0)-normal*2)<1e-8);
 assert.ok(g.bullets.every(b=>b.remainingHits===1));g.bullets=[];g.elapsed=20;g.shotTimer=0;g.update(.01);assert.ok(Math.abs(g.bullets.reduce((sum,b)=>sum+b.damage,0)-normal)<1e-8);
});

test('large squads receive bounded additions while small squads can earn a recovery multiplier',()=>{
 const small=new Director(31),large=new Director(31);let recovery=0;
 for(let i=0;i<100;i++){
  for(const choice of Object.values(large.gate(35,90)).filter((v):v is GateChoice=>typeof v==='object')){
   assert.notEqual(choice.op,'×');if(!choice.weapon)assert.ok(choice.value<=10);
  }
  const offers=small.gate(10,90);for(const choice of [offers.left,offers.right])if(choice.op==='×'){assert.equal(choice.value,2);recovery++;}
 }
 assert.ok(recovery>0);
});
