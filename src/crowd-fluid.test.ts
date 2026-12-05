import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blobSlots,fluidStep,DENSE_SPACING,ENEMY_SPACING,CROWD_HALF_WIDTH,INFANTRY_SEPARATION} from './crowd-fluid';
import {TroopFormation} from './troops';
import {VISIBLE_SQUAD} from './progression';
const gap=(units:{x:number;z:number}[])=>{
 let min=Infinity;for(let i=0;i<units.length;i++)for(let j=0;j<i;j++)min=Math.min(min,Math.hypot(units[i].x-units[j].x,units[i].z-units[j].z));return min;
};

test('hordes spawn separated at full size, including the first frame',()=>{
 for(const count of [1,12,80,120,300,360,1200])for(const spacing of [DENSE_SPACING,ENEMY_SPACING]){
  const units=blobSlots(count,spacing,CROWD_HALF_WIDTH);
  assert.equal(units.length,count);assert.ok(gap(units)>=INFANTRY_SEPARATION-.001);
  assert.ok(units.every(u=>Math.abs(u.x)<CROWD_HALF_WIDTH+.15));
 }
});
test('overlapping contacts separate deterministically on the ground and respect walls',()=>{
 const bodies=Array.from({length:12},(_,id)=>({id,x:0,z:0,tx:0,tz:0}));
 for(let i=0;i<60;i++)fluidStep(bodies,1/60,{radius:INFANTRY_SEPARATION,stiffness:1,follow:0,halfWidth:1.75,iterations:12});
 assert.ok(gap(bodies)>=INFANTRY_SEPARATION-.002);
 assert.ok(bodies.every(b=>Number.isFinite(b.x+b.z)&&Math.abs(b.x)<=1.75));
 const before=JSON.stringify(bodies);fluidStep(bodies,0,{radius:1,stiffness:1,follow:9,halfWidth:1});assert.equal(JSON.stringify(bodies),before);
});
test('mass recruitment and lane changes keep physical separation even at 20 fps',()=>{
 for(const dt of [1/60,.05]){
  const troops=new TroopFormation();troops.reset(12);troops.sync(VISIBLE_SQUAD);let center=0;
  for(let i=0;i<10/dt;i++){
   const before=center;center+=(troops.center(Math.sin(i*dt*2)*2.35)-center)*Math.min(1,dt*16);
   troops.update(dt,center-before,center);
   assert.ok(gap(troops.units)>.62,'contacts must not collapse when recruits join');
   assert.ok(troops.units.every(u=>Math.abs(u.x+center)<=4.5-INFANTRY_SEPARATION/2+.001));
  }
  assert.equal(troops.units.filter(u=>u.joining).length,0);
 }
});

test('different waves in the same lane cannot settle inside each other',async()=>{
 const {Game,freshSave}=await import('./game');
 const g=new Game(freshSave(),42);g.start();g.enemies=[];g.formations.clear();
 for(let i=0;i<2;i++)Reflect.get(g,'spawnWave').call(g,false,{count:30,gap:30,lane:1,hp:3,speed:2});
 for(let i=0;i<120;i++){
  Reflect.get(g,'reformEnemies').call(g,1/60);
  for(const e of g.enemies){const f=g.formations.get(e.wave)!;e.x=f.x+e.slotX;e.distance=f.distance+e.slotZ;}
  Reflect.get(g,'separateEnemyGroups').call(g,1/60);
 }
 assert.equal(g.enemies.length,60);
 assert.ok(gap(g.enemies.map(e=>({x:e.x,z:e.distance})))>.62);
 for(const e of g.enemies){const f=g.formations.get(e.wave)!;assert.equal(e.x,f.x+e.slotX);assert.equal(e.distance,f.distance+e.slotZ);}
});
