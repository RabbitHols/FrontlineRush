export const ARMY_CAP=50;
export const LANE_X=2.35;
export type Lane=-1|1;
export const FIRE_INTERVAL=.22;
export const PLAYER_SPEED=5.2;
export const MANEUVER_BACK=2.2;
export const MANEUVER_FORWARD=3.8;
export const MANEUVER_SPEED=4.2;
export const upgradeCost=(tier:number)=>Math.ceil(60*1.34**Math.min(60,Math.max(0,tier)));
export const startingArmy=(tier:number)=>Math.min(ARMY_CAP,12+tier*3);
export const shotCount=(army:number)=>army>0?Math.min(5,Math.ceil(Math.sqrt(army)/1.6)):0;
export const bulletDamage=(tier:number,army:number)=>.18*1.18**Math.min(40,tier)*(1+.04*Math.log2(1+army/12));
export const squadDps=(tier:number,army:number)=>army*bulletDamage(tier,army)/FIRE_INTERVAL;
const coasts=[['Baia delle palme','#287c9c','#9fc9d0'],['Costa rossa','#446d82','#ddba9c'],['Crepuscolo','#344963','#b59197'],['Avamposto','#397f83','#b2ccc2']];
export function coastConfig(seconds:number){const i=Math.floor(seconds/60)%coasts.length;return {id:i+1,name:coasts[i][0],water:coasts[i][1],fog:coasts[i][2],scenery:i};}
export type Level=ReturnType<typeof coastConfig>;
