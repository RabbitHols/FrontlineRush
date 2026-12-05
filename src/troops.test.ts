import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formation,slot,TroopFormation} from './troops';
import {INFANTRY_SEPARATION} from './crowd-fluid';
import {SOLDIER_SCALE,VISIBLE_SQUAD} from './progression';

test('all visible soldiers fit a filled, rounded footprint inside the bridge',()=>{
 for(let count=1;count<=VISIBLE_SQUAD;count++){
  const troops=new TroopFormation();troops.reset(count);const f=formation(count),units=troops.units;
  assert.equal(units.length,count);assert.equal(new Set(units.map(u=>`${u.x},${u.z}`)).size,count);
  assert.ok(Math.abs(Math.max(...units.map(u=>u.z)))<1e-10);assert.ok(units.every(u=>u.scale===f.scale));assert.equal(f.scale,SOLDIER_SCALE);
  for(const lane of [-2.35,2.35])assert.ok(units.every(u=>Math.abs(troops.center(lane)+u.x)+INFANTRY_SEPARATION/2<=4.5+1e-8));
  for(let i=0;i<count;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(units[i].x-units[j].x,units[i].z-units[j].z)>=INFANTRY_SEPARATION,'soldiers must not share a slot');
  if(count>=8){
   const width=Math.max(...units.map(u=>u.x))-Math.min(...units.map(u=>u.x));
   if(count<=20)assert.ok(width/f.depth>.6&&width/f.depth<1.4,'small groups stay round');
   const middle=units.filter(u=>Math.abs(u.z+f.depth/2)<f.depth*.2),ends=units.filter(u=>u.z>-f.spacing*.6||u.z<-f.depth+f.spacing*.6);
   if(count>=30)assert.ok(Math.max(...ends.map(u=>Math.abs(u.x)))<Math.max(...middle.map(u=>Math.abs(u.x))),'rounded ends, not a rectangle');
   const radii=units.map(u=>Math.hypot(u.x,u.z+f.depth/2)),radius=Math.max(...radii);
   assert.ok(radii.some(r=>r<radius*.4),'filled centre, not an empty ring');
   assert.ok(new Set(units.map(u=>u.z.toFixed(3))).size>count*.8,'no marching rows');
  }
 }
});
test('recruits and survivors settle back into a disk while pause freezes movement',()=>{
 const troops=new TroopFormation();troops.reset(12);troops.sync(36);
 assert.equal(troops.units.filter(u=>u.joining).length,24);
 const frozen=JSON.stringify(troops.units);troops.update(0);assert.equal(JSON.stringify(troops.units),frozen);
 for(let i=0;i<300;i++)troops.update(1/60);
 assert.ok(troops.units.every(u=>!u.joining));
 const lost=troops.remove(9,1),survivors=new Set(troops.units.map(u=>u.id));
 assert.equal(lost.length,9);assert.ok(lost.every(u=>!survivors.has(u.id)));
 troops.update(1/60,1.2);
 for(let i=0;i<180;i++)troops.update(1/60);
 troops.units.forEach((u,i)=>{const target=slot(i,27);assert.ok(Math.hypot(u.x-target.x,u.z-target.z)<.01);});
});
