/** Babylon divides CSS dimensions by this value: HiDPI needs a value below one. */
export function renderScaling(width:number,height:number,deviceRatio:number){
 const ratio=Number.isFinite(deviceRatio)?Math.max(1,deviceRatio):1;
 // Up to 2x CSS resolution; cap supersampling on large tablets/desktop displays.
 const budgetRatio=Math.max(1,Math.sqrt(2_000_000/Math.max(1,width*height)));
 return 1/Math.min(ratio,2,budgetRatio);
}
