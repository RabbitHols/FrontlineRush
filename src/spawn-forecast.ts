import {squadRhythm} from './squad-rhythm';
import {clamp,type WavePlan} from './director';
import {ARMY_CAP,PLAYER_SPEED,FIRE_INTERVAL,bulletDamage,type Lane} from './progression';
import {WEAPONS,type WeaponMode,type GateChoice} from './weapons';
export type SpawnContext={
 army:number;readyArmy:number;power:number;runWeapon?:WeaponMode;weapon?:WeaponMode;weaponRemaining:number;
 giantRemaining:number;elapsed:number;distance:number;progress:number;accuracy:number;recentLosses:number;
 gates:readonly {distance:number;passed:boolean;left:GateChoice;right:GateChoice}[];
 powerups:readonly {distance:number;lane:Lane;hp:number;collected:boolean;reward:'troops'|'heavy'|'giant'|'grenade'|'tank'}[];
};
export type SpawnForecast={army:number;expectedArmy:number;horizon:number;baseDps:number;expectedDps:number;bonusRatio:number;crateSeconds:number;incomingAid:number;recentLosses:number;progress:number;targetArmy:number};
export function weaponDps(army:number,power:number,weapon?:WeaponMode){
 const spec=weapon?WEAPONS[weapon]:undefined;
 return army*bulletDamage(power,army)*(spec?.damage??1)/(spec?.interval??FIRE_INTERVAL);
}
/** Only forecast reachable rewards. Unchosen bonuses get partial credit, never assumed ownership. */
export function forecastSpawn(plan:WavePlan,state:SpawnContext):SpawnForecast{
 const horizon=Math.max(.5,plan.gap/(PLAYER_SPEED+plan.speed));
 const baseDps=weaponDps(state.army,state.power,state.runWeapon);
 let totalDps=0,totalArmy=0,crateSeconds=0,incomingAid=0;
 const rewards:{at:number;troops:number;weapon?:WeaponMode;giant?:boolean;duration:number;confidence:number}[]=[];
 for(const gate of state.gates){
  const at=(gate.distance-state.distance)/PLAYER_SPEED;if(gate.passed||at<0||at>horizon)continue;
  const choice=plan.lane===-1?gate.left:gate.right;
  if(choice.weapon){
   if(state.army>choice.value)rewards.push({at,troops:-choice.value,weapon:choice.weapon,duration:20,confidence:.45});
  }else{
   const after=clamp(choice.op==='×'?state.army*choice.value:choice.op==='+'?state.army+choice.value:state.army-choice.value,1,ARMY_CAP);
   rewards.push({at:at+1.2,troops:after-state.army,duration:Infinity,confidence:.55});
  }
 }
 for(const crate of state.powerups){
  const gap=crate.distance-state.distance;if(crate.collected||crate.lane!==plan.lane||gap<0||gap>plan.gap)continue;
  // Locked crates consume fire which otherwise reaches the enemy.
  const work=crate.hp/(4*Math.max(.1,baseDps));crateSeconds+=Math.min(horizon,work);
  const at=gap/PLAYER_SPEED;
  if(at>horizon||work+.35>at)continue;
  rewards.push({at:at+(crate.reward==='troops'?1.2:0),troops:crate.reward==='troops'?5:0,weapon:crate.reward==='heavy'||crate.reward==='grenade'?crate.reward:undefined,giant:crate.reward==='giant',duration:crate.reward==='heavy'?8:20,confidence:crate.hp>0?.4:.7});
 }
 const steps=Math.max(1,Math.ceil(horizon/.25));
 for(let i=0;i<steps;i++){
  const t=(i+.5)*horizon/steps;
  let army=state.readyArmy+(state.army-state.readyArmy)*Math.min(1,t/1.5);
  for(const reward of rewards)if(t>=reward.at)army+=reward.troops*reward.confidence;
  army=clamp(army,1,ARMY_CAP);totalArmy+=army;
  let dps=weaponDps(army,state.power,t<state.weaponRemaining?state.weapon:state.runWeapon);
  for(const reward of rewards)if(t>=reward.at&&t<reward.at+reward.duration){
   if(reward.weapon)dps+=(weaponDps(army,state.power,reward.weapon)-dps)*reward.confidence;
   if(reward.giant)dps+=bulletDamage(state.power,army)*army*.6/.08*reward.confidence;
  }
  if(t<state.giantRemaining)dps+=bulletDamage(state.power,army)*army*.6/.08;
  totalDps+=dps;
 }
 for(const reward of rewards)if(reward.at<horizon)incomingAid+=Math.max(0,reward.troops)*reward.confidence;
 const expectedArmy=totalArmy/steps,expectedDps=totalDps/steps;
 return {army:state.army,expectedArmy,horizon,baseDps,expectedDps,bonusRatio:clamp(expectedDps/Math.max(.1,baseDps),.4,1.65),crateSeconds:Math.min(horizon*.6,crateSeconds),incomingAid,recentLosses:state.recentLosses,progress:state.progress,targetArmy:squadRhythm(state.elapsed).targetArmy};
}
