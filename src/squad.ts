import { BakedVertexAnimationManager, Color3, Matrix, Mesh, Quaternion, Scene, ShaderMaterial, TransformNode } from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import '@babylonjs/core/Shaders/ShadersInclude/bonesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/bakedVertexAnimationDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/bakedVertexAnimation';
import {loadSoldier,loadToonAtlas,type ToonAtlas} from './soldier-assets';
import {WEAPON_MODES,type WeaponMode} from './weapons';

export type CrowdUnit={id:number;x:number;z:number;scale:number;y?:number;hurt?:number;roll?:number;joining?:boolean;heading?:number;firing?:boolean;idle?:boolean};
type Casualty=CrowdUnit&{age:number;delay:number};
export const MAX_ENEMY_CASUALTIES=64;
/** One GPU instance per troop, with the original Quaternius skeletal animation on the GPU. */
export class Squad {
  readonly ready:Promise<void>;
  units:CrowdUnit[]=[];
  readonly casualties:Casualty[]=[];
  meshes:Mesh[]=[];
  removed=0;
  weapon:WeaponMode|undefined;
  private capacity=0;
  private matrices=new Float32Array(0);
  private states=new Float32Array(0);
  private material:ShaderMaterial;
  private animationSettings=new Float32Array(0);
  private animator!:BakedVertexAnimationManager;
  private atlas!:ToonAtlas;
  private modelTransform=Matrix.Identity();
  private instanceTransform=Matrix.Identity();
  private normalizedTransform=Matrix.Identity();
  constructor(scene:Scene,parent:TransformNode,private readonly team:'blue'|'red'='blue'){
    this.animator=new BakedVertexAnimationManager(scene);
    scene.onDisposeObservable.addOnce(()=>this.animator.dispose(false));
    this.material=new ShaderMaterial('squad-material',scene,{
      vertexSource:`precision highp float;
        attribute vec3 position; attribute vec3 normal; attribute vec4 color; attribute vec2 troopState;
        uniform mat4 viewProjection;
        varying vec3 vNormal; varying vec3 vColor; varying float vHurt;
        #include<instancesDeclaration>
        #include<bonesDeclaration>
        #include<bakedVertexAnimationDeclaration>
        void main(){
          #include<instancesVertex>
          #include<bakedVertexAnimation>
          vec3 p=position;vec3 n=normal;
          vNormal=normalize(mat3(finalWorld)*n);vColor=color.rgb;vHurt=troopState.y;
          gl_Position=viewProjection*finalWorld*vec4(p,1.);
        }`,
      fragmentSource:`precision highp float;uniform vec3 hurtColor;varying vec3 vNormal;varying vec3 vColor;varying float vHurt;
        void main(){vec3 n=normalize(vNormal);float light=.65+.65*max(0.,dot(n,normalize(vec3(.6,1.,-.6))));
          vec3 c=pow(max(vColor*light,vec3(0.)),vec3(1./2.2));
          if(vHurt>0.)c=mix(c,vHurt<.22?vec3(1.,.95,.8):hurtColor,.85);
          gl_FragColor=vec4(c,1.);
        }`,
    },{attributes:['position','normal','color','troopState'],uniforms:['world','viewProjection','hurtColor']});
    // Hits and deaths flash a bright tint, never a blood red (the audience is under 15).
    this.material.setColor3('hurtColor',team==='red'?new Color3(1,.93,.62):new Color3(.82,.95,1));
    this.material.backFaceCulling=false;
    this.ready=(async()=>{
      this.atlas=await loadToonAtlas(scene);this.animator.texture=this.atlas.texture;
      const names=team==='blue'?['blue',...WEAPON_MODES.map(mode=>'blue-'+mode)]:['red'];
      const variants=await Promise.all(names.map(async name=>{
        const container=await loadSoldier(scene,name);
        const source=container.meshes.find(mesh=>mesh.skeleton) as Mesh;
        this.modelTransform.copyFrom(source.computeWorldMatrix(true));
        const mesh=source.clone(`squad-${name}`,null,true)!;
        // Thin-instance buffers live on geometry: isolate them from the source actors.
        mesh.makeGeometryUnique();
        mesh.rotationQuaternion=Quaternion.Identity();mesh.scaling.setAll(1);mesh.position.setAll(0);
        mesh.parent=parent;mesh.material=this.material;mesh.bakedVertexAnimationManager=this.animator;
        mesh.alwaysSelectAsActiveMesh=true;mesh.isPickable=false;mesh.setEnabled(false);
        return mesh;
      }));
      this.meshes=variants;
    })();
  }
  get count(){return this.units.length;}
  get pendingLosses(){return this.casualties.length;}
  reset(){this.units=[];this.casualties.length=0;this.removed=0;this.weapon=undefined;}
  fall(units:CrowdUnit[]){
    for(const unit of units){
      this.removed++;
      // A shared-health hit can remove hundreds of distant proxies at once.
      // Keep full skeletal death effects bounded without dropping gameplay kills.
      if(this.team==='red'&&(this.casualties.length>=MAX_ENEMY_CASUALTIES||unit.z>100||unit.z< -8))continue;
      this.casualties.push({...unit,age:0,delay:Math.min(.36,this.casualties.length*.055)});
    }
  }
  display(units:CrowdUnit[],dt:number,time:number,running:boolean,heading=0,firing=false){
    this.units=units;
    if(!this.meshes.length)return;
    for(let i=this.casualties.length-1;i>=0;i--){this.casualties[i].age+=dt;if(this.casualties[i].age>this.casualties[i].delay+.48)this.casualties.splice(i,1);}
    const total=this.count+this.casualties.length;
    if(total>this.capacity){this.capacity=Math.max(total,Math.ceil(this.capacity*1.5),32);this.matrices=new Float32Array(this.capacity*16);this.states=new Float32Array(this.capacity*2);this.animationSettings=new Float32Array(this.capacity*4);for(const mesh of this.meshes){mesh.thinInstanceSetBuffer('matrix',this.matrices,16,false);mesh.thinInstanceSetBuffer('troopState',this.states,2,false);mesh.thinInstanceSetBuffer('bakedVertexAnimationSettingsInstanced',this.animationSettings,4,false);}}
    for(let i=0;i<this.count;i++)this.write(i,this.units[i],0,this.units[i].hurt??0,heading,time,running,firing);
    for(let i=0;i<this.casualties.length;i++){const u=this.casualties[i],age=Math.max(0,u.age-u.delay),t=Math.min(1,age/.48);this.write(this.count+i,u,t,age>0?t+.001:0,heading,time,running,firing);}
    const loadout=this.meshes.length>1&&this.weapon?1+WEAPON_MODES.indexOf(this.weapon):0;
    this.meshes.forEach((mesh,i)=>{mesh.setEnabled(i===loadout&&total>0);mesh.thinInstanceCount=total;if(i===loadout&&total){mesh.thinInstanceBufferUpdated('matrix');mesh.thinInstanceBufferUpdated('troopState');mesh.thinInstanceBufferUpdated('bakedVertexAnimationSettingsInstanced');}});
    this.animator.time=time;
  }
  private write(i:number,u:CrowdUnit,death:number,hurt:number,heading:number,time:number,running:boolean,firing:boolean){
    heading+=u.heading??0;
    const offset=i*16,s=u.scale,sink=Math.max(0,(death-.7)/.3)*u.scale*.9,a=u.roll??0,c=Math.cos(a)*s,sn=Math.sin(a)*s;
    // Native Death pose plays once, then the body sinks into the ground: it never shrinks.
    const m=this.matrices,cy=Math.cos(heading),sy=Math.sin(heading);m.fill(0,offset,offset+16);m[offset]=cy*c;m[offset+1]=sn;m[offset+2]=-sy*c;m[offset+4]=-cy*sn;m[offset+5]=c;m[offset+6]=sy*sn;m[offset+8]=sy*s;m[offset+10]=cy*s;m[offset+12]=u.x;m[offset+13]=(u.y??0)-sink;m[offset+14]=u.z;m[offset+15]=1;
    // Apply glTF scale/handedness to the soldier, before its formation position.
    Matrix.FromArrayToRef(m,offset,this.instanceTransform);
    this.modelTransform.multiplyToRef(this.instanceTransform,this.normalizedTransform);
    this.normalizedTransform.copyToArray(m,offset);
    this.states[i*2]=u.id*1.9;this.states[i*2+1]=hurt;
    const clip=this.atlas.clips[death>0?'Death':running&&!u.idle?((u.firing??firing)?'RunFire':'Run'):((u.firing??firing)&&!u.idle?'Fire':'Idle')];
    const aoffset=i*4;
    if(death>0){
      const frame=clip.from+Math.min(clip.to-clip.from,Math.floor(death*(clip.to-clip.from)));
      this.animationSettings.set([frame,frame,0,0],aoffset);
    }else{
      this.animationSettings.set([clip.from,clip.to,(u.id*13)%(clip.to-clip.from),clip.fps*(u.joining?1.15:1)],aoffset);
    }
  }
}
