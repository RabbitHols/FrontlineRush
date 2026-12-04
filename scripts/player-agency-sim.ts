import {writeFileSync} from 'node:fs';
import {Game,freshSave,applyGate} from '../src/game';
import {type WeaponMode} from '../src/weapons';
const results=[];
for(const strategy of ['idle','defend','burst','guided'] as const)for(let seed=1;seed<=4;seed++){
 const s={...freshSave(),coins:1000,completedRuns:6,tutorialComplete:strategy!=='guided'};
 const g=new Game(s,seed*997);g.start(undefined,{guided:strategy==='guided'});let uses=0;
 for(let tick=0;tick<60*900&&g.phase==='playing';tick++){
  if(strategy!=='idle'){
   const nearest=g.enemies.filter(e=>!e.dead).sort((a,b)=>a.distance-b.distance)[0];
   const gate=g.gates.find(p=>!p.passed&&p.distance-g.playerDistance<8),crate=g.powerups.find(p=>!p.collected&&p.distance>g.playerDistance&&p.distance-g.playerDistance<20);
   const drop=g.skyRaiders[0];
   if(drop)g.selectLane(drop.lane===1?-1:1);
   else if(nearest&&nearest.distance-g.playerDistance<14)g.selectLane(nearest.lane);
   else if(g.tutorialActive&&g.elapsed>=5&&g.elapsed<15)g.selectLane(-1);
   else if(crate)g.selectLane(crate.lane);
   else if(gate){const value=(c:typeof gate.left)=>c.weapon?(g.soldiers>=18?g.soldiers+9:0):applyGate(g.soldiers,c.op,c.value);g.selectLane(value(gate.left)>value(gate.right)?-1:1);}
   else if(nearest)g.selectLane(nearest.lane);
   if((strategy==='burst'||strategy==='guided')&&nearest&&nearest.distance-g.playerDistance<28&&g.activateAbility())uses++;
  }
  g.update(1/60);g.events=[];
 }
 results.push({strategy,seed,seconds:Math.round(g.elapsed),peak:Math.round(g.director.targetDuration),phase:g.phase,army:g.soldiers,defense:g.defense,kills:g.kills,losses:g.stats.losses,bursts:uses,reason:g.endReason,coins:g.earned});
}
writeFileSync('artifacts/player-agency-sim.json',JSON.stringify(results,null,2));
console.log(JSON.stringify(results));
