/** Stable per-shot variation; never consumes the encounter director's random stream. */
export function shotVariation(seed:number,salt=0){
 let value=(seed^Math.imul(salt+1,0x9e3779b9))>>>0;
 value=Math.imul(value^(value>>>16),0x21f0aaad);
 value=Math.imul(value^(value>>>15),0x735a2d97);
 return ((value^(value>>>15))>>>0)/4294967296;
}
/** Vary shooters and pauses, retaining the same shot count and volley interval. */
export function planVolley<T extends {id:number;z:number;joining:boolean}>(units:readonly T[],count:number,interval:number,seed:number){
 const ready=units.filter(u=>!u.joining),front=Math.max(-Infinity,...ready.map(u=>u.z));
 // Shooters alternate across the front arc; recruits and the rear do not fire.
 const candidates=ready.filter(u=>u.z>=front-.85).sort((a,b)=>shotVariation(seed,a.id)-shotVariation(seed,b.id));
 if(!candidates.length||count<=0)return [];
 const weights=Array.from({length:count-1},(_,i)=>.1+shotVariation(seed,i+100)**2);
 const total=weights.reduce((sum,w)=>sum+w,0);
 const minimum=interval/count*.58,window=interval*(.62+shotVariation(seed,200)*.16);
 let delay=0;
 return Array.from({length:count},(_,i)=>{
  if(i)delay+=minimum+(window-minimum*(count-1))*weights[i-1]/total;
  return {unit:candidates[i%candidates.length],delay};
 });
}
