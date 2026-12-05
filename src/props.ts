import {AssetContainer,Scene,SceneLoader,TransformNode} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

export type PropName='container'|'barrier'|'sandbags'|'tank';
const FILES:Record<PropName,string>={container:'container-small.gltf',barrier:'barrier-large.gltf',sandbags:'sack-trench.gltf',tank:'tank.gltf'};

/**
 * Quaternius props, loaded once. Copies are instanced meshes that share geometry and materials.
 * A prop that fails to load is reported and skipped, so callers can fall back to boxes.
 */
export class PropLibrary {
  readonly ready:Promise<void>;
  private containers=new Map<PropName,AssetContainer>();
  constructor(scene:Scene){
    this.ready=Promise.all((Object.keys(FILES) as PropName[]).map(async name=>{
      try{
        const container=await SceneLoader.LoadAssetContainerAsync(`${import.meta.env.BASE_URL}assets/props/`,FILES[name],scene);
        this.containers.set(name,container);scene.onDisposeObservable.addOnce(()=>container.dispose());
      }catch(error){console.warn(`Prop ${name} unavailable`,error);}
    })).then(()=>{});
  }
  has(name:PropName){return this.containers.has(name);}
  /** Returns a new copy parented to `parent`, or undefined when the model is unavailable. */
  create(name:PropName,parent:TransformNode,scale=1){
    const container=this.containers.get(name);if(!container)return undefined;
    const entries=container.instantiateModelsToScene(node=>`${name}-${node}`,false,{doNotInstantiate:false});
    const root=entries.rootNodes[0] as TransformNode;root.parent=parent;root.scaling.scaleInPlace(scale);
    for(const mesh of root.getChildMeshes()){mesh.isPickable=false;mesh.receiveShadows=true;}
    return root;
  }
}
