import {writeFileSync} from 'node:fs';
import {Game,freshSave,applyGate} from '../src/game';
import {WEAPON_MODES,type WeaponMode} from '../src/weapons';
export function steer(g:Game){
 const threat=g.enemies.filter(e=>!e.dead&&!e.entry).sort((a,b)=>a.distance-b.distance)[0];
 const gate=g.gates.find(p=>!p.passed&&p.distance-g.playerDistance<9);
 const crate=g.powerups.find(p=>!p.collected&&p.distance>g.playerDistance&&p.distance-g.playerDistance<23);
 if(threat&&threat.distance-g.playerDistance<20)g.selectLane(threat.lane);
 else if(gate){const value=(c:typeof gate.left)=>c.weapon?g.soldiers- c.value:applyGate(g.soldiers,c.op,c.value);g.selectLane(value(gate.left)>value(gate.right)?-1:1);}
 else if(crate)g.selectLane(crate.lane);
 else if(threat)g.selectLane(threat.lane);
}
const rows=[];
for(const weapon of [undefined,...WEAPON_MODES] as (WeaponMode|undefined)[])for(const seed of [997,1994]){
 const g=new Game({...freshSave(),coins:1000,completedRuns:6},seed);g.start(weapon,{choreographed:true,guided:true});
 let empty=0,maxEmpty=0,doubleLane=0,cap=0,high=0,sum=0,min=50,max=0,lastLoss=0,lossEpisodes=0;const timeline=[];
 for(let tick=0;tick<60*240&&g.phase==='playing';tick++){
  steer(g);g.update(1/60);g.events=[];
  const visible=g.enemies.filter(e=>!e.dead&&e.distance>g.playerDistance&&e.distance-g.playerDistance<65);
  empty=visible.length?0:empty+1/60;maxEmpty=Math.max(maxEmpty,empty);if(new Set(visible.map(e=>e.lane)).size===2)doubleLane+=1/60;sum+=g.soldiers;min=Math.min(min,g.soldiers);max=Math.max(max,g.soldiers);if(g.soldiers===50)cap+=1/60;if(g.soldiers>=45)high+=1/60;
  if(g.stats.losses>lastLoss){if(tick/60-lastLoss>2)lossEpisodes++;lastLoss=g.stats.losses;}
  if(tick%600===0)timeline.push([Math.round(g.elapsed),g.soldiers,g.defense]);
 }
 rows.push({weapon:weapon??'base',seed,time:Math.round(g.elapsed),phase:g.phase,maxEmptySeconds:Number(maxEmpty.toFixed(3)),twoLaneSeconds:Math.round(doubleLane),capSeconds:Math.round(cap),highSeconds:Math.round(high),mean:Math.round(sum/Math.max(1,g.elapsed*60)),min,max,losses:g.stats.losses,defense:g.defense,timeline,encounters:g.encounterHistory.map(e=>({at:Math.round(e.at),kind:e.kind,army:e.army}))});
}
writeFileSync('artifacts/encounter-sequence-sim.json',JSON.stringify(rows,null,2));console.log(JSON.stringify(rows));
