import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planVolley} from './volley';
import {TroopFormation} from './troops';

test('volleys vary shooters and gaps across the front arc without adding shots',()=>{
 const troops=new TroopFormation();troops.reset(50);
 const orders=new Set<string>(),ranks=new Set<number>();
 for(let seed=0;seed<30;seed++){
  const plan=planVolley(troops.units,5,.22,seed);
  assert.equal(plan.length,5);assert.equal(new Set(plan.map(p=>p.unit.id)).size,5);
  assert.equal(plan[0].delay,0);assert.ok(plan[4].delay<.22);
  const gaps=plan.slice(1).map((p,i)=>p.delay-plan[i].delay);
  assert.ok(gaps.every(g=>g>.01));assert.ok(Math.max(...gaps)-Math.min(...gaps)>.005);
  plan.forEach(p=>{assert.ok(p.unit.z>=-.85);ranks.add(p.unit.z);});
  orders.add(plan.map(p=>p.unit.id).join(','));
  assert.deepEqual(plan,planVolley(troops.units,5,.22,seed));
 }
 assert.ok(orders.size>25);assert.ok(ranks.size>=4);
});
test('volleys exclude recruits and handle a single ready soldier',()=>{
 const troops=new TroopFormation();troops.reset(12);troops.units.forEach((u,i)=>u.joining=i!==0);
 const plan=planVolley(troops.units,5,.11,1);assert.equal(plan.length,5);assert.ok(plan.every(p=>p.unit.id===0));
 troops.units[0].joining=true;assert.deepEqual(planVolley(troops.units,5,.11,1),[]);
});
