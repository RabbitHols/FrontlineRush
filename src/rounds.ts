import type {WeaponMode} from './weapons';
import {ARMY_CAP} from './progression';
/** Round strength is independent of purchases made during the run. */
export function roundSpec(round:number){
 const n=Math.max(1,round);
 return {groups:Math.min(8,5+Math.floor(n/3)),count:Math.min(65,13+3*(n-1)),hp:1.15*(1+.19*(n-1)),speed:Math.min(4,2.4+.12*(n-1)),shooters:Math.min(3,1+Math.floor(n/4)),boss:n%4===0};
}
export type RoundOffer={id:'recruits'|'power'|'weapon'|'guard';price:number;amount:number;weapon?:WeaponMode};
const arsenal:WeaponMode[]=['piercing','heavy','grenade','rapid','shotgun','sniper'];
export function roundOffers(round:number,army:number,current?:WeaponMode):RoundOffer[]{
 let weapon=arsenal[(round-1)%arsenal.length];if(weapon===current)weapon=arsenal[round%arsenal.length];
 return [army>=ARMY_CAP-5?{id:'guard',price:20+round*3,amount:3}:{id:'recruits',price:20+round*3,amount:Math.min(6+3*(round-1),ARMY_CAP-army)},
  {id:'power',price:24+round*4,amount:15},{id:'weapon',price:32+round*4,amount:1,weapon}];
}
/** Only spawn timing reacts to intensity. Existing units never change health. */
export function roundDelay(intensity:number,nearThreat:boolean,empty:boolean){
 if(nearThreat)return 1; // Recheck, rather than stacking a second unavoidable close group.
 if(empty)return intensity>.6?2.5:.65;
 return intensity>.6?7:4.5;
}
export function roundReward(round:number,kills:number){return 30+round*4+Math.min(12,Math.floor(kills/8));}
