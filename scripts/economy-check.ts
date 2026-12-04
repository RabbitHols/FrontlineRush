import {Game,freshSave} from '../src/game';
import {run} from './balance';
import {WEAPON_MODES,RUN_WEAPON_COST} from '../src/weapons';
const rows=[];
for(const mode of [undefined,...WEAPON_MODES]){
 for(const seed of [997,1994,2991]){
  const save={...freshSave(),completedRuns:6,tutorialComplete:true};save.coins=1000;const g=new Game(save,seed);g.start(mode);const result=run(g);
  rows.push({weapon:mode??'base',seconds:result.seconds,kills:result.kills,earned:g.earned,net:g.earned-(mode?RUN_WEAPON_COST[mode]:0)});
 }
}
console.log(JSON.stringify(rows,null,2));
