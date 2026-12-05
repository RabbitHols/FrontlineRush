import {SOLDIER_SCALE} from './progression';

/** Ground-plane crowd contacts. A spatial hash limits pair checks to neighbouring cells.
 * `radius` is the minimum centre-to-centre distance, not a per-soldier radius.
 * Follow targets first, then resolve contacts; fixed-size meshes need fixed-size contacts.
 */
export type FluidBody={id:number;x:number;z:number;tx:number;tz:number};
export type CrowdBlocker={left:number;right:number;back:number;front:number};
export type FluidOptions={radius:number;stiffness:number;follow:number;halfWidth:number;iterations?:number;maxZ?:number;minZ?:number;blockers?:readonly CrowdBlocker[]};

export function fluidStep(bodies:FluidBody[],dt:number,o:FluidOptions){
  if(!bodies.length||dt<=0)return;
  const follow=1-Math.exp(-o.follow*dt);
  for(const b of bodies){b.x+=(b.tx-b.x)*follow;b.z+=(b.tz-b.z)*follow;}
  const inv=1/o.radius,iterations=o.iterations??2;
  const grid=new Map<number,number[]>();
  const key=(cx:number,cz:number)=>(cx+512)*4096+(cz+2048);
  for(let pass=0;pass<iterations;pass++){
    let overlap=0;
    grid.clear();
    for(let i=0;i<bodies.length;i++){const k=key(Math.floor(bodies[i].x*inv),Math.floor(bodies[i].z*inv));const list=grid.get(k);if(list)list.push(i);else grid.set(k,[i]);}
    for(let i=0;i<bodies.length;i++){
      const a=bodies[i],cx=Math.floor(a.x*inv),cz=Math.floor(a.z*inv);
      for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
        const list=grid.get(key(cx+dx,cz+dz));if(!list)continue;
        for(const j of list){
          if(j<=i)continue;
          const b=bodies[j];let nx=b.x-a.x,nz=b.z-a.z,d=Math.hypot(nx,nz);
          if(d>=o.radius)continue;
          if(d<1e-5){const angle=(a.id*7919+b.id*104729)%628/100;nx=Math.cos(angle);nz=Math.sin(angle);d=1e-5;}else{nx/=d;nz/=d;}
          overlap=Math.max(overlap,o.radius-d);
          // Soft contact: move both by part of the overlap, fully for solid contacts (stiffness = 1).
          const push=(o.radius-d)*.5*o.stiffness;
          a.x-=nx*push;a.z-=nz*push;b.x+=nx*push;b.z+=nz*push;
        }
      }
    }
    for(const b of bodies){
      const oldX=b.x,oldZ=b.z;
      b.x=Math.max(-o.halfWidth,Math.min(o.halfWidth,b.x));
      b.z=Math.max(o.minZ??-Infinity,Math.min(o.maxZ??Infinity,b.z));
      for(const wall of o.blockers??[]){
        const margin=o.radius/2,left=wall.left-margin,right=wall.right+margin,back=wall.back-margin,front=wall.front+margin;
        if(b.x<=left||b.x>=right||b.z<=back||b.z>=front)continue;
        const exits=[left>=-o.halfWidth?b.x-left:Infinity,right<=o.halfWidth?right-b.x:Infinity,
          back>=(o.minZ??-Infinity)?b.z-back:Infinity,front<=(o.maxZ??Infinity)?front-b.z:Infinity];
        const side=exits.indexOf(Math.min(...exits));
        if(!Number.isFinite(exits[side]))continue;
        if(side===0)b.x=left;else if(side===1)b.x=right;else if(side===2)b.z=back;else b.z=front;
      }
      overlap=Math.max(overlap,Math.abs(b.x-oldX),Math.abs(b.z-oldZ));
    }
    if(overlap<.001)break;
  }
}

/** Enemy crowds: centre-to-centre spacing of ordinary and dense groups, and the widest a crowd gets in its lane. */
export const INFANTRY_SEPARATION=SOLDIER_SCALE;
export const ENEMY_SPACING=.8;
export const DENSE_SPACING=.76;
export const CROWD_HALF_WIDTH=1.75;

export type BlobSlot={x:number;z:number;row:number};
const blobs=new Map<string,BlobSlot[]>();
const MAX_CACHED_BLOBS=64;
const HEX=Math.sqrt(3)/2;
/** Stable noise in [-.5,.5) for a lattice cell, so a slot keeps its offset as the crowd shrinks. */
const cellNoise=(i:number,j:number,salt:number)=>((((i+97)*73856093^(j+31)*19349663^salt*83492791)>>>0)%1000)/1000-.5;

const ranks=new Map<string,BlobSlot[]>();
/** Waiting enemies hold a broad front; allied contact ranks taper into a tail. */
export function rankSlots(count:number,spacing:number,halfWidth:number,taper=false):BlobSlot[]{
  const n=Math.max(1,Math.floor(count)),key=`${n}|${spacing}|${halfWidth}|${taper}`;
  const cached=ranks.get(key);if(cached)return cached;
  const columns=Math.max(1,Math.floor(halfWidth*2/spacing)+1);
  const points:BlobSlot[]=[];
  let rowZ=0,previousColumns=0;
  for(let row=0;points.length<n;row++){
    const remaining=n-points.length;
    // Allied ranks interleave like a packed crowd; waiting enemy blocks keep straight rows.
    const rowColumns=taper&&columns>1?columns-row%2:columns;
    const across=Math.min(remaining,rowColumns,taper&&remaining<=columns*2?Math.ceil(Math.sqrt(remaining)):columns);
    if(row)rowZ+=spacing*(taper&&Math.abs(previousColumns-across)%2===1?HEX:1);
    for(let i=0;i<across;i++)points.push({x:Math.max(-halfWidth,Math.min(halfWidth,(i-(across-1)/2)*spacing+cellNoise(i,row,4)*.025)),z:(taper?rowZ:row*spacing)+cellNoise(i,row,8)*.025,row});
    previousColumns=across;
  }
  const front=Math.min(...points.map(p=>p.z));for(const p of points)p.z-=front;
  if(ranks.size>=MAX_CACHED_BLOBS)ranks.delete(ranks.keys().next().value!);
  ranks.set(key,points);return points;
}

/**
 * A crowd shaped like a drop of liquid: a capsule with a rounded front and back, at most
 * `maxHalfWidth` wide, filled with honeycomb rows and a stable random offset. Small groups make a
 * round blob; large hordes stretch back into a stream. Slots run front (z = 0) to back, so the
 * front units fall first and the rest flow forward. Cached by size.
 */
export function blobSlots(count:number,spacing:number,maxHalfWidth:number):BlobSlot[]{
  const n=Math.max(1,Math.floor(count)),cacheKey=`${n}|${spacing}|${maxHalfWidth}`;
  const cached=blobs.get(cacheKey);if(cached)return cached;
  const rowStep=spacing*HEX,area=n*spacing*rowStep;
  const radius=Math.max(spacing*.5,Math.min(maxHalfWidth,Math.sqrt(area/Math.PI)));
  let length=Math.max(0,(area-Math.PI*radius*radius)/(2*radius)),points:BlobSlot[]=[];
  // Grow the straight part until the lattice inside the capsule holds everyone.
  for(let attempt=0;attempt<200;attempt++){
    points=[];
    const back=2*radius+length,rows=Math.ceil(back/rowStep)+1,across=Math.ceil(radius/spacing)+1;
    for(let j=0;j<rows;j++){
      const z=j*rowStep,shift=j%2?spacing/2:0;
      for(let i=-across;i<=across;i++){
        const x=i*spacing+shift,axis=Math.min(Math.max(z,radius),radius+length);
        if(Math.hypot(x,z-axis)<=radius+1e-6)points.push({x:x+cellNoise(i,j,3)*spacing*.28,z:z+cellNoise(i,j,7)*rowStep*.28,row:j});
      }
    }
    if(points.length>=n)break;
    length+=rowStep*.5;
  }
  // Extra lattice points come off the back corners, keeping the rounded tail.
  const tail=radius+length;
  points.sort((a,b)=>a.row-b.row||a.x-b.x);
  while(points.length>n){
    let worst=0,score=-Infinity;
    for(let k=0;k<points.length;k++){const p=points[k],s=Math.hypot(p.x,Math.max(0,p.z-tail));if(p.z>tail-rowStep&&s>score){score=s;worst=k;}}
    points.splice(score===-Infinity?points.length-1:worst,1);
  }
  // Relax the jittered layout once, rather than spawn interpenetrating meshes and
  // ask the runtime solver to untangle a whole horde on its first visible frame.
  const bodies=points.map((p,id)=>({...p,id,tx:p.x,tz:p.z}));
  fluidStep(bodies,1,{radius:Math.min(INFANTRY_SEPARATION+.02,spacing*.95),stiffness:1,follow:0,halfWidth:maxHalfWidth,iterations:32});
  points=bodies;
  const front=Math.min(...points.map(p=>p.z)),mid=points.reduce((s,p)=>s+p.x,0)/points.length;
  const slots=points.map(p=>({x:p.x-mid,z:p.z-front,row:p.row}));
  // A large horde visits many survivor counts; retain only recent layouts.
  if(blobs.size>=MAX_CACHED_BLOBS)blobs.delete(blobs.keys().next().value!);
  blobs.set(cacheKey,slots);return slots;
}

/** Depth of a crowd from its front to its back. */
export function blobDepth(count:number,spacing:number,maxHalfWidth:number){
  return Math.max(0,...blobSlots(count,spacing,maxHalfWidth).map(s=>s.z));
}
