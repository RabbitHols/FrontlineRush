/** Active-time cycles alternate pressure and rebuilding, independently of run duration. */
export function squadRhythm(seconds:number){
 const active=seconds>=14;
 const phase=((Math.max(0,seconds-14)%42)/42);
 const intensity=(1-Math.cos(phase*Math.PI*2))/2;
 return {intensity,assault:active&&phase<.55&&intensity>.15,targetArmy:Math.round(40-18*intensity)};
}
