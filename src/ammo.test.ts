import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave} from './game';
import {AMMO_CAPACITY,AMMO_START,AMMO_REFILL,AmmoSupply,ammoCost} from './ammo';
import {WEAPON_MODES} from './weapons';
function arena(){
 const g=new Game(freshSave(),42);g.start(undefined,{rounds:true});g.gates=[];Reflect.set(g,'roundHoldUntil',Infinity);
 g.ammoSupply.begin(1,0);g.ammoSupply.nextAt=Infinity;
 return g;
}
const shoot=(g:Game)=>{Object.defineProperty(g,'targetAhead',{value:()=>true});g.shotTimer=0;};
test('all weapons consume squad supplies and stop at zero, including special weapons',()=>{
 for(const mode of [undefined,...WEAPON_MODES]){
  const g=arena();g.weapon=mode;g.weaponUntil=100;g.ammo=ammoCost(mode);shoot(g);g.update(.01);
  assert.equal(g.ammo,0);assert.ok(g.bullets.length>0);assert.equal(g.events.filter(e=>e.type==='ammo-empty').length,1);
  g.bullets=[];g.events=[];g.shotTimer=0;g.update(.05);
  assert.equal(g.bullets.length,0);assert.equal(g.events.filter(e=>e.type==='shot').length,0);
  g.giantUntil=100;g.tankUntil=100;g.update(.05);assert.equal(g.bullets.length,0);
 }
});
test('only actual salvos spend ammunition; pause, quiet lanes and recruits do not',()=>{
 const g=arena();assert.equal(g.ammo,AMMO_START);g.update(.05);assert.equal(g.ammo,AMMO_START);
 g.phase='paused';shoot(g);g.update(1);assert.equal(g.ammo,AMMO_START);
 g.phase='playing';g.soldiers=80;g.troops.reset(80);g.update(.01);assert.equal(g.ammo,AMMO_START-1,'more troops do not multiply the supply cost');
 const h=arena();h.troops.units.forEach(u=>{u.joining=true;u.z=-30;});shoot(h);h.update(.01);assert.equal(h.ammo,AMMO_START);
});
test('walking over a crate refills only its lane, respects capacity and resumes an empty weapon',()=>{
 const g=arena();g.ammo=0;g.ammoPickups=[{id:1,lane:g.lane,distance:g.playerDistance+.01,amount:AMMO_REFILL,taken:false}];
 g.update(.01);assert.equal(g.ammo,AMMO_REFILL);assert.equal(g.ammoPickups[0].taken,true);assert.ok(g.events.some(e=>e.type==='ammo'&&e.gain===AMMO_REFILL));
 shoot(g);g.update(.01);assert.equal(g.ammo,AMMO_REFILL-1);assert.ok(g.bullets.length);
 const other=arena();other.ammo=0;other.ammoPickups=[{id:2,lane:-other.lane as -1|1,distance:0,amount:AMMO_REFILL,taken:false}];other.update(.01);assert.equal(other.ammo,0);
 const full=arena();full.ammo=AMMO_CAPACITY-3;full.ammoPickups=[{id:3,lane:full.lane,distance:0,amount:AMMO_REFILL,taken:false}];full.update(.01);assert.equal(full.ammo,AMMO_CAPACITY);assert.ok(full.events.some(e=>e.gain===3));
});
test('roughly one run in three has no supplies and the roll persists across all its rounds',()=>{
 let dry=0;
 for(let seed=1;seed<=3000;seed++){
  const supply=new AmmoSupply(seed),scarce=supply.dry;if(scarce)dry++;
  for(let round=1;round<=15;round++){supply.begin(round,round*30);assert.equal(supply.dry,scarce);}
  assert.equal(new AmmoSupply(seed).dry,scarce,'seeded runs are reproducible');
 }
 assert.ok(dry>900&&dry<1100,`${dry}/3000 dry runs`);
});
test('dry runs never spawn ammunition, even across rounds, and sustained fire empties the reserve',()=>{
 const g=arena();let seed=1;while(!new AmmoSupply(seed).dry)seed++;
 g.ammoSupply=new AmmoSupply(seed);g.ammo=AMMO_CAPACITY;shoot(g);
 for(let i=0;i<32*30;i++){g.update(1/30);g.events=[];g.bullets=[];}
 assert.equal(g.ammo,0);assert.equal(g.ammoPickups.length,0);
 for(const round of [2,3,6,12]){g.round=round;g.update(.01);assert.ok(g.ammoSupply.dry);assert.equal(g.ammoPickups.length,0);assert.equal(g.ammo,0,'no automatic refill between rounds');}
});
test('supplied runs keep placing reachable crates and keep their policy after the shop',()=>{
 const g=arena();let seed=1;while(new AmmoSupply(seed).dry)seed++;
 g.ammoSupply=new AmmoSupply(seed);g.update(.01);assert.ok(g.ammoPickups.length>0);
 assert.ok(g.ammoPickups.every(p=>p.distance-g.playerDistance>=12));
 g.round=2;g.ammoPickups=[];g.update(.01);assert.ok(g.ammoPickups.length>0);assert.ok(!g.ammoSupply.dry);
});
test('new runs reset ammunition and supplies',()=>{
 const g=arena();g.ammo=0;g.ammoPickups=[{id:5,lane:1,distance:200,amount:60,taken:false}];
 g.reset();assert.equal(g.ammo,AMMO_START);assert.equal(g.ammoPickups.length,0);assert.equal(g.ammoSupply.period,0);
});
