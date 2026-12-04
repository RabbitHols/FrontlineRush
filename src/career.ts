import {RUN_WEAPON_COST,WEAPON_MODES,type WeaponMode} from './weapons';
export const UNLOCK_ORDER:WeaponMode[]=['grenade','rapid','heavy','piercing','shotgun','sniper'];
export const TRIAL_SECONDS=20;
export type Career={completedRuns:number;weaponTrials:WeaponMode[]};
export function weaponUnlocked(career:Career,mode:WeaponMode){return career.completedRuns>=UNLOCK_ORDER.indexOf(mode)+1;}
export function trialAvailable(career:Career,mode:WeaponMode){return weaponUnlocked(career,mode)&&!career.weaponTrials.includes(mode);}
export function nextWeapon(career:Career){return UNLOCK_ORDER.find(mode=>!weaponUnlocked(career,mode));}
export function nextPurchase(career:Career&{coins:number}){
 const mode=UNLOCK_ORDER.find(mode=>weaponUnlocked(career,mode)&&career.coins<RUN_WEAPON_COST[mode]);
 return mode?{mode,missing:RUN_WEAPON_COST[mode]-career.coins}:undefined;
}
export function parseTrials(value:unknown):WeaponMode[]{return Array.isArray(value)?WEAPON_MODES.filter(mode=>value.includes(mode)):[];}
