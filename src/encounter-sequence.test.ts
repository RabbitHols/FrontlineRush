import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave} from './game';
import {OPENING,planClash,predictClash,entryPose} from './encounter-sequence';
function isolated(){
 const g=new Game(freshSave(),997);g.start(undefined,{choreographed:true});g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];
 Reflect.set(g,'stagedGroups',[]);Reflect.set(g,'openingStep',6);Reflect.set(g,'nextEncounterAt',Infinity);Reflect.set(g,'nextPreviewAt',Infinity);Reflect.set(g,'supplyAt',0);g.elapsed=60;g.shotTimer=999;
 return g;
}
test('clash forecast responds to exposure and falling squad strength',()=>{
 const input={army:35,power:0,count:60,gap:26,speed:3.2,accuracy:.65,burstSeconds:0};
 const plan=planClash(input,9);assert.ok(Math.abs(plan.losses-9)<=2);
 assert.ok(predictClash({...input,hp:plan.hp,gap:45}).losses<plan.losses);
 assert.ok(predictClash({...input,hp:plan.hp,army:20}).survivors<plan.survivors);
});
test('two-lane attack arrives in staggered groups and keeps the five-column limit',()=>{
 const g=isolated();Reflect.get(g,'scheduleEncounter').call(g,'pincer');g.update(.01);
 assert.equal(new Set(g.enemies.map(e=>e.lane)).size,2);
 const groups=[...g.formations.values()];assert.ok(Math.abs(groups[0].distance-groups[1].distance)>20);assert.ok(groups.every(f=>f.columns<=5));
});
test('overpass enemies are visible but protected until landing, then become ordinary targets',()=>{
 const g=isolated();Reflect.get(g,'scheduleEncounter').call(g,'overpass');g.update(.01);
 const elevated=g.enemies.find(e=>e.entry)!;assert.ok(elevated);assert.equal(g.bridges.length,1);
 const entry={...elevated.entry!},hp=g.formations.get(elevated.wave)!.hp;
 assert.equal(entryPose(entry,g.elapsed,elevated.lane,elevated.slotX).y,5.5);
 g.bullets=[{id:999,x:elevated.x,distance:elevated.distance-1,lane:elevated.lane,damage:10000,dead:false}];g.update(.05);
 assert.equal(g.formations.get(elevated.wave)!.hp,hp);
 Reflect.get(g,'explode').call(g,{id:1000,x:elevated.x,distance:elevated.distance,lane:elevated.lane,damage:10000,dead:false});
 assert.equal(g.formations.get(elevated.wave)!.hp,hp);
 g.phase='paused';const time=g.elapsed;g.update(.05);assert.equal(g.elapsed,time);assert.ok(elevated.entry);
 g.phase='playing';g.elapsed=entry.lands;g.update(.01);assert.equal(elevated.entry,undefined);
 const protectedBodies=g.enemies.filter(e=>e.wave===elevated.wave&&e.entry);
 Reflect.get(g,'damageFormation').call(g,elevated,10000);
 assert.equal(elevated.dead,true);assert.ok(protectedBodies.every(e=>!e.dead));
 assert.ok(g.formations.get(elevated.wave)!.hp>=protectedBodies.length*g.formations.get(elevated.wave)!.unitHp);
 g.reset();assert.equal(g.bridges.length,0);assert.equal(g.encounterHistory.length,0);
});
test('opening choreography has all six beats and does not hold a defending squad at the cap',()=>{
 for(const weapon of [undefined,'grenade','shotgun'] as const){
  const g=new Game({...freshSave(),coins:1000,completedRuns:6},997);g.start(weapon,{choreographed:true,guided:true});let capped=0;
  for(let i=0;i<120*60&&g.phase==='playing';i++){
   const threat=g.enemies.filter(e=>!e.dead&&!e.entry).sort((a,b)=>a.distance-b.distance)[0];
   const gate=g.gates.find(p=>!p.passed&&p.distance-g.playerDistance<9),crate=g.powerups.find(p=>!p.collected&&p.distance>g.playerDistance&&p.distance-g.playerDistance<23);
   const ammo=g.ammoPickups.find(p=>!p.taken&&p.distance-g.playerDistance>0&&p.distance-g.playerDistance<14);
   if(ammo&&g.ammo<=90)g.selectLane(ammo.lane);else if(threat&&threat.distance-g.playerDistance<20)g.selectLane(threat.lane);else if(gate)g.selectLane(-1);else if(crate)g.selectLane(crate.lane);else if(threat)g.selectLane(threat.lane);
   g.update(1/60);g.events=[];if(g.soldiers===50)capped+=1/60;
  }
  assert.equal(g.phase,'playing',weapon);assert.deepEqual(g.encounterHistory.slice(0,6).map(e=>e.kind),OPENING.map(e=>e.kind));assert.ok(g.stats.losses>=5,weapon);assert.ok(capped<18,weapon);assert.ok(g.save.tutorialComplete);
 }
});

test('a squad starting at fifty leaves the cap during the opening without hidden removals',()=>{
 const g=new Game({...freshSave(),army:13,power:2},997);g.start(undefined,{choreographed:true});let cap=0;
 for(let tick=0;tick<40*60&&g.phase==='playing';tick++){
  const target=g.enemies.filter(e=>!e.dead&&!e.entry).sort((a,b)=>a.distance-b.distance)[0];if(target)g.selectLane(target.lane);
  g.update(1/60);g.events=[];if(g.soldiers===50)cap+=1/60;
 }
 assert.equal(g.phase,'playing');assert.ok(cap<30);assert.ok(g.soldiers<50);assert.ok(g.stats.contacts+g.stats.enemyHits>0);
});
test('bounded encounter history does not turn every later encounter into a giant wave',()=>{
 const g=isolated();g.elapsed=600;g.soldiers=30;Reflect.set(g,'encounterSerial',24);
 g.encounterHistory=Array.from({length:24},()=>({at:0,kind:'build' as const,army:30,waves:[],predictedLoss:0}));
 Reflect.get(g,'scheduleEncounter').call(g,'build');assert.equal(g.encounterHistory.length,24);
 assert.equal(Reflect.get(g,'stagedGroups').some((p:{boss?:boolean})=>p.boss),false);
});

test('endless keeps full-size giants and the three-minute allied-giant cooldown',()=>{
 const g=isolated();g.soldiers=30;g.elapsed=180;Reflect.set(g,'encounterSerial',3);
 Reflect.get(g,'scheduleEncounter').call(g,'overpass');
 assert.equal(g.powerups.filter(p=>p.reward==='giant').length,1);
 g.elapsed=184;g.update(.01);const giant=g.enemies.find(e=>e.boss);assert.ok(giant);assert.equal(giant.scale,2.6);
 g.elapsed=250;Reflect.set(g,'encounterSerial',7);Reflect.get(g,'scheduleEncounter').call(g,'overpass');assert.equal(g.powerups.filter(p=>p.reward==='giant').length,1);
});

test('approach groups populate both lanes, freeze on pause and do not postpone scripted beats',()=>{
 const g=new Game(freshSave(),997);g.start(undefined,{choreographed:true});g.enemies=[];g.formations.clear();Reflect.set(g,'stagedGroups',[]);g.update(.01);
 assert.equal(new Set(g.enemies.map(e=>e.lane)).size,2);assert.equal([...g.formations.values()].filter(f=>f.ambient).length,2);
 const count=g.enemies.length,positions=g.enemies.map(e=>e.distance);g.phase='paused';g.update(.05);assert.equal(g.enemies.length,count);assert.deepEqual(g.enemies.map(e=>e.distance),positions);
 g.phase='playing';g.elapsed=20;g.update(.01);assert.ok(g.encounterHistory.some(e=>e.kind==='pincer'));
 g.reset();assert.equal([...g.formations.values()].some(f=>f.ambient),false);
});
test('a normal defending run has no empty battlefield lasting one second',()=>{
 const g=new Game(freshSave(),997);g.start(undefined,{choreographed:true});let empty=0,longest=0,both=0;
 for(let tick=0;tick<120*60&&g.phase==='playing';tick++){
  const e=g.enemies.filter(e=>!e.dead&&!e.entry).sort((a,b)=>a.distance-b.distance)[0];if(e)g.selectLane(e.lane);
  g.update(1/60);g.events=[];
  const visible=g.enemies.filter(e=>!e.dead&&e.distance>g.playerDistance&&e.distance-g.playerDistance<65);
  empty=visible.length?0:empty+1/60;longest=Math.max(longest,empty);if(new Set(visible.map(e=>e.lane)).size===2)both++;
 }
 assert.ok(longest<1,`empty for ${longest}s`);assert.ok(both>120,'formations frequently approach in both lanes');
});
