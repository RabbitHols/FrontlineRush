import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RoundDirector,roundSlots,roundTension,clearTarget,CHALLENGE_MIN,CHALLENGE_MAX,HORDE_DENSITY,CROWD_DENSITY,MAX_HORDE,referenceDps,engagementSeconds,RELEASE_GAP} from './round-director';
import {squadDps} from './progression';
const seeded=(seed:number)=>{let s=seed;return()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);};
const outcome={eta:4,seconds:3,contacts:0,army:36,heart:false,boost:1};
test('tension builds up, relaxes after the mid-round supply and peaks on the last group',()=>{
 for(const groups of [5,6,7,8]){
  const values=Array.from({length:groups},(_,i)=>roundTension(i,groups)),relax=Math.ceil(groups/2);
  assert.equal(Math.max(...values),values[groups-1]);assert.ok(values[0]<.5);
  assert.ok(values[relax]<values[relax-1],'relax dip after the supply gate');
 }
 // Sawtooth: a new round starts below the previous peak.
 for(let r=1;r<12;r++)assert.ok(clearTarget(roundTension(0,6),r+1)<clearTarget(roundTension(5,6),r));
});
test('round structure: showcase opening, horde finale, pincers and overpass later',()=>{
 assert.equal(roundSlots(1,5,seeded(1))[0].kind,'showcase');assert.equal(roundSlots(2,5,seeded(1))[0].kind,'swarm');
 for(const round of [1,2,4,5])assert.equal(roundSlots(round,6,seeded(1)).at(-1)!.kind,'horde');
 assert.equal(roundSlots(5,6,seeded(1)).at(-3)!.kind,'pincer');assert.ok(!roundSlots(1,5,seeded(1)).some(s=>s.kind==='pincer'));
 assert.equal(roundSlots(3,6,seeded(1)).at(-2)!.kind,'flank');assert.ok(!roundSlots(2,5,seeded(1)).some(s=>s.kind==='flank'));
 const d=new RoundDirector(seeded(2));const pincer=d.spec({kind:'pincer',tension:1},5,4,{army:40,power:0,lane:1});
 assert.equal(pincer.length,2);assert.notEqual(pincer[0].lane,pincer[1].lane);assert.ok(pincer[1].gap>pincer[0].gap);
 const giant=d.spec({kind:'giant',tension:1},4,5,{army:40,power:0,lane:1});assert.ok(giant[0].boss&&!giant[1].boss);assert.equal(giant[0].lane,giant[1].lane);
});
test('budgets follow the squad: small squads get easier groups, but recruiting still pays off',()=>{
 const spec=(army:number)=>new RoundDirector(seeded(3)).spec({kind:'line',tension:.6},3,1,{army,power:0,lane:1})[0];
 const small=spec(12),large=spec(50);
 assert.ok(small.budget<large.budget);
 // Kill time relative to the squad's own fire power is shorter for the larger squad.
 assert.ok(large.budget/squadDps(0,50)<small.budget/squadDps(0,12)*.97,'a larger squad still clears faster');
 assert.ok(spec(36).hp>0&&spec(36).count>=10);
});
test('adaptation is asymmetric, bounded and blind to run purchases',()=>{
 const d=new RoundDirector(seeded(4)),start=d.challenge;
 d.observe({...outcome,heart:true});assert.ok(d.challenge<=start*.75+1e-9,'a lost heart eases quickly');
 const eased=d.challenge;d.observe({...outcome,seconds:1});assert.ok(d.challenge>eased&&d.challenge<eased*1.05,'clean wins harden slowly');
 for(let i=0;i<200;i++)d.observe({...outcome,seconds:.2});assert.equal(d.challenge,CHALLENGE_MAX);
 for(let i=0;i<200;i++)d.observe({...outcome,heart:true});assert.equal(d.challenge,CHALLENGE_MIN);
 // The same clear with a ×2 purchase counts as the same base performance.
 const a=new RoundDirector(seeded(5)),b=new RoundDirector(seeded(5));
 a.observe({...outcome,seconds:2,boost:1});b.observe({...outcome,seconds:1,boost:2});assert.equal(a.challenge,b.challenge);
 assert.ok(new RoundDirector(seeded(6),3).challenge<new RoundDirector(seeded(6),0).challenge,'loss streaks start easier');
});
test('after a lost heart the next group is calmer and arrives in the lane the player holds',()=>{
 for(const lane of [-1,1] as const){
  const d=new RoundDirector(seeded(7));d.spec({kind:'line',tension:.5},2,0,{army:30,power:0,lane:-lane as -1|1});
  d.observe({...outcome,heart:true});
  const next=d.spec({kind:'line',tension:1},2,3,{army:30,power:0,lane})[0];
  assert.equal(next.lane,lane);assert.ok(next.tension<=.45);
 }
});
test('lane choice alternates but never repeats the same lane more than twice',()=>{
 const d=new RoundDirector(seeded(8));let last:number|undefined,run=0;
 for(let i=0;i<200;i++){const lane=d.spec({kind:'line',tension:.5},3,i+1,{army:30,power:0,lane:1})[0].lane;run=lane===last?run+1:1;last=lane;assert.ok(run<=2);}
});


test('finales triple the crowd while retaining health budgets and aggregate rewards',()=>{
 for(const round of [1,2,6,13,30])for(const army of [1,12,36,999]){
  const d=new RoundDirector(seeded(40)),h=d.spec({kind:'horde',tension:1},round,4,{army,power:0,lane:1})[0];
  const base=Math.min(100,24+6*round),oldCount=base*CROWD_DENSITY;
  assert.equal(h.count,Math.min(MAX_HORDE,base*HORDE_DENSITY));
  assert.equal(h.count,oldCount*3);
  assert.ok(Math.abs(h.weight*h.count-base)<1e-8,'same coins and ability charge for the whole horde');
  assert.ok(Math.abs(h.hp*h.count-Math.max(oldCount*.04,h.budget))<1e-8,'including the old minimum-health floor');
  const expected=referenceDps(0,army,round)*d.challenge*engagementSeconds(RELEASE_GAP,h.speed)*clearTarget(1,round)*(round>=2&&round%2===0?.85:1.1);
  assert.ok(Math.abs(h.budget-expected)<1e-8);
 }
});
