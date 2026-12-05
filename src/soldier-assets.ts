import { AnimationGroup, AssetContainer, RawTexture, Scene, SceneLoader, Texture, TransformNode } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

export type ToonClip = {from:number;to:number;fps:number;duration:number};
export type ToonAtlas = {texture:RawTexture;clips:Record<string,ToonClip>};
const libraries = new WeakMap<Scene, Map<string,Promise<AssetContainer>>>();
const atlases = new WeakMap<Scene, Promise<ToonAtlas>>();

/** One source container per team/loadout, shared by crowds and individual giants. */
export function loadSoldier(scene:Scene, name:string) {
  let library=libraries.get(scene);
  if(!library){library=new Map();libraries.set(scene,library);}
  let pending=library.get(name);
  if(!pending){
    pending=SceneLoader.LoadAssetContainerAsync(`${import.meta.env.BASE_URL}assets/soldiers/`,`soldier-${name}.glb`,scene).then(container=>{
      for(const group of container.animationGroups)group.stop();
      scene.onDisposeObservable.addOnce(()=>container.dispose());
      return container;
    });
    library.set(name,pending);
  }
  return pending;
}

/** The original skeletal clips, baked once offline and sampled independently per troop. */
export function loadToonAtlas(scene:Scene) {
  let pending=atlases.get(scene);
  if(!pending){
    pending=(async()=>{
      const base=`${import.meta.env.BASE_URL}assets/soldiers/`;
      const [metaResponse,dataResponse]=await Promise.all([fetch(base+'toon-animations.json'),fetch(base+'toon-animations.bin')]);
      if(!metaResponse.ok||!dataResponse.ok)throw new Error('Unable to load Toon Shooter animations');
      const meta=await metaResponse.json() as {width:number;height:number;clips:Record<string,ToonClip>};
      const data=new Float32Array(await dataResponse.arrayBuffer());
      if(data.length!==meta.width*meta.height*4)throw new Error('Invalid Toon Shooter animation atlas');
      const texture=RawTexture.CreateRGBATexture(data,meta.width,meta.height,scene,false,false,Texture.NEAREST_SAMPLINGMODE,1);
      texture.name='toon-shooter-bone-animations';
      scene.onDisposeObservable.addOnce(()=>texture.dispose());
      return {texture,clips:meta.clips};
    })();
    atlases.set(scene,pending);
  }
  return pending;
}

type AnimatedSoldier={groups:Map<string,AnimationGroup>;active?:AnimationGroup};
export class SoldierAssets {
  private blue!:AssetContainer;
  private red!:AssetContainer;
  private heavy!:AssetContainer;
  private actors=new WeakMap<TransformNode,AnimatedSoldier>();
  private id=0;
  constructor(private scene:Scene){}
  async load(){
    [this.blue,this.red,this.heavy]=await Promise.all(['blue','red','blue-heavy'].map(name=>loadSoldier(this.scene,name)));
  }
  create(enemy=false,heavy=false){
    const prefix=`soldier-${this.id++}:`;
    const container=enemy?this.red:heavy?this.heavy:this.blue;
    const entries=container.instantiateModelsToScene(name=>prefix+name,false,{doNotInstantiate:true});
    const root=new TransformNode(enemy?'red-soldier':'blue-soldier',this.scene);
    for(const node of entries.rootNodes)node.parent=root;
    const groups=new Map(entries.animationGroups.map((group,i)=>[container.animationGroups[i].name,group]));
    this.actors.set(root,{groups});
    root.metadata={asset:`soldier-${enemy?'red':heavy?'blue-heavy':'blue'}.glb`,source:'Quaternius Toon Shooter',animations:[...groups.keys()]};
    root.onDisposeObservable.addOnce(()=>{
      for(const group of entries.animationGroups)group.dispose();
      for(const skeleton of entries.skeletons)skeleton.dispose();
    });
    this.animate(root,0,false,false);
    return root;
  }
  animate(root:TransformNode,time:number,running:boolean,firing:boolean,strideScale=1){
    this.pose(root,time*(running?strideScale:1),running?(firing?'RunFire':'Run'):(firing?'Fire':'Idle'));
  }
  pose(root:TransformNode,time:number,name:string,loop=true){
    const actor=this.actors.get(root);if(!actor)return;
    const group=actor.groups.get(name);if(!group)return;
    if(actor.active!==group){actor.active?.stop();group.start(true);group.pause();actor.active=group;}
    // Sample the game clock explicitly: UI/YouTube pauses never advance the rig.
    const fps=group.targetedAnimations[0].animation.framePerSecond;
    const duration=(group.to-group.from)/fps;
    group.goToFrame(group.from+(loop?time%duration:Math.min(duration,time))*fps);
  }
}
