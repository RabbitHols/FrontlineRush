import {blobSlots,fluidStep,INFANTRY_SEPARATION,type FluidBody} from './crowd-fluid';
import {SOLDIER_SCALE} from './progression';
export type Troop={id:number;x:number;z:number;scale:number;joining:boolean;delay:number;heading?:number};
type Slot={x:number;z:number;scale:number};
type Formation={n:number;spacing:number;scale:number;halfWidth:number;depth:number;slots:Slot[]};
const layouts=new Map<number,Formation>();
/** Filled disk with even spacing and no rows; the front stays at the combat line z=0. */
export function formation(count:number):Formation{
  const n=Math.max(1,Math.floor(count));
  const cached=layouts.get(n);if(cached)return cached;
  // Keep the soldiers' footprint constant. Once the disk fills the lane, grow a
  // rounded tail instead of squeezing fixed-size meshes into smaller slots.
  const scale=SOLDIER_SCALE,spacing=.76;
  let slots=blobSlots(n,spacing,2).map(p=>({x:p.x,z:-p.z,scale}));
  if(n<=24){
    const angle=Math.PI*(3-Math.sqrt(5));
    const points=Array.from({length:n},(_,i)=>{const r=.7*.62*Math.sqrt(i+.5);return {x:Math.cos(i*angle)*r,z:Math.sin(i*angle)*r};});
    const mid=(Math.min(...points.map(p=>p.x))+Math.max(...points.map(p=>p.x)))/2,front=Math.max(...points.map(p=>p.z));
    slots=points.map(p=>({x:p.x-mid,z:p.z-front,scale}));
  }
  const result={n,spacing,scale,halfWidth:Math.max(...slots.map(p=>Math.abs(p.x)))+INFANTRY_SEPARATION/2,
    depth:Math.max(...slots.map(p=>-p.z)),slots};
  layouts.set(n,result);return result;
}
export function slot(index:number,count:number){return formation(count).slots[index];}
/** Authoritative positions: the renderer, recruit movement and muzzle origins use these same units. */
export class TroopFormation {
  units:Troop[]=[];
  private nextId=0;
  private layoutCount=0;
  get halfWidth(){return formation(this.units.length).halfWidth;}
  get depth(){return formation(this.units.length).depth;}
  center(x:number){const room=Math.max(0,4.5-this.halfWidth);return Math.max(-room,Math.min(room,x));}
  reset(count:number){this.nextId=0;this.layoutCount=count;this.units=Array.from({length:count},(_,i)=>({id:this.nextId++,...slot(i,count),joining:false,delay:0}));}
  private assignNearestSlots(){
    const targets=formation(this.units.length).slots,n=targets.length;
    if(!this.units.length){this.layoutCount=0;return;}
    // Minimum-cost matching avoids the crossing paths left by greedy assignment.
    // Hungarian shortest augmenting paths; this runs only when the count changes.
    const u=new Float64Array(n+1),v=new Float64Array(n+1),owner=new Int32Array(n+1),way=new Int32Array(n+1);
    for(let i=1;i<=n;i++){
      owner[0]=i;let column=0;
      const min=new Float64Array(n+1).fill(Infinity),used=new Uint8Array(n+1);
      do{
        used[column]=1;const row=owner[column],unit=this.units[row-1];let delta=Infinity,next=0;
        for(let j=1;j<=n;j++)if(!used[j]){
          const target=targets[j-1],cost=(unit.x-target.x)**2+(unit.z-target.z)**2-u[row]-v[j];
          if(cost<min[j]){min[j]=cost;way[j]=column;}
          if(min[j]<delta){delta=min[j];next=j;}
        }
        for(let j=0;j<=n;j++)if(used[j]){u[owner[j]]+=delta;v[j]-=delta;}else min[j]-=delta;
        column=next;
      }while(owner[column]);
      do{const previous=way[column];owner[column]=owner[previous];column=previous;}while(column);
    }
    this.units=targets.map((_,j)=>this.units[owner[j+1]-1]);this.layoutCount=n;
  }
  sync(count:number){
    if(count<this.units.length)this.remove(this.units.length-count,0);
    const before=this.units.length,added=count-before;
    for(let i=0;i<added;i++){
      const target=slot(before+i,count);
      // Recruits enter from below the camera and run to their places in the disk.
      this.units.push({id:this.nextId++,x:target.x,z:target.z-Math.max(20,formation(count).depth+2),scale:target.scale,joining:true,delay:added>1?i/(added-1)*.65:0});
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
  update(dt:number,centerShift=0,centerX=0){
    if(dt<=0)return;
    // Fast recruits must not step through neighbours on a slow frame.
    const steps=Math.ceil(dt*120-1e-8);
    if(steps>1){for(let i=0;i<steps;i++)this.update(dt/steps,centerShift/steps,centerX-centerShift+centerShift*(i+1)/steps);return;}
    if(this.layoutCount!==this.units.length)this.assignNearestSlots();
    const f=formation(this.units.length);
    for(let i=0;i<this.units.length;i++){
      const u=this.units[i],target=f.slots[i],depth=-target.z/f.spacing;
      const previousX=u.x;
      // Cancel the parent translation: each runner catches up at their own pace.
      u.x-=centerShift;
      const {x,z}=target;
      if(u.joining){
        if(u.delay>0){u.delay=Math.max(0,u.delay-dt);continue;}
        const dx=x-u.x,dz=z-u.z,length=Math.hypot(dx,dz),step=dt*(length>8?18:8);
        if(length<=step){u.x=x;u.z=z;u.joining=false;}else{u.x+=dx/length*step;u.z+=dz/length*step;}
      }else{
        const response=7.5-depth*.32+(u.id*0.618%1)*2.5;
        const blend=1-Math.exp(-Math.max(4,response)*dt);
        u.x+=(x-u.x)*blend;
        // The rear catches up gradually after a turn, then returns to the round silhouette.
        const settleZ=z-Math.min(.28,Math.abs(x-u.x)*.12)*(1+(u.id%3)*.1);
        u.z+=(settleZ-u.z)*(1-Math.exp(-7*dt));
      }
      const lateralSpeed=(u.x+centerShift-previousX)/dt;
      const facing=Math.max(-.65,Math.min(.65,Math.atan2(lateralSpeed,9)));
      u.heading=(u.heading??0)+(facing-(u.heading??0))*(1-Math.exp(-12*dt));
      u.scale+=(f.scale-u.scale)*Math.min(1,dt*8);
    }
    // Recruits have the same physical footprint as settled soldiers. Solve in
    // world space so a lane change can flow across the road without crossing its edges.
    const bodies:(FluidBody&{unit:Troop})[]=this.units.map(u=>({id:u.id,x:u.x+centerX,z:u.z,tx:u.x+centerX,tz:u.z,unit:u}));
    fluidStep(bodies,dt,{radius:INFANTRY_SEPARATION,stiffness:1,follow:0,halfWidth:4.5-INFANTRY_SEPARATION/2,iterations:32});
    for(const b of bodies){b.unit.x=b.x-centerX;b.unit.z=b.z;}
  }
}
