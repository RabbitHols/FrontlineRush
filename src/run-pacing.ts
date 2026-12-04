/** Active play only. A narrow Gaussian core with rare, broadly distributed runs. */
export const RUN_MIN=180;
export const RUN_MAX=600;
export const RUN_MEAN=330;
export const RUN_SIGMA=30;
export const RUN_RARE_CHANCE=.02;
export const RUN_RARE_LOCATION=390;
export const RUN_RARE_SIGMA=120;
// The rare component is symmetric on [180,600]. Compensate its higher mean.
export const RUN_LOCATION=(RUN_MEAN-RUN_RARE_CHANCE*RUN_RARE_LOCATION)/(1-RUN_RARE_CHANCE);
export function sampleRunDuration(random:()=>number){
  const rare=random()<RUN_RARE_CHANCE;
  const location=rare?RUN_RARE_LOCATION:RUN_LOCATION,sigma=rare?RUN_RARE_SIGMA:RUN_SIGMA;
  for(let i=0;i<100;i++){
    const z=Math.sqrt(-2*Math.log(Math.max(Number.EPSILON,random())))*Math.cos(2*Math.PI*random());
    const seconds=location+sigma*z;
    if(seconds>=RUN_MIN&&seconds<=RUN_MAX)return seconds;
  }
  return RUN_MEAN;
}
/** The sampled time is a pressure peak, never a deadline or an execution timer. */
export function runPacing(seconds:number,target:number){
  const progress=Math.max(0,Math.min(1,seconds/target));
  const ramp=progress*progress*(3-2*progress);
  const cycle=seconds<=target?target:target+Math.round((seconds-target)/150)*150;
  const peak=Math.exp(-.5*Math.pow((seconds-cycle)/32,2));
  return {progress,ramp,peak,pressure:.8+.2*ramp+peak*(.45+Math.min(.4,seconds/1200)),reserve:0,finale:false,aid:Math.round(6*(1-peak))};
}
