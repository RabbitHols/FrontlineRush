import {mkdirSync,writeFileSync} from 'node:fs';
import {Game,freshSave,applyGate} from '../src/game';
export type Strategy='active'|'right'|'left';
export function steer(game:Game,strategy:Strategy='active'){
 const obstacle=game.obstacles.find(o=>!o.passed);
 if(obstacle&&obstacle.distance-game.playerDistance<7){
  if(obstacle.left.kind==='wall'){game.selectLane(1);return;}
  if(obstacle.right.kind==='wall'){game.selectLane(-1);return;}
  if(obstacle.left.kind==='open'){game.selectLane(-1);return;}
  if(obstacle.right.kind==='open'){game.selectLane(1);return;}
 }
 if(strategy==='right'){game.selectLane(1);return;}if(strategy==='left'){game.selectLane(-1);return;}
 // Defend the crossing before chasing a bonus in the other lane.
 const threat=game.enemies.filter(e=>!e.dead).sort((a,b)=>a.distance-b.distance)[0];
 if(threat&&threat.distance-game.playerDistance<15){game.selectLane(threat.lane);return;}
 const gate=game.gates.find(g=>!g.passed);
 if(gate&&gate.distance-game.playerDistance<5){const l=applyGate(game.soldiers,gate.left.op,gate.left.value),r=applyGate(game.soldiers,gate.right.op,gate.right.value);if(l!==r)game.selectLane(l>r?-1:1);return;}
 const target=game.enemies.find(e=>!e.dead&&e.distance>game.playerDistance);if(target)game.selectLane(target.lane);
}
export function run(game:Game,strategy:Strategy='active',limit=610){game.start();let maxArmy=game.soldiers;for(let i=0;i<60*limit&&game.phase==='playing';i++){steer(game,strategy);game.update(1/60);maxArmy=Math.max(maxArmy,game.soldiers);game.events=[];}return {targetSeconds:Math.round(game.director.targetDuration),maxArmy,pressureHits:game.stats.pressureHits,phase:game.phase,seconds:Math.round(game.elapsed),troops:game.soldiers,waves:game.wave,kills:game.kills,losses:game.stats.losses,enemyShots:game.stats.enemyShots,enemyHits:game.stats.enemyHits,skill:Math.round(game.director.performance.skill*100),near:game.stats.nearKills,mid:game.stats.midKills,far:game.stats.farKills};}
export function simulateEndless(){const rows=[];for(const strategy of ['active','right','left'] as const)for(let seed=1;seed<=40;seed++){const game=new Game(freshSave(),seed*997);rows.push({strategy,seed,...run(game,strategy),closeWaves:game.waveResults.filter(w=>w.troops>=4&&w.troops<=7).length});}return rows;}
if(process.argv[1]?.endsWith('balance.ts')){const json=JSON.stringify(simulateEndless(),null,2)+'\n';mkdirSync(new URL('../artifacts/',import.meta.url),{recursive:true});writeFileSync(new URL('../artifacts/endless-balance.json',import.meta.url),json);console.log(json);}
