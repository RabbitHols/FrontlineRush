/** Squads grow into the hundreds through the "+1" corridor and growing gates. */
export const ARMY_CAP=999;
/** At most this many soldiers are drawn and simulated as units; the HUD shows the real count. */
export const VISIBLE_SQUAD=96;
/** Permanent upgrades raise the starting squad up to this size. */
export const START_CAP=60;
/** Every infantry unit, ours and theirs, is drawn at this one size whatever the crowd size. */
export const SOLDIER_SCALE=.66;
export const LANE_X=2.35;
export type Lane=-1|1;
export const FIRE_INTERVAL=.22;
export const PLAYER_SPEED=5.2;
export const MANEUVER_BACK=2.2;
export const MANEUVER_FORWARD=3.8;
export const MANEUVER_SPEED=4.2;
export const upgradeCost=(tier:number)=>Math.ceil(90*1.5**Math.min(60,Math.max(0,tier)));
export const startingArmy=(tier:number)=>Math.min(START_CAP,12+tier*3);
/** Bullets per volley: more tracers for larger squads; damage stays proportional to the squad. */
export const shotCount=(army:number)=>army>0?Math.min(army<=50?5:12,Math.ceil(Math.sqrt(army)/1.6)):0;
export const bulletDamage=(tier:number,army:number)=>.18*1.18**Math.min(40,tier)*(1+.04*Math.log2(1+army/12));
export const squadDps=(tier:number,army:number)=>army*bulletDamage(tier,army)/FIRE_INTERVAL;
const coasts=[['Baia delle palme','#287c9c','#9fc9d0'],['Costa rossa','#446d82','#ddba9c'],['Crepuscolo','#344963','#b59197'],['Avamposto','#397f83','#b2ccc2']];
export function coastConfig(seconds:number){const i=Math.floor(seconds/60)%coasts.length;return {id:i+1,name:coasts[i][0],water:coasts[i][1],fog:coasts[i][2],scenery:i};}
export type Level=ReturnType<typeof coastConfig>;
