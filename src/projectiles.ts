/** Visual travel stays long; range sets the weapon's damage bands. */
export const PROJECTILE_TRAVEL=160;
export const DAMAGE_BANDS=[{until:.5,multiplier:1},{until:.75,multiplier:.55},{until:1,multiplier:.2},{until:1.5,multiplier:.04},{until:Infinity,multiplier:.005}] as const;
export function rangedDamage(damage:number,travelled:number,range=40){
 const ratio=Math.max(0,travelled)/Math.max(1,range);
 return damage*DAMAGE_BANDS.find(b=>ratio<=b.until)!.multiplier;
}
