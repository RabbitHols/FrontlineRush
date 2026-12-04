import { AssetContainer, Color3, Matrix, MeshBuilder, Scene, SceneLoader, ShaderMaterial, TransformNode } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import {oceanVertex,oceanFragment} from './ocean-shader';
import type { Level } from './progression';

export class CoastalEnvironment {
  readonly ready:Promise<void>;
  readonly islands:TransformNode[]=[];
  private templates:AssetContainer[]=[];
  private water:ShaderMaterial;
  private levelId=0;
  constructor(private scene:Scene){
    const surface=MeshBuilder.CreateGround('animated-ocean',{width:1200,height:1200,subdivisions:192},scene);
    surface.position.set(0,-2.36,60);
    this.water=new ShaderMaterial('ocean-shader',scene,{
      vertexSource:oceanVertex,fragmentSource:oceanFragment,
    },{attributes:['position'],uniforms:['worldViewProjection','world','time','waterColor','fogColor','cameraPosition','islands','islandOrigins']});
    this.water.setArray4('islands',Array.from({length:18},()=>[1,0,0,1]).flat());
    this.water.setArray4('islandOrigins',Array.from({length:18},()=>[1000,1000,4.7,0]).flat());
    this.water.setFloat('time',0);this.water.setColor3('waterColor',Color3.FromHexString('#287c9c'));this.water.setColor3('fogColor',Color3.FromHexString('#9fc9d0'));
    surface.material=this.water;
    this.ready=Promise.all([1,2,3,4].map(n=>SceneLoader.LoadAssetContainerAsync(`${import.meta.env.BASE_URL}assets/environment/`,`island-${n}.glb`,scene))).then(templates=>{this.templates=templates;});
  }
  configure(level:Level){
    this.water.setColor3('waterColor',Color3.FromHexString(level.water));this.water.setColor3('fogColor',Color3.FromHexString(level.fog));
    if(this.levelId===level.id||!this.templates.length)return;
    for(const island of this.islands)island.dispose();this.islands.length=0;this.levelId=level.id;
    for(let i=0;i<18;i++){
      const variant=(i+level.scenery)%this.templates.length;
      const entries=this.templates[variant].instantiateModelsToScene(name=>`island-${i}:${name}`,false,{doNotInstantiate:false});
      const root=new TransformNode('coastal-island',this.scene);for(const node of entries.rootNodes)node.parent=root;
      root.position.x=(i%2?1:-1)*(10.5+(i%3)*3.5);root.position.y=-2.3;root.rotation.y=i*1.8;
      root.scaling.setAll(.90+(i%4)*.08);root.metadata={asset:`island-${variant+1}.glb`,offset:Math.floor(i/2)*20+(i%2)*8,rx:variant===1?4.1:4.7,seed:variant*.7,land:root.getChildMeshes().find(m=>m.getTotalVertices()>0)};
      this.islands.push(root);
    }
  }
  update(distance:number,time:number){
    this.water.setFloat('time',time);
    for(const island of this.islands)island.position.z=((island.metadata.offset-distance)%180+180)%180-15;
    if(this.scene.activeCamera)this.water.setVector3('cameraPosition',this.scene.activeCamera.globalPosition);
    if(this.islands.length){
      const transforms:number[]=[],origins:number[]=[];
      for(const island of this.islands){
        const m=Matrix.Invert(island.metadata.land.computeWorldMatrix(true)).m;
        transforms.push(m[0],m[8],m[2],m[10]);origins.push(m[12],m[14],island.metadata.rx,island.metadata.seed);
      }
      this.water.setArray4('islands',transforms);this.water.setArray4('islandOrigins',origins);
    }
  }
}
