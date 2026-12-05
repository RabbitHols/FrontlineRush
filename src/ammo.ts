import type {WeaponMode} from './weapons';
import type {Lane} from './progression';
/** Squad ammunition is charged per salvo, so recruiting does not shorten its supply. */
export const AMMO_CAPACITY=120;
export const AMMO_START=90;
export const AMMO_REFILL=60;
export const AMMO_LOW=20;
export const AMMO_INTERVAL=7.5;
export const AMMO_LEAD=22;
export type AmmoPickup={id:number;lane:Lane;distance:number;amount:number;taken:boolean};
/** Slower weapons spend more per salvo; the rapid weapon trades ammunition for fire rate. */
export const ammoCost=(weapon?:WeaponMode)=>weapon==='grenade'?5:weapon==='sniper'?3:weapon==='shotgun'?2:1;

/** Independent random stream: supplies never change enemy generation or difficulty rolls. */
export class AmmoSupply {
  period=0;readonly dry:boolean;nextAt=0;
  private state:number;
  constructor(seed:number){
    // Mix neighbouring test seeds too; the scarcity roll happens once per run.
    let mixed=seed>>>0;mixed=Math.imul(mixed^(mixed>>>16),0x21f0aaad);mixed=Math.imul(mixed^(mixed>>>15),0x735a2d97);
    this.state=(mixed^(mixed>>>15))>>>0||1;this.dry=this.random()<1/3;
  }
  random(){this.state=(Math.imul(this.state,1664525)+1013904223)>>>0;return this.state/4294967296;}
  begin(period:number,time:number){
    if(this.period===period)return;
    this.period=period;this.nextAt=time;
  }
}
