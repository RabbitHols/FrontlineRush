export type Troop={id:number;x:number;z:number;scale:number;joining:boolean;delay:number;heading?:number};
export function formation(count:number){
  const n=Math.max(1,count),columns=Math.ceil(Math.sqrt(n*.65)),rows=Math.ceil(n/columns);
  const spacing=Math.min(.68,3.8/Math.max(1,columns-1),7/Math.max(1,rows-1));
  return {n,columns,spacing,scale:spacing/.68*.8,halfWidth:(columns-1)*spacing/2+spacing*.48};
}
export function slot(index:number,count:number){
  const f=formation(count),row=Math.floor(index/f.columns),inRow=Math.min(f.columns,count-row*f.columns);
  return {x:((index%f.columns)-(inRow-1)/2)*f.spacing,z:-row*f.spacing,scale:f.scale};
}
/** Authoritative positions: the renderer, recruit movement and muzzle origins use these same units. */
export class TroopFormation {
  units:Troop[]=[];
  private nextId=0;
  get halfWidth(){return formation(this.units.length).halfWidth;}
  center(x:number){const room=Math.max(0,4.5-this.halfWidth);return Math.max(-room,Math.min(room,x));}
  reset(count:number){this.nextId=0;this.units=Array.from({length:count},(_,i)=>({id:this.nextId++,...slot(i,count),joining:false,delay:0}));}
  sync(count:number){
    if(count<this.units.length)this.remove(this.units.length-count,0);
    const before=this.units.length,added=count-before;
    for(let i=0;i<added;i++){
      const target=slot(before+i,count);
      // Full-size reinforcements enter from below the camera in several ordered columns.
      this.units.push({id:this.nextId++,x:target.x,z:-20-(i%7)*.35,scale:target.scale,joining:true,delay:added>1?i/(added-1)*.65:0});
    }
  }
  remove(count:number,hitX:number){
    const lost:Troop[]=[];
    for(let i=0;i<count&&this.units.length;i++){
      let victim=0,best=Infinity;
      for(let j=0;j<this.units.length;j++){const u=this.units[j],score=Math.abs(u.x-hitX)-u.z*.6;if(score<best){victim=j;best=score;}}
      lost.push({...this.units.splice(victim,1)[0]});
    }
    return lost;
  }
  update(dt:number,centerShift=0){
    if(dt<=0)return;
    const f=formation(this.units.length);
    for(let i=0;i<this.units.length;i++){
      const u=this.units[i],row=Math.floor(i/f.columns),inRow=Math.min(f.columns,this.units.length-row*f.columns);
      const previousX=u.x;
      // Cancel the parent translation: each runner catches up at their own pace.
      u.x-=centerShift;
      const x=((i%f.columns)-(inRow-1)/2)*f.spacing,z=-row*f.spacing;
      if(u.joining){
        if(u.delay>0){u.delay=Math.max(0,u.delay-dt);continue;}
        const dx=x-u.x,dz=z-u.z,length=Math.hypot(dx,dz),step=dt*(length>8?18:8);
        if(length<=step){u.x=x;u.z=z;u.joining=false;}else{u.x+=dx/length*step;u.z+=dz/length*step;}
      }else{
        const response=7.5-row*.32+(u.id*0.618%1)*2.5;
        const blend=1-Math.exp(-Math.max(4,response)*dt);
        u.x+=(x-u.x)*blend;
        // A little longitudinal compression makes the ranks reform after a turn.
        const settleZ=z-Math.min(.28,Math.abs(x-u.x)*.12)*(1+(u.id%3)*.1);
        u.z+=(settleZ-u.z)*(1-Math.exp(-7*dt));
      }
      const lateralSpeed=(u.x+centerShift-previousX)/dt;
      const facing=Math.max(-.65,Math.min(.65,Math.atan2(lateralSpeed,9)));
      u.heading=(u.heading??0)+(facing-(u.heading??0))*(1-Math.exp(-12*dt));
      u.scale+=(f.scale-u.scale)*Math.min(1,dt*8);
    }
  }
}
