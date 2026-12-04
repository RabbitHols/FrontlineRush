import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Director,type WavePlan} from './director';
import {Game,freshSave} from './game';
import {forecastSpawn,type SpawnContext} from './spawn-forecast';
import {budgetEncounter} from './encounter-budget';
function context():SpawnContext{return {army:12,readyArmy:12,power:0,weaponRemaining:0,giantRemaining:0,elapsed:60,distance:0,progress:.2,accuracy:.6,recentLosses:0,gates:[],powerups:[]};}
function plan():WavePlan{return {...new Director(1).plan(3,12,0,60),lane:1,kind:'formation',count:60,hp:3,gap:52,speed:3.2};}
function budget(state:SpawnContext){const p=plan(),f=forecastSpawn(p,state);budgetEncounter(p,state.army,state.power,state.runWeapon,state.progress,state.accuracy,false,f);return {p,f};}
test('spawn budget follows live troop count and accounts for arriving reinforcements',()=>{
 const small=budget(context()),large=budget({...context(),army:30,readyArmy:30});
 assert.ok(large.p.hp*large.p.count>small.p.hp*small.p.count);
 const recruits=budget({...context(),gates:[{distance:8,passed:false,left:{op:'+',value:2},right:{op:'×',value:2}}]});
 assert.ok(recruits.f.expectedArmy>small.f.expectedArmy);assert.ok(recruits.f.expectedArmy<24);
 assert.ok(recruits.p.count>small.p.count);assert.ok(recruits.p.hp*recruits.p.count>small.p.hp*small.p.count);
 const joining=budget({...context(),readyArmy:4});assert.ok(joining.f.expectedDps<small.f.expectedDps);
});
test('far, passed and opposite-lane rewards do not count as available power',()=>{
 const base=forecastSpawn(plan(),context());
 const far=forecastSpawn(plan(),{...context(),gates:[{distance:500,passed:false,left:{op:'×',value:2},right:{op:'×',value:2}},{distance:8,passed:true,left:{op:'×',value:2},right:{op:'×',value:2}}],powerups:[{distance:8,lane:-1,collected:false,hp:0,reward:'giant'}]});
 assert.deepEqual(far,base);
});
test('forecast discounts locked crates, includes their shot cost and respects bonus expiry',()=>{
 const base=context(),crate={distance:12,lane:1 as const,collected:false,hp:0,reward:'giant' as const};
 const unlocked=forecastSpawn(plan(),{...base,powerups:[crate]});
 const locked=forecastSpawn(plan(),{...base,powerups:[{...crate,hp:50}]});
 assert.ok(locked.crateSeconds>0);assert.ok(locked.expectedDps<unlocked.expectedDps);assert.ok(locked.expectedDps>forecastSpawn(plan(),base).expectedDps);
 const short=forecastSpawn(plan(),{...base,weapon:'heavy',weaponRemaining:.5});
 const long=forecastSpawn(plan(),{...base,weapon:'heavy',weaponRemaining:20});assert.ok(short.expectedDps<long.expectedDps);
 const missed=forecastSpawn(plan(),{...base,powerups:[{...crate,hp:10000}]});assert.equal(missed.incomingAid,0);assert.equal(missed.expectedDps,forecastSpawn(plan(),base).expectedDps);
});
test('recent real losses reduce the next encounter; grenade limits constrain body count',()=>{
 const healthy=budget(context()),hurt=budget({...context(),recentLosses:8});assert.ok(hurt.p.hp<healthy.p.hp);
 const grenade=budget({...context(),runWeapon:'grenade'});assert.ok(grenade.p.count<healthy.p.count);assert.ok(grenade.p.count>=8);
});
test('forecasting does not mutate live enemies, rewards or the sampled duration',()=>{
 const g=new Game(freshSave(),42);g.start();const enemies=JSON.stringify(g.enemies),rewards=JSON.stringify(g.gates),target=g.director.targetDuration;
 const state=Reflect.get(g,'spawnContext').call(g);forecastSpawn(plan(),state);forecastSpawn(plan(),state);
 assert.equal(JSON.stringify(g.enemies),enemies);assert.equal(JSON.stringify(g.gates),rewards);assert.equal(g.director.targetDuration,target);
 assert.equal(g.spawnForecasts.length,1);g.reset();assert.equal(g.spawnForecasts.length,1);
});
