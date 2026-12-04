import {rangedDamage} from './projectiles';
import {PLAYER_SPEED,squadDps,type Lane} from './progression';
import {WEAPONS,type WeaponMode} from './weapons';
export type Pattern='build'|'pincer'|'overpass'|'recover'|'siege';
export const OPENING:readonly {at:number;kind:Pattern}[]=[
 {at:0,kind:'build'},{at:20,kind:'pincer'},{at:40,kind:'recover'},
 {at:60,kind:'overpass'},{at:82,kind:'recover'},{at:100,kind:'siege'},
];
export type ClashInput={army:number;power:number;weapon?:WeaponMode;count:number;gap:number;speed:number;hp:number;accuracy:number;burstSeconds:number;};
/** Small forward model: casualties reduce firepower; rear ranks arrive progressively. */
export function predictClash(input:ClashInput){
 let army=input.army,health=input.count*input.hp,killed=0,contacts=0;
 const closing=PLAYER_SPEED+input.speed,frontTime=input.gap/closing;
 const spec=input.weapon?WEAPONS[input.weapon]:undefined;
 const penetration=spec?Array.from({length:spec.targets},(_,i)=>spec.retention**i).reduce((a,b)=>a+b,0):1;
 for(let t=0;t<frontTime+input.count*.75/(5*closing)+1&&army>0&&health>0;t+=.05){
  const burst=t<input.burstSeconds;
  const attenuation=rangedDamage(1,Math.max(0,input.gap-closing*t),spec?.range??40);
  const dps=attenuation*squadDps(input.power,army)*(spec?spec.damage*.22/spec.interval:1)*penetration*input.accuracy*(burst?2.1:1);
  const cap=spec===WEAPONS.grenade?Math.max(4,Math.ceil(army/4))*Math.min(5,Math.ceil(army/10))/spec.interval*input.hp:Infinity;
  const before=Math.ceil(health/input.hp);health=Math.max(0,health-Math.min(dps,cap)*.05);killed+=before-Math.ceil(health/input.hp);
  const arrived=t<frontTime?0:Math.min(input.count,5*(1+Math.floor((t-frontTime)*closing/.75)));
  const hits=Math.min(Math.ceil(health/input.hp),Math.max(0,arrived-killed-contacts),army);
  contacts+=hits;army-=hits;health=Math.max(0,health-hits*input.hp);
 }
 return {survivors:army,losses:contacts,kills:killed};
}
export function planClash(input:Omit<ClashInput,'hp'>,wantedLoss:number){
 let low=.25,high=Math.max(24,squadDps(input.power,input.army)*10/input.count);
 for(let i=0;i<14;i++){const hp=(low+high)/2;if(predictClash({...input,hp}).losses<wantedLoss)low=hp;else high=hp;}
 const hp=(low+high)/2;return {hp,...predictClash({...input,hp})};
}
export type Entry={bridgeId:number;starts:number;lands:number;from:number;distance:number};
export type Bridge={id:number;distance:number;lane:Lane;until:number};
export function entryPose(entry:Entry,elapsed:number,lane:Lane,slotX:number){
 const fall=.75,runEnd=entry.lands-fall;
 const run=Math.max(0,Math.min(1,(elapsed-entry.starts)/Math.max(.1,runEnd-entry.starts)));
 const dropping=Math.max(0,Math.min(1,(elapsed-runEnd)/fall));
 return {x:entry.from+(lane*2.35+slotX-entry.from)*run,y:5.5*(1-dropping*dropping),heading:run<1?(entry.from<0?-Math.PI/2:Math.PI/2):0};
}
