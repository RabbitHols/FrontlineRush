import { Engine, Scene, ArcRotateCamera, Vector3, Color3, Color4, HemisphericLight, DirectionalLight, ShadowGenerator, MeshBuilder, StandardMaterial } from '@babylonjs/core';
import { SoldierAssets } from './soldier-assets';

const canvas = document.getElementById('models') as HTMLCanvasElement;
const engine = new Engine(canvas,true);
engine.setHardwareScalingLevel(Math.max(1,window.devicePixelRatio/1.5));
const scene = new Scene(engine);
scene.clearColor = Color4.FromHexString('#152534ff');
const camera = new ArcRotateCamera('studio-camera', 1.05, 1.12, window.innerWidth<600?7.3:6.7, new Vector3(0,1.05,0),scene);
camera.attachControl(canvas,true);camera.lowerRadiusLimit=3.5;camera.upperRadiusLimit=12;camera.lowerBetaLimit=.3;camera.upperBetaLimit=1.5;camera.wheelPrecision=50;camera.panningSensibility=0;
const ambient = new HemisphericLight('fill',new Vector3(0,1,0),scene);ambient.intensity=.8;ambient.groundColor=Color3.FromHexString('#354e67');
const sun = new DirectionalLight('key',new Vector3(-.6,-1,-.8),scene);sun.position.set(6,9,7);sun.intensity=2.1;sun.shadowFrustumSize=8;
const shadows = new ShadowGenerator(2048,sun);shadows.usePercentageCloserFiltering=true;shadows.bias=.001;shadows.normalBias=.02;
const floor=MeshBuilder.CreateGround('floor',{width:200,height:200},scene);floor.position.y=-.02;floor.receiveShadows=true;
const mat=new StandardMaterial('floor-material',scene);mat.diffuseColor=Color3.FromHexString('#253d50');mat.specularColor=Color3.Black();floor.material=mat;
let motion='run',rotate=false,motionTime=0;
document.querySelectorAll<HTMLButtonElement>('[data-motion]').forEach(button=>button.onclick=()=>{motion=button.dataset.motion!;motionTime=0;document.querySelectorAll('[data-motion]').forEach(x=>x.classList.toggle('active',x===button));});
document.getElementById('rotate')!.onclick=()=>{rotate=!rotate;document.getElementById('rotate')!.classList.toggle('active',rotate);};
const assets=new SoldierAssets(scene);
const units: ReturnType<SoldierAssets['create']>[]=[];
assets.load().then(()=>{
  const blue=assets.create(),red=assets.create(true);blue.position.x=-.8;red.position.x=.8;
  units.push(blue,red);
  for(const unit of units)for(const mesh of unit.getChildMeshes())shadows.addShadowCaster(mesh);
  document.getElementById('status')!.textContent='Quaternius · 6.956 triangoli · scheletro animato · 17 animazioni';
}).catch(error=>{console.error(error);document.getElementById('status')!.textContent='Impossibile caricare i modelli. Ricarica la pagina.';});
let time=0;
engine.runRenderLoop(()=>{
  const dt=Math.min(.05,engine.getDeltaTime()/1000);time+=dt;motionTime+=dt;
  if(rotate)camera.alpha+=dt*.25;
  units.forEach((unit,i)=>{
    const clip=motion==='death'?'Death':motion==='runfire'?'RunFire':motion==='run'?'Run':motion==='fire'?'Fire':'Idle';
    assets.pose(unit,motionTime+(motion==='death'?0:i*.13),clip,motion!=='death');
  });
  scene.render();
});
window.addEventListener('resize',()=>engine.resize());
