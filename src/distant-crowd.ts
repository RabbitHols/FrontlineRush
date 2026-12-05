import {Color3,Mesh,MeshBuilder,Scene,ShaderMaterial,VertexBuffer} from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import {InstanceBatch} from './instance-batch';
import type {Enemy} from './game';

/** One draw call for the distant ranks, with coloured equipment and GPU leg motion. */
export class DistantCrowd extends InstanceBatch {
  private motion=new Float32Array(0);
  private material:ShaderMaterial;
  constructor(scene:Scene){
    const parts:Mesh[]=[];
    const paint=(mesh:Mesh,hex:string)=>{
      const color=Color3.FromHexString(hex).toLinearSpace(),values=[];
      for(let i=0;i<mesh.getTotalVertices();i++)values.push(color.r,color.g,color.b,1);
      mesh.setVerticesData(VertexBuffer.ColorKind,values);parts.push(mesh);return mesh;
    };
    const box=(name:string,width:number,height:number,depth:number,x:number,y:number,z:number,color:string)=>{
      const m=paint(MeshBuilder.CreateBox(name,{width,height,depth},scene),color);m.position.set(x,y,z);return m;
    };
    for(const side of [-1,1]){
      box('horde-leg',.22,.58,.24,side*.18,.39,0,'#9c3037');
      box('horde-boot',.25,.17,.4,side*.18,.085,-.06,'#303a47');
      box('horde-arm',.2,.53,.23,side*.39,1.05,-.05,'#e24640');
    }
    box('horde-jacket',.65,.72,.4,0,1.01,0,'#e24640');
    box('horde-belt',.68,.12,.43,0,.7,0,'#303a47');
    box('horde-face',.47,.34,.43,0,1.54,-.055,'#edc79a');
    const helmet=paint(MeshBuilder.CreateSphere('horde-helmet',{diameter:1,segments:4},scene),'#f14c45');
    helmet.scaling.set(.79,.62,.75);helmet.position.y=1.74;
    box('horde-visor',.6,.11,.08,0,1.65,-.39,'#762d35');
    box('horde-rifle',.13,.14,.86,.27,.99,-.42,'#303a47');
    const mesh=Mesh.MergeMeshes(parts,true)!;mesh.name='far-horde';
    super(mesh);
    this.material=new ShaderMaterial('far-horde-material',scene,{
      vertexSource:`precision highp float;
        attribute vec3 position;attribute vec3 normal;attribute vec4 color;attribute vec2 crowdMotion;
        uniform mat4 viewProjection;uniform float clock;
        varying vec3 vColor;varying vec3 vNormal;
        #include<instancesDeclaration>
        void main(){
          #include<instancesVertex>
          vec3 p=position;
          float stride=sin(clock*10.+crowdMotion.x)*crowdMotion.y;
          float leg=1.-smoothstep(.45,.72,p.y);
          p.z+=stride*sign(p.x)*leg*.23;
          p.y+=abs(stride)*(.035+leg*.07);
          vColor=color.rgb;vNormal=normalize(mat3(finalWorld)*normal);
          gl_Position=viewProjection*finalWorld*vec4(p,1.);
        }`,
      fragmentSource:`precision highp float;varying vec3 vColor;varying vec3 vNormal;
        void main(){float light=.65+.65*max(0.,dot(normalize(vNormal),normalize(vec3(.6,1.,-.6))));
          gl_FragColor=vec4(pow(max(vColor*light,vec3(0.)),vec3(1./2.2)),1.);
        }`,
    },{attributes:['position','normal','color','crowdMotion'],uniforms:['world','viewProjection','clock']});
    mesh.material=this.material;
  }
  display(enemies:readonly Enemy[],time:number,distance:number,running:boolean){
    if(enemies.length*2>this.motion.length){this.motion=new Float32Array(Math.max(64,enemies.length*4));this.mesh.thinInstanceSetBuffer('crowdMotion',this.motion,2,false);}
    enemies.forEach((e,i)=>{this.motion[i*2]=e.id*1.618;this.motion[i*2+1]=running&&!e.caged?1:0;});
    this.material.setFloat('clock',time);
    // The full model faces -Z after its glTF transform and world heading; these figures do too.
    this.update(enemies,e=>({x:e.x,y:0,z:e.distance-distance+3,sx:e.scale,sy:e.scale,sz:e.scale,yaw:e.facing??0}));
    if(enemies.length)this.mesh.thinInstanceBufferUpdated('crowdMotion');
  }
}
