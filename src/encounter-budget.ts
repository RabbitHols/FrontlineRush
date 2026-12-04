import {type SpawnForecast} from './spawn-forecast';
import {type WavePlan,clamp} from './director';
import {bulletDamage,FIRE_INTERVAL,PLAYER_SPEED} from './progression';
import {WEAPONS,type WeaponMode} from './weapons';

/** Size health budgets before spawning; never alter live enemies or cancel contacts. */
export function budgetEncounter(plan:WavePlan,army:number,power:number,weapon:WeaponMode|undefined,progress:number,accuracy:number,mixed:boolean,forecast?:SpawnForecast,pressure=1){
 const spec=weapon?WEAPONS[weapon]:undefined;
 // Price and tactical weapon benefits must not be cancelled by equal enemy HP scaling.
 const damage=bulletDamage(power,army)*army,interval=FIRE_INTERVAL;
 const speed=plan.kind==='giant'?plan.speed:Math.min(plan.speed,3.2+progress);
 const range=40;
 const window=Math.max(.6,Math.min(plan.gap,range)/(PLAYER_SPEED+speed)-(weapon==='grenade'?.8:.25));
 // Leave aim changes, crates and reloads some slack, especially with few survivors.
 const efficiency=clamp(accuracy,.4,.7)*(army<14?.65:.85);
 const recovery=forecast?clamp(1-forecast.recentLosses/Math.max(8,army)*.8,.55,1):1;
 const growth=forecast?clamp(army/forecast.targetArmy,.8,1.35):1;
 const supply=forecast?1+(forecast.bonusRatio-1)*.5:1;
 const obstruction=forecast?clamp(1-forecast.crateSeconds/window,.45,1):1;
 const budget=damage/interval*window*efficiency*(.55+.25*progress)*recovery*growth*supply*obstruction*pressure;
 // Increase bodies moderately when reachable reinforcements are ahead; HP remains budgeted.
 if(forecast&&plan.kind==='formation')plan.count=Math.min(180,plan.count+Math.floor(forecast.incomingAid*2));
 plan.speed=speed;
 if(plan.kind==='giant'){plan.hp=Math.max(.5,budget*.65);return 0;}
 if(weapon==='grenade'){
  const perBlast=Math.max(4,Math.ceil(army/4)),salvo=Math.min(5,Math.ceil(army/10));
  const killsPerSecond=perBlast*salvo/(spec?.interval??interval);
  // Tail rows add exposure, but a blast's casualty cap must also fit before contact.
  const rowTime=.75/(5*(PLAYER_SPEED+speed+5));
  const capacity=killsPerSecond*window*.45*recovery*obstruction/Math.max(.4,1-killsPerSecond*rowTime*.45);
  plan.count=Math.min(plan.count,Math.max(8,Math.floor(capacity)));
 }
 const bossShare=mixed?.2:0;
 plan.hp=Math.max(.015,budget*(1-bossShare)/plan.count);
 plan.shooters=Math.min(plan.shooters,army<14?1:2+Math.floor(progress));
 plan.fireInterval=Math.max(plan.fireInterval,2.4-progress*.4);
 return mixed?Math.max(.5,budget*bossShare):0;
}
