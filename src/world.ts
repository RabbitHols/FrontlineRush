import {gateCopy} from './gate-presentation';
import {t} from './i18n';
import {InstanceBatch} from './instance-batch';
import { Engine, Scene, Color3, Color4, Vector3, FreeCamera, Camera, HemisphericLight, DirectionalLight, MeshBuilder, Mesh, StandardMaterial, TransformNode, DynamicTexture, ShadowGenerator } from '@babylonjs/core';
import type { Game,Obstacle } from './game';
import { Squad } from './squad';
import { SoldierAssets } from './soldier-assets';
import { CoastalEnvironment } from './environment';
import { PLAYER_SPEED } from './progression';
export class World {
  engine: Engine; scene: Scene; camera: FreeCamera;
  readonly ready: Promise<void>;
  assets: SoldierAssets;
  coast: CoastalEnvironment;
  private assetsLoaded = false;
  private shadows: ShadowGenerator;
  player: TransformNode; squad: Squad; enemyCrowd:Squad; playerBullets:InstanceBatch;tracerGlow:InstanceBatch;obstacleMeshes=new Map<number,TransformNode>(); shooterRings:InstanceBatch; healthBars=new Map<number,{root:TransformNode;fill:Mesh;ratio:number}>(); enemyMeshes = new Map<number, TransformNode>(); gateMeshes: TransformNode[] = [];
  private gateKey=''; private biomeId=0;
  enemyBulletMeshes = new Map<number, Mesh>();
  scenery: {node: TransformNode; z: number}[] = []; sparks: {mesh: Mesh; life: number; vx: number; vz: number}[] = [];
  mats: Record<string, StandardMaterial> = {}; shadow: StandardMaterial; previewDistance = 0;
  constructor(public canvas: HTMLCanvasElement, public game: Game) {
    this.engine = new Engine(canvas, true, {stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance'});
    this.engine.setHardwareScalingLevel(Math.max(1, window.devicePixelRatio / 1.5));
    this.scene = new Scene(this.engine); this.scene.clearColor = Color4.FromHexString('#86b9baff'); this.scene.fogMode = Scene.FOGMODE_LINEAR; this.scene.fogStart = 65; this.scene.fogEnd = 120; this.scene.fogColor = Color3.FromHexString('#86b9ba');
    this.camera = new FreeCamera('camera', new Vector3(0, 23, -15), this.scene); this.camera.setTarget(new Vector3(0, 0, 11)); this.camera.mode = Camera.PERSPECTIVE_CAMERA; this.camera.minZ = .1; this.camera.maxZ = 180;
    const light = new HemisphericLight('ambient', new Vector3(.3, 1, -.4), this.scene); light.intensity = .7; light.groundColor = Color3.FromHexString('#657180');
    const sun = new DirectionalLight('sun', new Vector3(-.6, -1, .6), this.scene); sun.intensity = 1.15; sun.position.set(-12, 25, -10); sun.shadowFrustumSize = 48; sun.shadowMinZ = 1; sun.shadowMaxZ = 100;
    this.shadows = new ShadowGenerator(1024, sun); this.shadows.usePercentageCloserFiltering = true; this.shadows.filteringQuality = ShadowGenerator.QUALITY_LOW; this.shadows.bias = .001; this.shadows.normalBias = .025; this.shadows.setDarkness(.3);
    for (const [name, hex] of Object.entries({ road:'#777f84', wall:'#405864', line:'#eee9da', edge:'#aab4ba', sand:'#d8ba87', cliff:'#be9568', water:'#377d9b', blue:'#1676ed', blueDark:'#2452a0', skin:'#ffdab2', helmet:'#83e5ff', black:'#1c3442', red:'#e24640', redDark:'#a62d32', yellow:'#fff2a1', white:'#ecf5e8', green:'#7eecad', gateBlue:'#57c9ed', gatePurple:'#b99aff', gateOrange:'#ffc06a', tree:'#5f8c74', trunk:'#8b7158' })) this.mats[name] = this.material(name, hex);
    this.mats.red.emissiveColor=Color3.FromHexString('#b5260b');
    this.mats.yellow.emissiveColor = Color3.FromHexString('#e8c35b');
    this.shadow = this.material('shadow', '#142c37'); this.shadow.alpha = .22; this.shadow.disableLighting = true;
    this.coast = new CoastalEnvironment(this.scene);
    this.environment();
    this.player = new TransformNode('squad', this.scene);
    this.assets = new SoldierAssets(this.scene);
    this.squad=new Squad(this.scene,this.player);
    this.enemyCrowd=new Squad(this.scene,new TransformNode('enemy-crowd',this.scene),'red');
    this.mats.cyan=this.material('tracer-cyan','#4ce8ff');this.mats.cyan.emissiveColor=Color3.FromHexString('#32d5ff');
    const core=this.material('tracer-core','#edffff');core.emissiveColor=Color3.FromHexString('#bcfcff');core.disableLighting=true;
    const halo=this.material('tracer-glow','#32b9ff');halo.emissiveColor=Color3.FromHexString('#32b9ff');halo.disableLighting=true;halo.alpha=.28;halo.alphaMode=Engine.ALPHA_ADD;
    const bullet=MeshBuilder.CreateSphere('player-projectiles',{diameter:1,segments:6},this.scene);bullet.material=core;this.playerBullets=new InstanceBatch(bullet);
    const trail=MeshBuilder.CreateSphere('projectile-glow',{diameter:1,segments:6},this.scene);trail.material=halo;this.tracerGlow=new InstanceBatch(trail);
    const ring=MeshBuilder.CreateTorus('shooter-rings',{diameter:1,thickness:.07,tessellation:12},this.scene);ring.material=this.mats.yellow;this.shooterRings=new InstanceBatch(ring);
    this.ready = Promise.all([this.assets.load(),this.coast.ready,this.squad.ready,this.enemyCrowd.ready]).then(() => {
      this.coast.configure(this.game.config);
      this.assetsLoaded = true;
      this.squad.reset();
      for(const mesh of [...this.squad.meshes,...this.enemyCrowd.meshes])this.shadows.addShadowCaster(mesh,false);
    });
    this.rebuild(); this.resize(); window.addEventListener('resize',()=>this.resize());
  }
  material(name: string, hex: string) { const mat=new StandardMaterial(name,this.scene);mat.diffuseColor=Color3.FromHexString(hex);mat.specularColor=Color3.Black();return mat; }
  box(name:string,w:number,h:number,d:number,mat:string,x:number,y:number,z:number,parent?:TransformNode){const mesh=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},this.scene);mesh.material=this.mats[mat];mesh.position.set(x,y,z);if(parent)mesh.parent=parent;return mesh;}
  groundShadow(parent:TransformNode,size=1){const m=MeshBuilder.CreateDisc('shadow',{radius:size,tessellation:16},this.scene);m.rotation.x=Math.PI/2;m.position.y=.04;m.scaling.y=.65;m.material=this.shadow;m.parent=parent;}
  soldier(enemy:boolean){
    const root = this.assets.create(enemy);
    root.scaling.setAll(.8);
    this.groundShadow(root,.46);
    for(const mesh of root.getChildMeshes())if(mesh.name!=='shadow')this.shadows.addShadowCaster(mesh, false);
    if(enemy)root.rotation.y=Math.PI;
    return root;
  }
  healthBar(id:number){
    const root=new TransformNode('giant-health',this.scene);root.billboardMode=Mesh.BILLBOARDMODE_ALL;
    const bg=MeshBuilder.CreatePlane('health-background',{width:3.1,height:.42,sideOrientation:Mesh.DOUBLESIDE},this.scene);bg.parent=root;bg.material=this.mats.black;
    const fill=MeshBuilder.CreatePlane('health-fill',{width:2.9,height:.25,sideOrientation:Mesh.DOUBLESIDE},this.scene);fill.parent=root;fill.position.z=-.03;fill.material=this.mats.green;
    const bar={root,fill,ratio:1};this.healthBars.set(id,bar);return bar;
  }
  environment(){
    this.box('bridge',11,.6,160,'edge',0,-.35,55);
    this.box('road',9.8,.12,160,'road',0,.01,55).receiveShadows = true;
    for(const x of [-4.7,4.7]) this.box('shoulder',.09,.025,160,'line',x,.09,55);
    for(let i=0;i<30;i++){
      const node=new TransformNode('road-marking',this.scene);this.box('dash',.11,.03,2,'line',0,.09,0,node); this.scenery.push({node,z:i*6});
    }
    for(let i=0;i<26;i++){
      for(const side of [-1,1]){
        const node=new TransformNode('barrier',this.scene); node.position.x=side*5.2;
        this.box('rail',.25,.55,3.5,i%2?'edge':'black',0,.35,0,node);
        this.box('post',.4,1,.4,'edge',0,.45,1.7,node);
        this.scenery.push({node,z:i*7});
      }
    }
  }

  gate(index:number){
    const data=this.game.gates[index];const root=new TransformNode('gate',this.scene);
    for(const [side,choice] of [[-1,data.left],[1,data.right]] as const){
      const x=side*2.35;const copy=gateCopy(choice,this.game.soldiers);const color=choice.weapon==='piercing'?'gatePurple':choice.weapon==='heavy'?'gateOrange':choice.op==='×'?'green':'gateBlue';
      this.box('gate-post',.14,3.6,.16,color,x-2.15,1.8,0,root);this.box('gate-post',.14,3.6,.16,color,x+2.15,1.8,0,root);
      this.box('gate-top',4.4,.15,.2,color,x,3.6,0,root);
      const pane=this.box('field',4.15,3.2,.04,color,x,1.8,0,root);const mat=this.mats[color].clone('transparent-gate');mat.alpha=.14;mat.backFaceCulling=false;pane.material=mat;
      const texture=new DynamicTexture('gate-label',{width:512,height:256},this.scene,false);const ctx=texture.getContext() as CanvasRenderingContext2D;
      ctx.fillStyle=choice.weapon==='piercing'?'#d5c3ff':choice.weapon==='heavy'?'#ffcd8b':choice.op==='×'?'#adffd0':'#bdefff';ctx.fillRect(0,0,512,256);
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#153645';
      ctx.font='900 38px Arial';ctx.fillText(copy.title,256,38,478);
      ctx.fillStyle=choice.weapon?'#8a2540':'#153645';ctx.font=choice.weapon?'900 76px Arial':'900 110px Arial';ctx.fillText(choice.weapon?copy.cost:choice.op+choice.value,256,124,478);
      ctx.fillStyle='#153645';ctx.font='800 32px Arial';ctx.fillText(copy.detail,256,220,478);texture.update();
      const label=MeshBuilder.CreatePlane('label',{width:3.6,height:1.8,sideOrientation:Mesh.DOUBLESIDE},this.scene);label.position.set(x,2.55,-.08);label.parent=root;const labelMat=new StandardMaterial('labelMat',this.scene);labelMat.diffuseTexture=texture;labelMat.emissiveColor=Color3.White();labelMat.disableLighting=true;label.material=labelMat;
    }
    return root;
  }
  private syncGates(){
    const key=this.game.gates.map(g=>`${g.id}:${[g.left,g.right].map(c=>c.weapon&&this.game.soldiers<=c.value?1:0).join('')}`).join(',');if(key===this.gateKey)return;this.gateKey=key;
    for(const root of this.gateMeshes){for(const mesh of root.getChildMeshes())if(mesh.name==='label'||mesh.name==='field')mesh.material?.dispose(false,true);root.dispose();}
    this.gateMeshes=this.game.gates.map((_,i)=>this.gate(i));
  }
  private obstacle(data:Obstacle){
    const root=new TransformNode('obstacle-row',this.scene);root.metadata={lanes:new Map<number,TransformNode>()};
    for(const [lane,choice] of [[-1,data.left],[1,data.right]] as const){
      if(choice.kind==='open')continue;
      const node=new TransformNode(choice.kind,this.scene);node.parent=root;node.position.x=lane*2.35;root.metadata.lanes.set(lane,node);
      if(choice.kind==='wall'){
        this.box('solid-wall',4.05,2.7,.7,'wall',0,1.35,0,node);
        this.box('wall-base',4.3,.35,1,'black',0,.18,0,node);
        for(let i=0;i<7;i++){const stripe=this.box('wall-warning',.27,1.15,.04,i%2?'yellow':'black',(i-3)*.52,.9,-.38,node);stripe.rotation.z=-.42;}
      }else{
        for(const x of [-1.85,1.85])this.box('barrier-post',.18,1.65,.23,'red',x,.82,0,node);
        for(const y of [.5,1.05]){this.box('breakable-bar',3.85,.19,.16,'red',0,y,0,node);for(let i=0;i<7;i++)this.box('bar-stripe',.22,.20,.18,'white',(i-3)*.5,y,0,node);}
      }
      const texture=new DynamicTexture('obstacle-label',{width:512,height:160},this.scene,false),ctx=texture.getContext() as CanvasRenderingContext2D;
      ctx.fillStyle=choice.kind==='wall'?'#243745':'#b8352a';ctx.fillRect(0,0,512,160);ctx.font='900 100px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff4d8';ctx.fillText(choice.kind==='wall'?(lane<0?t('MURO')+' →':'← '+t('MURO')):'−'+choice.cost,256,86,480);texture.update();
      const label=MeshBuilder.CreatePlane('obstacle-label',{width:choice.kind==='wall'?3.5:2,height:.9,sideOrientation:Mesh.DOUBLESIDE},this.scene);label.parent=node;label.position.set(0,choice.kind==='wall'?2.15:1.95,-.42);
      const mat=new StandardMaterial('obstacle-label',this.scene);mat.diffuseTexture=texture;mat.emissiveColor=Color3.White();mat.disableLighting=true;label.material=mat;
    }
    return root;
  }
  private disposeObstacle(root:TransformNode){for(const m of root.getChildMeshes())if(m.name==='obstacle-label')m.material?.dispose(false,true);root.dispose();}
  private syncObstacles(dt:number){
    const live=new Set(this.game.obstacles.map(o=>o.id));for(const [id,root] of this.obstacleMeshes)if(!live.has(id)){this.disposeObstacle(root);this.obstacleMeshes.delete(id);}
    for(const obstacle of this.game.obstacles){let root=this.obstacleMeshes.get(obstacle.id);if(!root){root=this.obstacle(obstacle);this.obstacleMeshes.set(obstacle.id,root);}root.position.z=obstacle.distance-this.game.distance+3;root.setEnabled(root.position.z<75);
      if(obstacle.brokenLane){const broken=root.metadata.lanes.get(obstacle.brokenLane) as TransformNode|undefined;if(broken){broken.rotation.x+=(1.5-broken.rotation.x)*Math.min(1,dt*10);broken.position.y+=(-1-broken.position.y)*Math.min(1,dt*8);}}
    }
  }
  flash(x:number,y:number,z:number){if(this.sparks.length>=140)return;const mesh=MeshBuilder.CreateSphere('muzzle-flash',{diameter:1,segments:6},this.scene);mesh.material=this.mats.yellow;mesh.position.set(x,y,z);mesh.scaling.setAll(.28);this.sparks.push({mesh,life:.13,vx:0,vz:0});}
  rebuild(){
    this.squad.reset();this.enemyCrowd.reset();this.playerBullets.clear();this.tracerGlow.clear();this.shooterRings.clear();for(const root of this.obstacleMeshes.values())this.disposeObstacle(root);this.obstacleMeshes.clear();for(const bar of this.healthBars.values())bar.root.dispose();this.healthBars.clear();
    this.biomeId=0;for(const spark of this.sparks)spark.mesh.dispose();this.sparks=[];
    for(const mesh of this.enemyMeshes.values()){for(const part of mesh.getChildMeshes())this.shadows.removeShadowCaster(part,false);mesh.dispose();}this.enemyMeshes.clear();
    for(const mesh of this.enemyBulletMeshes.values())mesh.dispose();this.enemyBulletMeshes.clear();
    this.gateKey='reset';this.syncGates();
  }
  resize(){this.engine.resize();this.camera.fov = window.innerWidth < 700 ? .86 : .78;}
  get inputWidth(){return 2 * Math.tan(this.camera.fov / 2) * 29 * this.canvas.clientWidth / this.canvas.clientHeight;}
  get inputDepth(){return 2 * Math.tan(this.camera.fov / 2) * 29 / Math.sin(.72);}
  burst(x:number,z:number,color:string,count=6){for(let i=0;i<count&&this.sparks.length<140;i++){const m=this.box('spark',.15,.15,.15,color,x,.8,z);this.sparks.push({mesh:m,life:.35+Math.random()*.25,vx:(Math.random()-.5)*8,vz:(Math.random()-.5)*8});}}
  update(dt:number,time:number){
    const g=this.game;const ready=g.phase==='ready';const distance=g.distance;
    const cameraX=ready && window.innerWidth>700 ? -7 : 0;
    const crowdZoom=Math.min(1,Math.max(0,(Math.sqrt(Math.max(g.soldiers,this.squad.count+this.squad.pendingLosses))-4)/8));
    const cameraBlend=Math.min(1,dt*4);
    this.camera.position.x+=(cameraX-this.camera.position.x)*cameraBlend;
    this.camera.position.y+=(23+crowdZoom*3-this.camera.position.y)*cameraBlend;
    this.camera.position.z+=(-15-crowdZoom*4-this.camera.position.z)*cameraBlend;
    this.camera.setTarget(new Vector3(this.camera.position.x,0,11-crowdZoom*4));
    this.syncGates();this.syncObstacles(dt);
    if(this.biomeId!==g.config.id){this.biomeId=g.config.id;this.coast.configure(g.config);this.scene.fogColor=Color3.FromHexString(g.config.fog);this.scene.clearColor=Color4.FromHexString(g.config.fog+'ff');}
    this.coast.update(distance,time);
    for(const item of this.scenery)item.node.position.z=((item.z-distance)%180+180)%180-15;
    this.player.position.set(g.troops.center(g.x),0,3+g.offset);
    this.squad.display(g.troops.units,dt,g.elapsed,g.phase==='playing');
    g.gates.forEach((gate,i)=>{const m=this.gateMeshes[i];m.setEnabled(!gate.passed && gate.distance-distance<75);m.position.z=gate.distance-distance+3;});
    const visibleEnemies=g.enemies.filter(e=>!e.dead&&e.distance-distance<65&&e.distance-distance>-4);
    const infantry=visibleEnemies.filter(e=>!e.boss);
    this.enemyCrowd.display(infantry.map(e=>({id:e.id,x:e.x,z:e.distance-distance+3,scale:e.scale})),dt,g.elapsed*1.6,g.phase==='playing',Math.PI);
    this.shooterRings.update(infantry.filter(e=>e.shooter),e=>{const s=e.scale*(e.fireTimer<.25?1.35:1);return {x:e.x,y:.12,z:e.distance-distance+3,sx:s,sy:s,sz:s};});
    const giants=new Set(visibleEnemies.filter(e=>e.boss).map(e=>e.id));
    for(const [id,root] of this.enemyMeshes)if(!giants.has(id)){for(const part of root.getChildMeshes())this.shadows.removeShadowCaster(part,false);root.dispose();this.enemyMeshes.delete(id);this.healthBars.get(id)?.root.dispose();this.healthBars.delete(id);}
    for(const enemy of visibleEnemies){
      if(!enemy.boss)continue;
      let mesh=this.enemyMeshes.get(enemy.id);
      if(!mesh&&this.assetsLoaded){mesh=this.soldier(true);mesh.scaling.setAll(enemy.scale);this.enemyMeshes.set(enemy.id,mesh);this.healthBar(enemy.id);}
      if(mesh){
        mesh.position.set(enemy.x,0,enemy.distance-distance+3);mesh.rotation.y=Math.PI;
        this.assets.animate(mesh,g.elapsed*.55,g.phase==='playing',false,.65);
        const bar=this.healthBars.get(enemy.id)!;bar.root.position.set(enemy.x,enemy.scale*2.1+.55,enemy.distance-distance+3);
        bar.ratio=Math.max(0,enemy.hp/enemy.maxHp);bar.fill.scaling.x=Math.max(.001,bar.ratio);bar.fill.position.x=-1.45*(1-bar.ratio);bar.fill.material=this.mats[bar.ratio>.5?'green':bar.ratio>.2?'yellow':'red'];
      }
    }
    const hostile=new Set(g.enemyBullets.map(b=>b.id));
    for(const [id,m]of this.enemyBulletMeshes)if(!hostile.has(id)){m.dispose();this.enemyBulletMeshes.delete(id);}
    for(const b of g.enemyBullets){let m=this.enemyBulletMeshes.get(b.id);if(!m){m=this.box('hostile-bullet',.19,.19,.85,'red',0,.85,0);this.enemyBulletMeshes.set(b.id,m);}m.position.set(b.x,.85,b.distance-distance+3);m.rotation.y=Math.atan2(b.vx,b.vz);}
    this.playerBullets.update(g.bullets,b=>({x:b.x,y:b.y??.83,z:b.distance-distance+3,sx:b.weapon==='heavy'?.16:.10,sy:b.weapon==='heavy'?.16:.10,sz:b.weapon==='heavy'?1.2:.85}));
    this.tracerGlow.update(g.bullets,b=>({x:b.x,y:b.y??.83,z:b.distance-distance+2.55,sx:b.weapon==='heavy'?.32:.24,sy:b.weapon==='heavy'?.32:.24,sz:b.weapon==='piercing'?2.6:1.65}));
    for(let i=this.sparks.length-1;i>=0;i--){const s=this.sparks[i];s.life-=dt;s.mesh.position.x+=s.vx*dt;s.mesh.position.z+=s.vz*dt-(g.phase==='playing'?PLAYER_SPEED*dt:0);s.mesh.position.y+=dt;s.mesh.scaling.setAll(Math.max(.01,s.life*2));if(s.life<=0){s.mesh.dispose();this.sparks.splice(i,1);}}
  }
}
