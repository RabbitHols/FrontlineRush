import {WEAPON_MODES,type WeaponMode} from '../src/weapons';
import {writeFileSync} from 'node:fs';
import {Game,freshSave,applyGate} from '../src/game';
const rows=[];
const modes:(WeaponMode|undefined)[]=process.argv[4]==='all'?[undefined,...WEAPON_MODES]:[undefined,'grenade'];
for(const weapon of modes)for(let seed=1;seed<=Number(process.argv[3]??6);seed++){
 const s={...freshSave(),completedRuns:6,tutorialComplete:true};s.coins=1000;const g=new Game(s,seed*997);g.start(weapon);
 let total=0,crowded=0,max=0,steps=0,giants=0,peak=g.soldiers,trough=g.soldiers,falling=false,swings=0;let middleMin=50,middleMax=0;
 for(;steps<60*610&&g.phase==='playing';steps++){
  const nearest=g.enemies.filter(e=>!e.dead).sort((a,b)=>a.distance-b.distance)[0];
  const gate=g.gates.find(p=>!p.passed&&p.distance-g.playerDistance<5);
  if(nearest&&nearest.distance-g.playerDistance<15)g.selectLane(nearest.lane);
  else if(gate){const value=(c:typeof gate.left)=>c.weapon?g.soldiers-c.value:applyGate(g.soldiers,c.op,c.value);g.selectLane(value(gate.left)>value(gate.right)?-1:1);}
  else if(nearest)g.selectLane(nearest.lane);
  g.update(1/60);
  if(!falling){peak=Math.max(peak,g.soldiers);if(peak-g.soldiers>=6){falling=true;trough=g.soldiers;}}
  else{trough=Math.min(trough,g.soldiers);if(g.soldiers-trough>=6){swings++;falling=false;peak=g.soldiers;}}
  if(g.elapsed>30&&g.elapsed<g.director.targetDuration-15){middleMin=Math.min(middleMin,g.soldiers);middleMax=Math.max(middleMax,g.soldiers);}
  total+=g.soldiers;max=Math.max(max,g.soldiers);if(g.soldiers>=40)crowded++;if(g.giantActive)giants++;g.events=[];
 }
 rows.push({weapon:weapon??'base',seed,target:+g.director.targetDuration.toFixed(1),seconds:+g.elapsed.toFixed(1),reason:g.endReason||'combat',meanArmy:+(total/steps).toFixed(1),maxArmy:max,share40:+(crowded/steps).toFixed(3),giantSeconds:+(giants/60).toFixed(1),kills:g.kills,losses:g.stats.losses,swings,middleMin,middleMax,skyRaids:g.skyRaids});
}
const result=JSON.stringify(rows,null,2);if(process.argv[2])writeFileSync(process.argv[2],result);console.log(result);
