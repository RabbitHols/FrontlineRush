import {writeFileSync} from 'node:fs';
import {Game,freshSave} from '../src/game';
// Importing the steering helper must not run the full simulation.
const rows=[];
for(const weapon of [undefined,'grenade','rapid','heavy'] as const){
 const g=new Game({...freshSave(),army:13,power:2,coins:1000,completedRuns:6},997);g.start(weapon,{choreographed:true});let cap=0,sum=0;const timeline=[];
 for(let tick=0;tick<120*60&&g.phase==='playing';tick++){
  const e=g.enemies.filter(e=>!e.dead&&!e.entry).sort((a,b)=>a.distance-b.distance)[0],gate=g.gates.find(p=>!p.passed&&p.distance-g.playerDistance<8),crate=g.powerups.find(p=>!p.collected&&p.distance-g.playerDistance>0&&p.distance-g.playerDistance<23);
  if(e&&e.distance-g.playerDistance<20)g.selectLane(e.lane);else if(gate)g.selectLane(-1);else if(crate)g.selectLane(crate.lane);else if(e)g.selectLane(e.lane);
  g.update(1/60);g.events=[];if(g.soldiers===50)cap+=1/60;sum+=g.soldiers;if(tick%600===0)timeline.push([Math.round(g.elapsed),g.soldiers]);
 }
 rows.push({weapon:weapon??'base',seconds:Math.round(g.elapsed),phase:g.phase,cap:Math.round(cap),mean:Math.round(sum/(g.elapsed*60)),losses:g.stats.losses,timeline});
}
writeFileSync('artifacts/sequence-high-army.json',JSON.stringify(rows,null,2));console.log(JSON.stringify(rows));
