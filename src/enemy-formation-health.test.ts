import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave} from './game';
function setup(){
 const g=new Game(freshSave(),42);g.start();g.gates=[];g.obstacles=[];g.shotTimer=999;
 const group=g.formations.get(1)!;group.speed=0;
 for(const enemy of g.enemies)enemy.shooter=false;
 return {g,group};
}
test('enemy infantry uses the same scale as allied soldiers regardless of crowd size',()=>{
 for(const army of [0,5,13]){const g=new Game({...freshSave(),army},42);assert.ok(g.enemies.every(e=>e.scale===g.troops.units[0].scale));assert.equal(g.formations.get(1)!.columns,5);}
});
test('a rear impact drains shared health and removes only the front rank',()=>{
 const {g,group}=setup(),ids=g.enemies.map(e=>e.id),rear=g.enemies[20],hp=group.hp;
 g.bullets=[{id:900,x:rear.x,distance:rear.distance-.6,damage:group.unitHp*5,dead:false,lane:rear.lane}];
 g.update(.05);
 assert.equal(g.kills,5);assert.deepEqual(g.events.filter(e=>e.type==='kill').map(e=>e.x).length,5);
 assert.deepEqual(g.enemies.map(e=>e.id),ids.slice(5));assert.ok(Math.abs(group.hp-(hp-5*group.unitHp))<1e-8);
 const front=g.enemies[0];assert.ok(front.slotZ>0);
 for(let i=0;i<30;i++)g.update(.05);
 assert.ok(front.slotZ<.001);assert.ok(Math.abs(front.slotX+1.36)<.001);
});
test('rear explosions launch front casualties and do not leave interior holes',()=>{
 const {g}=setup(),ids=g.enemies.map(e=>e.id),rear=g.enemies[22];
 g.bullets=[{id:901,x:rear.x,distance:rear.distance,origin:rear.distance,landing:rear.distance,flight:.69,flightTime:.7,damage:2,dead:false,lane:rear.lane,weapon:'grenade'}];
 g.update(.02);assert.ok(g.kills>0);assert.deepEqual(g.enemies.map(e=>e.id),ids.slice(g.kills));
 assert.ok(g.events.filter(e=>e.type==='kill').every(e=>e.victim));
 const slots=g.enemies.map(e=>e.slotZ);g.phase='paused';g.update(1);assert.deepEqual(g.enemies.map(e=>e.slotZ),slots);
});
test('allied ranks fill horizontally up to five without losing leftover soldiers',()=>{
 for(let count=1;count<=50;count++){
  const g=new Game(freshSave(),42);g.troops.reset(count);
  const rows=new Map<number,number>();for(const unit of g.troops.units)rows.set(unit.z,(rows.get(unit.z)??0)+1);
  const sizes=[...rows.values()];assert.ok(sizes.every(n=>n<=5));assert.ok(sizes.slice(0,-1).every(n=>n===5));assert.equal(sizes.reduce((a,b)=>a+b,0),count);
 }
});
test('front vacancies pull the same column forward without shuffling the surviving front row',()=>{
 const {g,group}=setup(),original=g.enemies.slice(0,10).map(e=>({...e})),rear=g.enemies[20];
 g.bullets=[{id:902,x:rear.x,distance:rear.distance-.6,damage:group.unitHp,dead:false,lane:rear.lane}];g.update(.05);
 for(let i=0;i<30;i++)g.update(.05);
 for(const before of original.slice(1,5)){const after=g.enemies.find(e=>e.id===before.id)!;assert.ok(Math.abs(after.slotX-before.slotX)<1e-8);assert.ok(Math.abs(after.slotZ)<1e-8);}
 assert.ok(g.enemies.find(e=>e.id===original[5].id)!.slotZ<.001);
});
