export type SkyRaider={id:number;x:number;distance:number;slotX:number;gap:number;y:number;age:number;delay:number;landed:boolean;dead:boolean;scale:number};
export type SkyRaidReport={startedAt:number;startArmy:number;plannedLoss:number;actualLoss:number;finishedAt?:number;endArmy?:number};
/** Integer quota guarantees 30–50% of the army present at the start. */
export function skyRaidLoss(army:number,random:number){
 if(army<20)return 0;
 const min=Math.ceil(army*.3),max=Math.floor(army*.5);
 return min+Math.floor(Math.max(0,Math.min(.999999,random))*(max-min+1));
}
