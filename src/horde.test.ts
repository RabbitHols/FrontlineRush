import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave,GROW_HITS,TANK_SECONDS} from './game';
import {roundSpec} from './rounds';
import {BARRIER_GAP,BREAKOUT_GAP,HORDE_DENSITY,HORDE_LEAD} from './round-director';
import {ARMY_CAP} from './progression';

/** A round already at its finale: the next spawn is the caged horde. */
function finale(round=1){
 const g=new Game(freshSave(),42);g.start(undefined,{rounds:true});g.gates=[];g.round=round;
 Reflect.set(g,'roundNextAt',g.elapsed);Reflect.set(g,'roundHoldUntil',0);Reflect.set(g,'roundSupply',true);
 g.roundSpawned=roundSpec(round).groups-1;g.update(.01);g.events=[];return g;
}
const step=(g:Game,seconds:number,act?:()=>void)=>{for(let t=0;t<seconds&&g.phase==='playing';t+=1/30){act?.();g.update(1/30);}};

test('the finale cages a dense horde behind a barricade, with a recruit corridor in the other lane',()=>{
 const g=finale(),barricade=g.barricades[0];
 assert.ok(barricade);assert.ok(Math.abs(barricade.distance-g.playerDistance-BARRIER_GAP-HORDE_LEAD)<.5,'placed out in the fog');
 const horde=g.enemies.filter(e=>e.wave===barricade.waves[0]);
 assert.equal(horde.length,360,'the first finale has a full horde');assert.ok(horde.every(e=>e.caged&&e.lane===barricade.lane&&e.distance>barricade.distance));
 assert.ok(Math.abs((horde[0].weight??1)*HORDE_DENSITY-1)<.05,'rewards are divided across the larger horde');
 assert.ok(g.pickups.length>=8);assert.ok(g.pickups.every(p=>p.lane===-barricade.lane&&p.distance<barricade.distance-BREAKOUT_GAP));
 // Caged units only jostle in place and never shoot.
 const before=horde[0].distance;g.shotTimer=999;step(g,1);assert.ok(Math.abs(horde[0].distance-before)<.2);assert.equal(g.enemyBullets.length,0);
});

test('shooting the barricade releases the horde far away; ignoring it lets the horde break out up close',()=>{
 const shot=finale(),barricade=shot.barricades[0];shot.selectLane(barricade.lane);shot.x=shot.targetX;
 let opened:{gap:number;how?:string}|undefined;
 for(let t=0;t<20&&shot.phase==='playing'&&!opened;t+=1/30){shot.selectLane(barricade.lane);shot.update(1/30);const e=shot.events.find(e=>e.type==='barricade-break');if(e)opened={gap:barricade.distance-shot.playerDistance,how:e.text};shot.events=[];}
 assert.ok(opened);assert.equal(opened.how,'shot');assert.equal(shot.barricades.length,0);
 // Released by fire long before the breakout distance.
 assert.ok(opened.gap>BREAKOUT_GAP+6,`the squad broke through at range (${opened.gap.toFixed(1)})`);
 const wave=barricade.waves[0];assert.ok(shot.enemies.filter(e=>e.wave===wave&&!e.dead).every(e=>!e.caged));

 const greedy=finale(),cage=greedy.barricades[0],corridor=-cage.lane as -1|1;greedy.selectLane(corridor);greedy.x=greedy.targetX;
 const start=greedy.soldiers;let breakout:number|undefined;
 for(let t=0;t<20&&greedy.phase==='playing'&&breakout===undefined;t+=1/30){greedy.selectLane(corridor);greedy.update(1/30);if(greedy.events.some(e=>e.type==='barricade-break'&&e.text==='breakout'))breakout=cage.distance-greedy.playerDistance;greedy.events=[];}
 assert.ok(breakout!==undefined&&breakout<=BREAKOUT_GAP+.3,'the horde breaks out by itself');
 assert.ok(greedy.soldiers>start,'the corridor recruited troops');
});

test('the corridor adds troops only in its lane, and never past the cap',()=>{
 const g=finale(),lane=g.pickups[0].lane,first=g.pickups[0];
 g.selectLane(lane);g.x=g.targetX;g.shotTimer=999;const before=g.soldiers;
 g.distance=first.distance-g.offset+.01;g.update(.01);assert.equal(g.soldiers,before+first.value);assert.ok(g.events.some(e=>e.type==='pickup'));
 const other=finale(),pickup=other.pickups[0];other.selectLane(-pickup.lane as -1|1);other.x=other.targetX;other.shotTimer=999;const start=other.soldiers;
 other.distance=pickup.distance-other.offset+.01;other.update(.01);assert.equal(other.soldiers,start);
 const full=finale();full.soldiers=ARMY_CAP;full.troops.reset(ARMY_CAP);const p=full.pickups[0];full.selectLane(p.lane);full.x=full.targetX;full.shotTimer=999;
 full.distance=p.distance-full.offset+.01;full.update(.01);assert.equal(full.soldiers,ARMY_CAP);
});

test('dense crowds keep coins and charge per standard enemy, but every unit that reaches the squad takes a soldier',()=>{
 const g=finale(),wave=g.barricades[0].waves[0],units=g.enemies.filter(e=>e.wave===wave);
 const coins=g.runCoins,charge=g.abilityCharge,kill=Reflect.get(g,'killEnemy').bind(g) as (e:typeof units[0])=>void;
 for(const e of units.slice(0,HORDE_DENSITY*4))kill(e);
 assert.equal(g.runCoins-coins,4);assert.equal(g.abilityCharge-charge,4);assert.equal(g.kills,HORDE_DENSITY*4);
 // Crowd clash: one soldier per unit.
 const h=finale(),cage=h.barricades[0];Reflect.get(h,'releaseHorde').call(h,cage,true);h.shotTimer=999;
 const crowd=h.enemies.filter(e=>e.wave===cage.waves[0]).slice(0,HORDE_DENSITY);
 h.enemies=crowd;h.formations.clear();h.selectLane(cage.lane);h.x=h.targetX;const before=h.soldiers;
 for(const e of crowd){e.x=h.troops.center(h.x);e.distance=h.playerDistance+.1;}
 h.update(.01);assert.equal(before-h.soldiers,HORDE_DENSITY);
});

test('a growing gate rises by one every few hits and stops at its maximum',()=>{
 const g=new Game(freshSave(),3);g.start(undefined,{rounds:true});g.enemies=[];g.formations.clear();g.powerups=[];
 g.gates=[{id:50,distance:g.playerDistance+12,passed:false,lucky:false,left:{op:'+',value:1,grow:5},right:{op:'+',value:6}}];
 g.selectLane(-1);g.x=g.targetX;
 for(let i=0;i<GROW_HITS*2;i++)Reflect.get(g,'growGate').call(g,g.gates[0],-1,g.x);
 assert.equal(g.gates[0].left.value,3);
 for(let i=0;i<GROW_HITS*20;i++)Reflect.get(g,'growGate').call(g,g.gates[0],-1,g.x);
 assert.equal(g.gates[0].left.value,5);assert.equal(g.gates[0].right.value,6,'the other side never grows');
 // Real bullets: the squad shoots the gate when nothing else is in its lane.
 const h=new Game(freshSave(),3);h.start(undefined,{rounds:true});h.enemies=[];h.formations.clear();h.powerups=[];
 h.gates=[{id:51,distance:h.playerDistance+20,passed:false,lucky:false,left:{op:'+',value:1,grow:24},right:{op:'+',value:6}}];
 Reflect.set(h,'roundHoldUntil',Infinity);h.selectLane(-1);h.x=h.targetX;step(h,1.5);
 assert.ok(h.gates[0].left.value>1,'shots grew the gate');
});

test('the allied tank fires piercing shells for a limited time',()=>{
 const g=finale(3),crate=g.powerups.find(p=>p.reward==='tank');
 assert.ok(crate,'odd rounds offer a tank crate in the corridor lane');
 crate.hp=0;Reflect.get(g,'collectPowerup').call(g,crate);assert.equal(g.tankActive,true);
 const cage=g.barricades[0];g.selectLane(cage.lane);g.x=g.targetX;g.update(.05);
 assert.ok(g.bullets.some(b=>b.scale===1.8&&(b.remainingHits??1)>1),'a tank shell is in flight');
 g.elapsed+=TANK_SECONDS+.1;g.bullets=[];g.shotTimer=999;g.update(.05);assert.ok(!g.bullets.some(b=>b.scale===1.8));
});
