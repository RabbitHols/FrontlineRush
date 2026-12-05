import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave,parseSave,HEARTS} from './game';
import {UNLOCK_ORDER,weaponUnlocked,trialAvailable} from './career';
function isolated(){const g=new Game(freshSave(),42);g.start();g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];Reflect.set(g,'nextSkyRaidAt',Infinity);Reflect.set(g,'nextPowerup',Infinity);Object.defineProperty(g,'spawnWave',{value:()=>{}});return g;}
test('each escaped group costs one heart; the third ends the run once, even with troops remaining',()=>{
 const g=isolated(),template=new Game(freshSave(),42).enemies[0];g.shotTimer=999;
 for(let heart=HEARTS-1;heart>0;heart--){
  g.enemies=Array.from({length:20},(_,i)=>({...template,id:900+heart*100+i,wave:100+heart,lane:-1 as const,x:-2.35,distance:-2,shooter:false}));
  g.events=[];g.update(.01);assert.equal(g.defense,heart);assert.equal(g.phase,'playing');assert.equal(g.soldiers,12);
  assert.ok(g.enemies.every(e=>e.escaped),'the whole group runs past');assert.equal(g.events.filter(e=>e.type==='heart').length,1,'one heart per group');
  for(let i=0;i<40;i++)g.update(.05);assert.equal(g.enemies.length,0,'escaped groups leave the field');assert.equal(g.soldiers,12);
 }
 g.enemies=Array.from({length:20},(_,i)=>({...template,id:900+i,wave:100,lane:-1 as const,x:-2.35,distance:-2,shooter:false}));g.events=[];
 g.update(.01);assert.equal(g.defense,0);assert.equal(g.soldiers,12);assert.equal(g.phase,'overrun');
 for(let i=0;i<200&&g.phase==='overrun';i++)g.update(.05);assert.equal(g.phase,'lost');
 assert.equal(g.events.filter(e=>e.type==='breach').length,1);assert.equal(g.events.filter(e=>e.type==='end').length,1);
 const runs=g.save.runs;g.update(.05);assert.equal(g.save.runs,runs);
 g.reset();assert.equal(g.defense,HEARTS);
});
test('special burst automatically uses earned charge on a target, freezes on pause, and resets',()=>{
 const g=isolated();assert.equal(g.activateAbility(),false);g.abilityCharge=100;
 g.update(.01);assert.equal(g.abilityActive,false,'hold charge while the lane is empty');
 g.powerups=[{id:100,lane:-1,distance:20,hp:50,maxHp:50,reward:'troops',collected:false}];g.update(.01);assert.equal(g.abilityActive,false,'hold charge for another lane');
 g.powerups[0].lane=g.lane;g.phase='paused';g.update(.01);assert.equal(g.abilityActive,false);g.phase='playing';g.bullets=[];g.update(.01);assert.equal(g.abilityActive,true);assert.equal(g.activateAbility(),false);assert.ok(g.bullets.length);assert.ok(g.bullets.every(b=>b.empowered));
 assert.ok(g.bullets.every(b=>(b.remainingHits??0)>=3));assert.ok(g.shotTimer<.22);assert.equal(g.abilityCharge,0);
 g.phase='paused';const time=g.elapsed;g.update(.05);assert.equal(g.elapsed,time);assert.equal(g.abilityActive,true);
 g.phase='playing';for(let i=0;i<101;i++)g.update(.05);assert.equal(g.abilityActive,false);g.reset();assert.equal(g.abilityCharge,0);assert.equal(g.abilityActive,false);
});
test('weapon progression persists, rejects locked purchases, gives one finite trial, then charges per run',()=>{
 const s=freshSave();s.coins=200;const g=new Game(s,42);assert.equal(g.start('grenade'),false);
 g.start();g.elapsed=29;g.finish();assert.equal(s.completedRuns,0);g.reset();g.start();g.elapsed=30;g.finish();assert.equal(s.completedRuns,1);
 assert.ok(weaponUnlocked(s,'grenade'));assert.equal(weaponUnlocked(s,'heavy'),false);assert.ok(trialAvailable(s,'grenade'));
 g.reset();const coins=s.coins;assert.ok(g.start('grenade',{trial:true}));assert.equal(s.coins,coins);assert.equal(g.activeWeapon,'grenade');
 g.elapsed=20;assert.equal(g.activeWeapon,undefined);assert.equal(trialAvailable(parseSave(JSON.stringify(s)),'grenade'),false);
 g.reset();assert.equal(g.start('grenade',{trial:true}),false);assert.ok(g.start('grenade'));assert.equal(s.coins,coins-90);
 const old=JSON.parse(JSON.stringify(s));delete old.completedRuns;delete old.weaponTrials;delete old.tutorialComplete;
 const migrated=parseSave(JSON.stringify(old));assert.ok(UNLOCK_ORDER.every(mode=>weaponUnlocked(migrated,mode)));assert.equal(migrated.tutorialComplete,true);
});
test('a declared encounter matches the actual threat and counter-weapon before crossing the portal',()=>{
 const g=new Game(freshSave(),42);g.start();g.enemies=[];g.formations.clear();g.gates=[];
 for(const encounter of ['swarm','giant','shooters'] as const){
  const weapon=encounter==='swarm'?'grenade':encounter==='giant'?'heavy':'piercing';
  g.gates=[{id:9,distance:g.playerDistance+25,passed:false,lucky:false,encounter,threatLane:-1,left:{op:'−',value:3,weapon},right:{op:'+',value:7}}];
  g.enemies=[];g.formations.clear();Reflect.get(g,'spawnWave').call(g);assert.equal(g.gates[0].deployed,true);assert.ok(g.enemies.every(e=>e.lane===-1));
  assert.ok(g.enemies.every(e=>e.distance>g.gates[0].distance));assert.equal(g.enemies.some(e=>e.boss),encounter==='giant');
  if(encounter==='shooters')assert.ok(g.enemies.some(e=>e.shooter));
 }
});
test('first-run sequence introduces recruits, a shootable grenade crate, a horde and a choice without forced deaths',()=>{
 const g=new Game(freshSave(),997);assert.ok(g.start(undefined,{guided:true}));assert.ok(g.tutorialActive);assert.equal(g.enemies.length,8);
 let recruits=false,crate=false,grenade=false,horde=false,choice=false,completed=false;
 for(let i=0;i<61*60&&g.phase==='playing';i++){
  const target=g.enemies.find(e=>!e.dead),box=g.powerups.find(p=>p.reward==='grenade'),gate=g.gates.find(p=>!p.passed);
  if(g.elapsed>=5&&g.elapsed<15&&gate)g.selectLane(-1);else if(box)g.selectLane(box.lane);else if(target)g.selectLane(target.lane);
  g.update(1/60);
  recruits ||=g.events.some(e=>e.type==='gate'&&e.gain===5);crate ||=!!box;grenade ||=g.activeWeapon==='grenade';horde ||=g.enemies.length>=30;choice ||=!!gate?.encounter;completed ||=g.events.some(e=>e.type==='tutorial');g.events=[];
 }
 assert.equal(g.phase,'playing');assert.ok(recruits&&crate&&grenade&&horde&&choice&&completed,JSON.stringify({recruits,crate,grenade,horde,choice,completed,elapsed:g.elapsed}));assert.equal(g.save.tutorialComplete,true);assert.equal(g.tutorialActive,false);
});
