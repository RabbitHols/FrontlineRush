import { AssetContainer, Color3, Matrix, Mesh, Scene, SceneLoader, ShaderMaterial, TransformNode, Vector3, VertexBuffer, VertexData } from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import '@babylonjs/loaders/glTF';
import {WEAPON_MODES,type WeaponMode} from './weapons';

export type CrowdUnit={id:number;x:number;z:number;scale:number;y?:number;hurt?:number;roll?:number;joining?:boolean;heading?:number};
type Casualty=CrowdUnit&{age:number;delay:number};
/** One GPU instance per troop; LOD changes detail, never the number of soldiers. */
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
  constructor(scene:Scene,parent:TransformNode,team:'blue'|'red'='blue'){
    this.material=new ShaderMaterial('squad-material',scene,{
      vertexSource:`precision highp float;
        attribute vec3 position; attribute vec3 normal; attribute vec4 color; attribute vec2 troopState;
        uniform mat4 viewProjection; uniform float time; uniform float running;
        varying vec3 vNormal; varying vec3 vColor; varying float vHurt;
        #include<instancesDeclaration>
        void main(){
          #include<instancesVertex>
          vec3 p=position;vec3 n=normal;
          float stride=sin(time*10.+troopState.x)*.50*running;
          if(p.y<.64){float angle=stride*sign(p.x);float c=cos(angle),s=sin(angle);vec2 q=p.yz-vec2(.63,0.);p.yz=mat2(c,s,-s,c)*q+vec2(.63,0.);n.yz=mat2(c,s,-s,c)*n.yz;}
          p.y+=abs(sin(time*10.+troopState.x))*.065*running;
          vNormal=normalize(mat3(finalWorld)*n);vColor=color.rgb;vHurt=troopState.y;
          gl_Position=viewProjection*finalWorld*vec4(p,1.);
        }`,
      fragmentSource:`precision highp float;uniform vec3 hurtColor;varying vec3 vNormal;varying vec3 vColor;varying float vHurt;
        void main(){vec3 n=normalize(vNormal);float light=.65+.65*max(0.,dot(n,normalize(vec3(.6,1.,-.6))));
          vec3 c=pow(max(vColor*light,vec3(0.)),vec3(1./2.2));
          if(vHurt>0.)c=mix(c,vHurt<.22?vec3(1.,.95,.8):hurtColor,.85);
          gl_FragColor=vec4(c,1.);
        }`,
    },{attributes:['position','normal','color','troopState'],uniforms:['world','viewProjection','time','running','hurtColor']});
    this.material.setColor3('hurtColor',new Color3(1,.12,.06));
    this.material.backFaceCulling=false;
    this.ready=Promise.all((team==='blue'?['blue','blue-crowd',...WEAPON_MODES.flatMap(mode=>['blue-'+mode,'blue-'+mode+'-crowd'])]:['red','red-crowd']).map(async name=>{
      const container=await SceneLoader.LoadAssetContainerAsync(`${import.meta.env.BASE_URL}assets/soldiers/`,`soldier-${name}.glb`,scene);
      const mesh=this.bake(container,scene,name);mesh.parent=parent;mesh.material=this.material;mesh.alwaysSelectAsActiveMesh=true;mesh.isPickable=false;mesh.setEnabled(false);container.dispose();return mesh;
    })).then(meshes=>{this.meshes=meshes;});
  }
  private bake(container:AssetContainer,scene:Scene,name:string){
    const positions:number[]=[],normals:number[]=[],colors:number[]=[],indices:number[]=[];
    // Bake the glTF node pivots and handedness into one shared mesh.
    for(const source of container.meshes){
      const p=source.getVerticesData(VertexBuffer.PositionKind),n=source.getVerticesData(VertexBuffer.NormalKind),c=source.getVerticesData(VertexBuffer.ColorKind),ix=source.getIndices();
      if(!p||!n||!ix)continue;
      const world=source.computeWorldMatrix(true),normalMatrix=Matrix.Transpose(Matrix.Invert(world)),base=positions.length/3;
      for(let i=0;i<p.length;i+=3){const v=Vector3.TransformCoordinates(Vector3.FromArray(p,i),world),normal=Vector3.TransformNormal(Vector3.FromArray(n,i),normalMatrix).normalize();positions.push(v.x,v.y,v.z);normals.push(normal.x,normal.y,normal.z);const j=i/3*4;colors.push(c?.[j]??1,c?.[j+1]??1,c?.[j+2]??1,1);}
      for(const index of ix)indices.push(base+index);
    }
    const mesh=new Mesh(`squad-${name}`,scene),data=new VertexData();data.positions=positions;data.normals=normals;data.colors=colors;data.indices=indices;data.applyToMesh(mesh);return mesh;
  }
  get count(){return this.units.length;}
  get pendingLosses(){return this.casualties.length;}
  reset(){this.units=[];this.casualties.length=0;this.removed=0;this.weapon=undefined;}
  fall(units:CrowdUnit[]){
    for(const unit of units){this.casualties.push({...unit,age:0,delay:Math.min(.36,this.casualties.length*.055)});this.removed++;}
  }
  display(units:CrowdUnit[],dt:number,time:number,running:boolean,heading=0){
    this.units=units;
    if(!this.meshes.length)return;
    for(let i=this.casualties.length-1;i>=0;i--){this.casualties[i].age+=dt;if(this.casualties[i].age>this.casualties[i].delay+.48)this.casualties.splice(i,1);}
    const total=this.count+this.casualties.length;
    if(total>this.capacity){this.capacity=Math.max(total,Math.ceil(this.capacity*1.5),32);this.matrices=new Float32Array(this.capacity*16);this.states=new Float32Array(this.capacity*2);for(const mesh of this.meshes){mesh.thinInstanceSetBuffer('matrix',this.matrices,16,false);mesh.thinInstanceSetBuffer('troopState',this.states,2,false);}}
    for(let i=0;i<this.count;i++)this.write(i,this.units[i],0,this.units[i].hurt??0,heading,time);
    for(let i=0;i<this.casualties.length;i++){const u=this.casualties[i],age=Math.max(0,u.age-u.delay),t=Math.min(1,age/.48);this.write(this.count+i,u,t,age>0?t+.001:0,heading,time);}
    const lod=(this.count>120?1:0)+(this.meshes.length>2?(this.weapon?2+WEAPON_MODES.indexOf(this.weapon)*2:0):0);
    this.meshes.forEach((mesh,i)=>{mesh.setEnabled(i===lod&&total>0);mesh.thinInstanceCount=total;if(i===lod&&total){mesh.thinInstanceBufferUpdated('matrix');mesh.thinInstanceBufferUpdated('troopState');}});
    this.material.setFloat('time',time);this.material.setFloat('running',running?1:0);
  }
  private write(i:number,u:CrowdUnit,death:number,hurt:number,heading:number,time:number){
    heading+=u.heading??0;
    const offset=i*16,s=u.scale*(1-death*death),a=death*1.4+(u.roll??0),c=Math.cos(a)*s,sn=Math.sin(a)*s;
    // A visible upward kick, sideways fall and shrink for each casualty.
    const m=this.matrices,cy=Math.cos(heading),sy=Math.sin(heading);m.fill(0,offset,offset+16);m[offset]=cy*c;m[offset+1]=sn;m[offset+2]=-sy*c;m[offset+4]=-cy*sn;m[offset+5]=c;m[offset+6]=sy*sn;m[offset+8]=sy*s;m[offset+10]=cy*s;m[offset+12]=u.x;m[offset+13]=(u.y??0)+Math.sin(death*Math.PI)*.65;m[offset+14]=u.z;m[offset+15]=1;
    this.states[i*2]=u.id*1.9+(u.joining?time*8:0);this.states[i*2+1]=hurt;
  }
}
