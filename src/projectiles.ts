/** Tracers cross the visible bridge; effective range controls damage, not visibility. */
export const PROJECTILE_TRAVEL=160;
export function rangedDamage(damage:number,travelled:number,range=40){
 return damage*Math.max(.2,Math.min(1,(range/Math.max(range,travelled))**2));
}
