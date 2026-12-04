import {writeFileSync} from 'node:fs';
import {Game,freshSave,applyGate} from '../src/game';
const rows=[];
for(const weapon of [undefined,'grenade'] as const)for(let seed=1;seed<=6;seed++){
 const s={...freshSave(),completedRuns:6,tutorialComplete:true};s.coins=1000;const g=new Game(s,seed*997);g.start(weapon);
 let total=0,crowded=0,max=0,steps=0,giants=0;
 for(;steps<60*180&&g.phase==='playing';steps++){
  const nearest=g.enemies.filter(e=>!e.dead).sort((a,b)=>a.distance-b.distance)[0];
  const gate=g.gates.find(p=>!p.passed&&p.distance-g.playerDistance<5);
  if(nearest&&nearest.distance-g.playerDistance<15)g.selectLane(nearest.lane);
  else if(gate){const value=(c:typeof gate.left)=>c.weapon?g.soldiers-c.value:applyGate(g.soldiers,c.op,c.value);g.selectLane(value(gate.left)>value(gate.right)?-1:1);}
  else if(nearest)g.selectLane(nearest.lane);
  g.update(1/60);total+=g.soldiers;max=Math.max(max,g.soldiers);if(g.soldiers>=40)crowded++;if(g.giantActive)giants++;g.events=[];
 }
 rows.push({weapon:weapon??'base',seed,seconds:Math.round(g.elapsed),meanArmy:+(total/steps).toFixed(1),maxArmy:max,share40:+(crowded/steps).toFixed(3),giantSeconds:+(giants/60).toFixed(1),kills:g.kills});
}
const result=JSON.stringify(rows,null,2);if(process.argv[2])writeFileSync(process.argv[2],result);console.log(result);
