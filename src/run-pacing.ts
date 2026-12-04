/** Seconds of active play, excluding pause. A truncated normal, not a bell-shaped difficulty curve. */
export const RUN_MIN=180;
export const RUN_MAX=600;
export const RUN_MEAN=420;
export const RUN_SIGMA=75;
// Truncation at +2.4σ and -3.2σ shifts the mean; compensate the underlying location.
export const RUN_LOCATION=421.61658477412243;
export function sampleRunDuration(random:()=>number){
  for(let i=0;i<100;i++){
    const z=Math.sqrt(-2*Math.log(Math.max(Number.EPSILON,random())))*Math.cos(2*Math.PI*random());
    const seconds=RUN_LOCATION+RUN_SIGMA*z;
    if(seconds>=RUN_MIN&&seconds<=RUN_MAX)return seconds;
  }
  return RUN_MEAN;
}
export function runPacing(seconds:number,target:number){
  const progress=Math.max(0,Math.min(1,seconds/target));
  const ramp=progress*progress*(3-2*progress);
  return {
    progress,ramp,
    pressure:.65+.85*ramp,
    // Rescue the final few units until the final encounter; never create units silently.
    reserve:seconds<Math.min(RUN_MAX-2,Math.max(RUN_MIN,target))?Math.max(4,Math.round(7-3*ramp)):0,
    finale:seconds>=Math.max(RUN_MIN-12,target-12),
    aid:Math.round(10*(1-ramp)),
  };
}
