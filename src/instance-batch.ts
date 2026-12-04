import {Mesh} from '@babylonjs/core';
/** Reusable GPU transforms for bullets and shooter markers, with no count truncation. */
export class InstanceBatch {
  private matrices=new Float32Array(0);
  constructor(readonly mesh:Mesh){mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);}
  update<T>(items:readonly T[],pose:(item:T)=>{x:number;y:number;z:number;sx:number;sy:number;sz:number}){
    const needed=items.length*16;
    if(needed>this.matrices.length){this.matrices=new Float32Array(Math.max(needed,Math.ceil(this.matrices.length*1.5/16)*16,512));this.mesh.thinInstanceSetBuffer('matrix',this.matrices,16,false);}
    for(let i=0;i<items.length;i++){
      const p=pose(items[i]),j=i*16,m=this.matrices;m.fill(0,j,j+16);m[j]=p.sx;m[j+5]=p.sy;m[j+10]=p.sz;m[j+12]=p.x;m[j+13]=p.y;m[j+14]=p.z;m[j+15]=1;
    }
    this.mesh.setEnabled(items.length>0);this.mesh.thinInstanceCount=items.length;
    if(items.length)this.mesh.thinInstanceBufferUpdated('matrix');
  }
  get count(){return this.mesh.isEnabled()?this.mesh.thinInstanceCount:0;}
  clear(){this.mesh.setEnabled(false);this.mesh.thinInstanceCount=0;}
}
