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
/** Ids of the n units at the front of the crowd. */
const frontIds=(g:Game,n:number)=>[...g.enemies].sort((a,b)=>a.slotZ-b.slotZ||a.id-b.id).slice(0,n).map(e=>e.id);
test('a rear impact drains shared health and removes the front of the crowd',()=>{
 const {g,group}=setup(),front=frontIds(g,5),rear=g.enemies[20],hp=group.hp;
 g.bullets=[{id:900,x:rear.x,distance:rear.distance-.6,damage:group.unitHp*5,dead:false,lane:rear.lane}];
 g.update(.05);
 assert.equal(g.kills,5);assert.equal(g.events.filter(e=>e.type==='kill').length,5);
 assert.ok(front.every(id=>!g.enemies.some(e=>e.id===id)),'the five front units fall');assert.ok(Math.abs(group.hp-(hp-5*group.unitHp))<1e-8);
 const gapBefore=Math.min(...g.enemies.map(e=>e.slotZ));assert.ok(gapBefore>0);
 for(let i=0;i<30;i++)g.update(.05);
 assert.ok(Math.min(...g.enemies.map(e=>e.slotZ))<Math.min(gapBefore,.3),'the survivors flow forward');
});
test('rear explosions launch front casualties and do not leave interior holes',()=>{
 const {g}=setup(),order=frontIds(g,g.enemies.length),rear=g.enemies[22];
 g.bullets=[{id:901,x:rear.x,distance:rear.distance,origin:rear.distance,landing:rear.distance,flight:.69,flightTime:.7,damage:2,dead:false,lane:rear.lane,weapon:'grenade'}];
 g.update(.02);assert.ok(g.kills>0);assert.deepEqual(g.enemies.map(e=>e.id).sort((a,b)=>a-b),order.slice(g.kills).sort((a,b)=>a-b));
 assert.ok(g.events.filter(e=>e.type==='kill').every(e=>e.victim));
 const slots=g.enemies.map(e=>e.slotZ);g.phase='paused';g.update(1);assert.deepEqual(g.enemies.map(e=>e.slotZ),slots);
});
test('the crowd stays a rounded mass on the ground: no holes, no stacking, not a grid',()=>{
 const {g,group}=setup(),rear=g.enemies[20];
 g.bullets=[{id:902,x:rear.x,distance:rear.distance-.6,damage:group.unitHp*3,dead:false,lane:rear.lane}];g.update(.05);
 for(let i=0;i<40;i++)g.update(.05);
 const spacing=group.spacing!,units=g.enemies;
 for(const a of units){
  const nearest=Math.min(...units.filter(b=>b!==a).map(b=>Math.hypot(a.slotX-b.slotX,a.slotZ-b.slotZ)));
  assert.ok(nearest>spacing*.55,'nobody stands inside a neighbour');assert.ok(nearest<spacing*1.6,'no hole in the mass');
 }
 // Rounded front: the outermost units stand further back than the centre of the front.
 const frontRow=units.filter(e=>e.slotZ<spacing),wide=Math.max(...units.map(e=>Math.abs(e.slotX)));
 assert.ok(frontRow.every(e=>Math.abs(e.slotX)<wide-spacing*.3),'the front is round, not a straight rank');
 assert.ok(new Set(units.map(e=>e.slotX.toFixed(2))).size>units.length*.6,'no straight columns');
});
