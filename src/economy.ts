/** Combat income is capped by active play time, so dense waves cannot inflate currency. */
export function runReward(seconds:number,killPoints:number){
  const time=Math.max(0,seconds),points=Math.max(0,killPoints);
  return Math.floor(time*.28+time*.22*points/Math.max(1,points+time*.8));
}
