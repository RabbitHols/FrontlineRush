import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {NullEngine,Scene,SceneLoader} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
const base=new URL('../public/assets/soldiers/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',base),'utf8'));
const meta=JSON.parse(await readFile(new URL('toon-animations.json',base),'utf8'));
const bytes=await readFile(new URL('toon-animations.bin',base));
const atlas=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
assert.equal(atlas.length,meta.width*meta.height*4);
assert.ok(atlas.every(Number.isFinite));
const engine=new NullEngine(),scene=new Scene(engine);
let maximumError=0;
try {
 for(const model of manifest.models){
  const data=await readFile(new URL(model.file,base));
  const container=await SceneLoader.LoadAssetContainerAsync('',new Uint8Array(data),scene,undefined,'.glb');
  container.addAllToScene();container.animationGroups.forEach(g=>g.stop());
  const mesh=container.meshes.find(m=>m.skeleton);
  assert.ok(mesh,model.file);assert.equal(mesh.getTotalIndices()/3,model.triangles);
  assert.equal(mesh.skeleton.bones.length,43);
  const weights=mesh.getVerticesData('matricesWeights');
  for(let i=0;i<weights.length;i+=4)assert.ok(Math.abs(weights[i]+weights[i+1]+weights[i+2]+weights[i+3]-1)<.001);
  assert.equal(container.animationGroups.length,17);
  if(model.file==='soldier-blue.glb'){
   for(const [name,clip] of Object.entries(meta.clips)){
    const group=container.animationGroups.find(g=>g.name===name);assert.ok(group,name);
    group.start(true);group.pause();
    for(const fraction of [0,.5,1]){
     const row=clip.from+Math.round((clip.to-clip.from)*fraction);
     group.goToFrame(group.from+(row-clip.from)/(clip.to-clip.from)*(group.to-group.from));
     for(const node of container.transformNodes)node.computeWorldMatrix(true);
     mesh.skeleton.prepare(true);
     const actual=mesh.skeleton.getTransformMatrices(mesh);
     const expected=atlas.subarray(row*meta.width*4,(row+1)*meta.width*4);
     for(let i=0;i<actual.length;i++)maximumError=Math.max(maximumError,Math.abs(actual[i]-expected[i]));
     assert.ok(maximumError<.0001,`${name} atlas differs from skeletal animation: ${maximumError}`);
    }
    group.stop();
   }
   const first=meta.clips.Run.from*meta.width*4,mid=(meta.clips.Run.from+22)*meta.width*4;
   assert.ok(atlas.subarray(first,first+meta.width*4).some((v,i)=>Math.abs(v-atlas[mid+i])>.05),'Run must actually move');
  }
  container.dispose();
 }
 console.log(JSON.stringify({passed:true,models:manifest.models.length,clips:Object.keys(meta.clips),maximumError}));
} finally {scene.dispose();engine.dispose();}
