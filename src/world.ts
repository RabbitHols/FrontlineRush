import {AMMO_REFILL} from './ammo';
import {renderScaling} from './render-resolution';
import {entryPose} from './encounter-sequence';
import {gateCopy} from './gate-presentation';
import {t} from './i18n';
import {InstanceBatch} from './instance-batch';
import {CombatEffects} from './combat-effects';
import {DistantCrowd} from './distant-crowd';
import { Engine, Scene, Color3, Color4, Vector3, FreeCamera, Camera, HemisphericLight, DirectionalLight, MeshBuilder, Mesh, StandardMaterial, TransformNode, DynamicTexture, ShadowGenerator } from '@babylonjs/core';
import { BARRICADE_DISPLAY,type Game,type Obstacle,type ShootPowerup,type Pickup,type Enemy } from './game';
import type { GateChoice } from './weapons';
import { PropLibrary } from './props';
import { Squad } from './squad';
import { SoldierAssets } from './soldier-assets';
import { CoastalEnvironment } from './environment';
import { PLAYER_SPEED } from './progression';
/** Nearest infantry drawn with the full animated model; the rest of a horde uses a light figure. */
export const FULL_ENEMIES=120;
export const MAX_AIRBORNE=48;
/** Chase camera, tuned for portrait phones. */
export const CAMERA={height:48,back:-52,target:8};
const SPARK_LIMIT=360;
type Spark={x:number;y:number;z:number;vx:number;vy:number;vz:number;life:number;color:string};
export class World {
  engine: Engine; scene: Scene; camera: FreeCamera;
  readonly ready: Promise<void>;
  assets: SoldierAssets;
  coast: CoastalEnvironment;
  private assetsLoaded = false;
  private cameraFocus=CAMERA.target;
  private shadows: ShadowGenerator;
  player: TransformNode; squad: Squad; enemyCrowd:Squad; combat:CombatEffects;obstacleMeshes=new Map<number,TransformNode>(); shooterRings:InstanceBatch;dropRings:InstanceBatch; healthBars=new Map<number,{root:TransformNode;fill:Mesh;ratio:number}>(); enemyMeshes = new Map<number, TransformNode>(); gateMeshes: TransformNode[] = [];
  private gateKey=''; private biomeId=0;
  props:PropLibrary;
  barricadeMeshes=new Map<number,TransformNode>();
  private ammoBoxes!:InstanceBatch;private ammoLabels!:InstanceBatch;
  private pickupBlocks!:InstanceBatch;private pickupFaces=new Map<number,InstanceBatch>();
  /** Far horde units: one low-poly figure per unit, all in one draw call. */
  farCrowd!:DistantCrowd;
  private crowdShadows!:InstanceBatch;
  private allyTank:TransformNode|undefined;
  private sparkBatches=new Map<string,InstanceBatch>();
  get playerBullets(){return this.combat.rounds;}
  get tracerGlow(){return this.combat.trails;}
  get specialBullets(){return this.combat.heavyRounds;}
  get specialGlow(){return this.combat.heavyTrails;}
  get enemyBulletMeshes(){return this.combat.enemyBulletMeshes;}
  powerupMeshes=new Map<number,TransformNode>();
  private alliedGiant:TransformNode|undefined;
  bridgeMeshes=new Map<number,TransformNode>();
  private syncBridges(){
    const live=new Set(this.game.bridges.map(b=>b.id));
    for(const [id,root] of this.bridgeMeshes)if(!live.has(id)){root.dispose();this.bridgeMeshes.delete(id);}
    for(const bridge of this.game.bridges){
      let root=this.bridgeMeshes.get(bridge.id);
      if(!root){
        root=new TransformNode('overpass',this.scene);this.bridgeMeshes.set(bridge.id,root);
        const hole=bridge.lane*2.35,depth=16;
        for(const [left,right] of [[-15,hole-2],[hole+2,15]]){
          this.box('overpass-deck',right-left,.5,depth,'road',(left+right)/2,5.25,depth/2-.6,root);
          this.box('overpass-edge',right-left,.35,.2,'edge',(left+right)/2,5.7,-.6,root);
          for(let x=left+.5;x<right-.3;x+=1.5)this.box('overpass-mark',.7,.02,.14,'yellow',x,5.51,.1,root);
        }
        for(const x of [-6.4,6.4]){
          this.box('overpass-pillar',.65,5.1,.8,'wall',x,2.55,1.5,root);
          this.box('overpass-pillar',.65,5.1,.8,'wall',x,2.55,13,root);
        }
        for(const x of [hole-2,hole+2])this.box('broken-edge',.16,.25,depth,'yellow',x,5.52,depth/2-.6,root);
      }
      root.position.z=bridge.distance-this.game.distance+3;
    }
  }
  private syncPowerups(){
    const visible=this.game.powerups.filter(p=>!p.collected&&p.hp>0);
    const live=new Set(visible.map(p=>p.id));
    for(const [id,root] of this.powerupMeshes)if(!live.has(id)){for(const m of root.getChildMeshes())if(m.name==='powerup-label')m.material?.dispose(false,true);root.dispose();this.powerupMeshes.delete(id);}
    for(const data of visible){
      let root=this.powerupMeshes.get(data.id);
      if(!root){
        root=new TransformNode('shootable-powerup',this.scene);
        if(!this.props.create('container',root,.9))this.box('powerup-crate',2.2,1.3,1.2,'gateBlue',0,.75,0,root);
        if(data.reward==='tank'){const tank=this.props.create('tank',root,.8);if(tank)tank.position.y=2;}
        const texture=new DynamicTexture('powerup-counter',{width:512,height:320},this.scene,false);
        const mat=new StandardMaterial('powerup-label',this.scene);mat.diffuseTexture=texture;mat.emissiveColor=Color3.White();mat.disableLighting=true;
        const label=MeshBuilder.CreatePlane('powerup-label',{width:3.3,height:2.1,sideOrientation:Mesh.DOUBLESIDE},this.scene);label.parent=root;label.position.set(0,data.reward==='tank'?4.6:3.3,-1.1);label.material=mat;
        root.metadata={texture,key:''};this.powerupMeshes.set(data.id,root);
      }
      root.position.set(data.lane*2.35,0,data.distance-this.game.distance+3);root.setEnabled(root.position.z<75);
      const key=data.hp+':'+data.reward;
      if(root.metadata.key!==key){
        const texture=root.metadata.texture as DynamicTexture,ctx=texture.getContext() as CanvasRenderingContext2D;
        ctx.fillStyle='#1676ed';ctx.fillRect(0,0,512,320);ctx.textAlign='center';ctx.fillStyle='#ffffff';
        ctx.font='900 43px Arial';ctx.fillText(t(data.reward==='tank'?'CARRO ARMATO':data.reward==='giant'?'GIGANTE':data.reward==='heavy'?'COLPI PESANTI':data.reward==='grenade'?'LANCIABOMBE':'Rinforzi'),256,58,480);
        ctx.font='900 164px Arial';ctx.strokeStyle='#10427f';ctx.lineWidth=7;ctx.strokeText(String(data.hp),256,238);ctx.fillText(String(data.hp),256,238);
        texture.update();root.metadata.key=key;
      }
    }
  }
  airborne:{id:number;x:number;z:number;y:number;scale:number;age:number;vx:number;vz:number;vy:number;spin:number;yaw:number;heading:number;roll:number}[]=[];
  blasts:{mesh:Mesh;age:number}[]=[];
  launchEnemy(id:number,x:number,z:number,scale:number,blastX:number,blastZ:number){
    if(this.airborne.length>=MAX_AIRBORNE||z>100||z< -8)return;
    // Stable per-unit variation breaks up rows instead of translating a whole formation.
    const random=(salt:number)=>{const n=Math.sin(id*127.1+salt*311.7)*43758.5453;return n-Math.floor(n);};
    const dx=x-blastX,dz=z-blastZ;
    const angle=Math.atan2(dz,dx)+(random(1)-.5)*1.5;
    const direction=Math.abs(dx)<.2?(random(2)<.5?-1:1):Math.sign(dx);
    this.airborne.push({id,x,z,y:0,scale,age:0,
      vx:direction*(7+random(3)*6),vz:Math.sin(angle)*(3+random(4)*6),
      vy:7+random(5)*5,spin:(random(6)<.5?-1:1)*(4+random(7)*8),
      yaw:(random(8)-.5)*10,heading:random(9)*.6,roll:0});
  }
  explosion(x:number,z:number){
    this.burst(x,z,'yellow',22);
    const mesh=MeshBuilder.CreateTorus('blast-wave',{diameter:1,thickness:.15,tessellation:24},this.scene);
    mesh.material=this.mats.yellow;mesh.position.set(x,.2,z);this.blasts.push({mesh,age:0});
  }
  reinforcementPulse(x:number,z:number){
    if(this.blasts.length>=24)return;
    const ring=MeshBuilder.CreateTorus('reinforcement-pulse',{diameter:1.4,thickness:.08,tessellation:24},this.scene);
    ring.material=this.mats.helmet;ring.position.set(x,.12,z);this.blasts.push({mesh:ring,age:0});
  }
  scenery: {node: TransformNode; z: number}[] = []; sparks: Spark[] = [];
  mats: Record<string, StandardMaterial> = {}; shadow: StandardMaterial; previewDistance = 0;
  constructor(public canvas: HTMLCanvasElement, public game: Game) {
    this.engine = new Engine(canvas, true, {stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance'});
    this.scene = new Scene(this.engine); this.scene.clearColor = Color4.FromHexString('#86b9baff'); this.scene.fogMode = Scene.FOGMODE_LINEAR; this.scene.fogStart = 110; this.scene.fogEnd = 175; this.scene.fogColor = Color3.FromHexString('#86b9ba');
    this.camera = new FreeCamera('camera', new Vector3(0, CAMERA.height, CAMERA.back), this.scene); this.camera.setTarget(new Vector3(0, 0, CAMERA.target)); this.camera.mode = Camera.PERSPECTIVE_CAMERA; this.camera.minZ = .1; this.camera.maxZ = 230;
    const light = new HemisphericLight('ambient', new Vector3(.3, 1, -.4), this.scene); light.intensity = .7; light.groundColor = Color3.FromHexString('#657180');
    const sun = new DirectionalLight('sun', new Vector3(-.6, -1, .6), this.scene); sun.intensity = 1.15; sun.position.set(-12, 25, -10); sun.shadowFrustumSize = 48; sun.shadowMinZ = 1; sun.shadowMaxZ = 100;
    this.shadows = new ShadowGenerator(1024, sun); this.shadows.usePercentageCloserFiltering = true; this.shadows.filteringQuality = ShadowGenerator.QUALITY_LOW; this.shadows.bias = .001; this.shadows.normalBias = .025; this.shadows.setDarkness(.3);
    for (const [name, hex] of Object.entries({ road:'#777f84', wall:'#405864', line:'#eee9da', edge:'#aab4ba', sand:'#d8ba87', cliff:'#be9568', water:'#377d9b', blue:'#1676ed', blueDark:'#2452a0', skin:'#ffdab2', helmet:'#83e5ff', black:'#1c3442', red:'#e24640', redDark:'#a62d32', yellow:'#fff2a1', white:'#ecf5e8', green:'#7eecad', gateBlue:'#1676ed', gateGold:'#ffc23d', gatePurple:'#b99aff', gateOrange:'#ffc06a', tree:'#5f8c74', trunk:'#8b7158' })) this.mats[name] = this.material(name, hex);
    this.mats.hostile=this.material('hostile-tracer','#ff693d');this.mats.hostile.emissiveColor=Color3.FromHexString('#ff4b18');this.mats.hostile.disableLighting=true;
    this.mats.red.emissiveColor=Color3.FromHexString('#b5260b');
    this.mats.yellow.emissiveColor = Color3.FromHexString('#e8c35b');
    this.shadow = this.material('shadow', '#142c37'); this.shadow.alpha = .22; this.shadow.disableLighting = true;
    this.coast = new CoastalEnvironment(this.scene);
    this.environment();
    this.player = new TransformNode('squad', this.scene);
    this.assets = new SoldierAssets(this.scene);
    this.squad=new Squad(this.scene,this.player);
    this.enemyCrowd=new Squad(this.scene,new TransformNode('enemy-crowd',this.scene),'red');
    this.combat=new CombatEffects(this.scene);
    this.props=new PropLibrary(this.scene);
    const block=MeshBuilder.CreateBox('pickup-blocks',{width:3.85,height:1.3,depth:.3},this.scene);block.material=this.mats.blueDark;this.pickupBlocks=new InstanceBatch(block);
    const ammoBox=MeshBuilder.CreateBox('ammo-crates',{width:1.55,height:.9,depth:1.05},this.scene);
    ammoBox.material=this.material('ammo-crate','#4b7546');this.ammoBoxes=new InstanceBatch(ammoBox);
    const ammoTexture=new DynamicTexture('ammo-label',{width:256,height:160},this.scene,false),ac=ammoTexture.getContext() as CanvasRenderingContext2D;
    ac.fillStyle='#324d2d';ac.fillRect(0,0,256,160);ac.strokeStyle='#ffdd83';ac.lineWidth=7;ac.strokeRect(4,4,248,152);
    ac.fillStyle='#ffdd83';for(let i=0;i<3;i++){const x=43+i*25;ac.fillRect(x,64,16,50);ac.beginPath();ac.moveTo(x,64);ac.lineTo(x+8,40);ac.lineTo(x+16,64);ac.fill();}
    ac.font='900 62px Arial';ac.textAlign='center';ac.textBaseline='middle';ac.fillText('+'+AMMO_REFILL,181,86,120);ammoTexture.update();
    const ammoMat=new StandardMaterial('ammo-label',this.scene);ammoMat.diffuseTexture=ammoTexture;ammoMat.emissiveColor=Color3.White();ammoMat.disableLighting=true;
    const ammoFace=MeshBuilder.CreatePlane('ammo-labels',{width:1.48,height:.88,sideOrientation:Mesh.DOUBLESIDE},this.scene);ammoFace.material=ammoMat;this.ammoLabels=new InstanceBatch(ammoFace);
    this.farCrowd=new DistantCrowd(this.scene);
    const footprint=MeshBuilder.CreateDisc('crowd-ground-shadows',{radius:.42,tessellation:12},this.scene);
    footprint.rotation.x=Math.PI/2;footprint.bakeCurrentTransformIntoVertices();footprint.material=this.shadow;
    this.crowdShadows=new InstanceBatch(footprint);
    const ring=MeshBuilder.CreateTorus('shooter-rings',{diameter:1,thickness:.07,tessellation:12},this.scene);ring.material=this.mats.yellow;this.shooterRings=new InstanceBatch(ring);
    const dropRing=MeshBuilder.CreateTorus('drop-markers',{diameter:1,thickness:.08,tessellation:12},this.scene);dropRing.material=this.mats.red;this.dropRings=new InstanceBatch(dropRing);
    this.ready = Promise.all([this.assets.load(),this.coast.ready,this.squad.ready,this.enemyCrowd.ready,this.combat.ready,this.props.ready]).then(() => {
      this.coast.configure(this.game.config);
      this.assetsLoaded = true;
      for(const root of this.bridgeMeshes.values())root.dispose();this.bridgeMeshes.clear();
    this.squad.reset();
      for(const mesh of [...this.squad.meshes,...this.enemyCrowd.meshes])this.shadows.addShadowCaster(mesh,false);
    });
    this.rebuild(); this.resize(); window.addEventListener('resize',()=>this.resize());
  }
  refreshLanguage(){this.gateKey='';for(const root of this.powerupMeshes.values())root.metadata.key='';}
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
    // Small surface triangles avoid depth artifacts at the lower chase-camera angle.
    for(let i=0;i<16;i++){
      const z=-20+i*10;this.box('bridge',11,.6,10,'edge',0,-.35,z);
      for(const x of [-4.7,4.7])this.box('shoulder',.09,.025,10,'line',x,.09,z);
    }
    const road=MeshBuilder.CreateGround('road',{width:9.8,height:160,subdivisions:32},this.scene);
    road.position.set(0,.07,55);road.material=this.mats.road;road.receiveShadows=true;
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
      const x=side*2.35;const copy=gateCopy(choice,this.game.soldiers);const negative=choice.op!=='+'&&choice.op!=='×';const color=negative?'red':choice.grow?'gateGold':'gateBlue';
      this.box('gate-post',.14,3.6,.16,color,x-2.15,1.8,0,root);this.box('gate-post',.14,3.6,.16,color,x+2.15,1.8,0,root);
      this.box('gate-top',4.4,.15,.2,color,x,3.6,0,root);
      const pane=this.box('field',4.15,3.2,.04,color,x,1.8,0,root);const mat=this.mats[color].clone('transparent-gate');mat.alpha=.14;mat.backFaceCulling=false;pane.material=mat;
      const texture=new DynamicTexture('gate-label',{width:512,height:256},this.scene,false);
      this.drawGateLabel(texture,choice,copy.title,negative);(root.metadata??={labels:[]}).labels.push({texture,choice,title:copy.title,negative,shown:choice.value});
      const label=MeshBuilder.CreatePlane('label',{width:3.6,height:1.8,sideOrientation:Mesh.DOUBLESIDE},this.scene);label.position.set(x,2.55,-.08);label.parent=root;const labelMat=new StandardMaterial('labelMat',this.scene);labelMat.diffuseTexture=texture;labelMat.emissiveColor=Color3.White();labelMat.disableLighting=true;label.material=labelMat;
    }
    return root;
  }
  private drawGateLabel(texture:DynamicTexture,choice:GateChoice,title:string,negative:boolean){
    const ctx=texture.getContext() as CanvasRenderingContext2D,grow=!!choice.grow;
    ctx.fillStyle=negative?'#e24640':grow?'#ffc23d':'#1676ed';ctx.fillRect(0,0,512,256);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=grow?'#3a2600':'#fff';ctx.strokeStyle=negative?'#6c1714':grow?'#fff3c8':'#10427f';ctx.lineWidth=8;ctx.lineJoin='round';
    if(choice.weapon){ctx.font='900 42px Arial';ctx.fillText(title,256,47,478);}
    ctx.font=choice.weapon?'900 128px Arial':'900 162px Arial';
    const number=choice.op+choice.value,y=choice.weapon?157:137;ctx.strokeText(number,256,y,470);ctx.fillText(number,256,y,470);texture.update();
  }
  private syncGates(){
    // Growing values are redrawn in place; only structural changes rebuild the gates.
    for(const root of this.gateMeshes)for(const label of root.metadata?.labels??[])if(label.shown!==label.choice.value){label.shown=label.choice.value;this.drawGateLabel(label.texture,label.choice,label.title,label.negative);}
    const key=this.game.gates.map(g=>`${g.id}:${[g.left,g.right].map(c=>`${c.op}:${c.grow?'grow':c.value}:${c.weapon??''}:${c.weapon&&this.game.soldiers<=c.value?1:0}`).join(',')}`).join(',');if(key===this.gateKey)return;this.gateKey=key;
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
  private disposeLabelled(root:TransformNode){for(const m of root.getChildMeshes())if(m.name==='barricade-label')m.material?.dispose(false,true);root.dispose();}
  /** Barricade: Quaternius barrier on sandbags, with its remaining strength painted above it. */
  private syncBarricades(dt:number){
    const g=this.game,live=new Set(g.barricades.map(b=>b.id));
    for(const [id,root] of this.barricadeMeshes)if(!live.has(id)){this.disposeLabelled(root);this.barricadeMeshes.delete(id);}
    for(const barricade of g.barricades){
      let root=this.barricadeMeshes.get(barricade.id);
      if(!root){
        root=new TransformNode('barricade',this.scene);
        this.box('barricade-crossbar',4.05,1.05,.65,'gateOrange',0,.8,0,root);
        this.box('barricade-foot',4.15,.22,.85,'redDark',0,.24,0,root);
        for(let i=0;i<8;i++){
          const spike=MeshBuilder.CreateCylinder('barricade-spike',{height:.35,diameterBottom:.23,diameterTop:0,tessellation:4},this.scene);
          spike.material=this.mats.white;spike.parent=root;spike.position.set((i-3.5)*.49,1.5,0);
        }
        const texture=new DynamicTexture('barricade-counter',{width:512,height:200},this.scene,false);
        const mat=new StandardMaterial('barricade-label',this.scene);mat.diffuseTexture=texture;mat.emissiveColor=Color3.White();mat.disableLighting=true;
        const label=MeshBuilder.CreatePlane('barricade-label',{width:3.4,height:1.33,sideOrientation:Mesh.DOUBLESIDE},this.scene);label.parent=root;label.position.set(0,2.25,-.6);label.material=mat;
        root.metadata={texture,shown:-1,shake:0};this.barricadeMeshes.set(barricade.id,root);
      }
      const shown=Math.ceil(barricade.hp*BARRICADE_DISPLAY);
      if(shown!==root.metadata.shown){
        if(root.metadata.shown>0)root.metadata.shake=.14;root.metadata.shown=shown;
        const texture=root.metadata.texture as DynamicTexture,ctx=texture.getContext() as CanvasRenderingContext2D;
        ctx.fillStyle='#2b3138';ctx.fillRect(0,0,512,200);ctx.fillStyle='#f2c53d';for(let i=0;i<9;i++){ctx.beginPath();ctx.moveTo(i*64-20,200);ctx.lineTo(i*64+12,200);ctx.lineTo(i*64+44,170);ctx.lineTo(i*64+12,170);ctx.fill();}
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 150px Arial';ctx.lineWidth=10;ctx.strokeStyle='#111';ctx.fillStyle='#fff';ctx.strokeText(String(shown),256,88,480);ctx.fillText(String(shown),256,88,480);texture.update();
      }
      const shake=root.metadata.shake as number;root.metadata.shake=Math.max(0,shake-dt);
      root.position.set(barricade.lane*2.35+(shake>0?Math.sin(g.elapsed*90)*shake*.5:0),0,barricade.distance-g.distance+3);root.setEnabled(root.position.z<90);
    }
  }
  /** "+1" blocks: one instanced block and one instanced face per value. */
  private syncPickups(){
    const g=this.game,ammo=g.ammoPickups.filter(p=>!p.taken&&p.distance-g.distance<80&&p.distance-g.distance> -4);
    this.ammoBoxes.update(ammo,p=>({x:p.lane*2.35,y:.52,z:p.distance-g.distance+3,sx:1,sy:1,sz:1}));
    this.ammoLabels.update(ammo,p=>({x:p.lane*2.35,y:.56,z:p.distance-g.distance+2.46,sx:1,sy:1,sz:1}));
    const visible=g.pickups.filter(p=>!p.taken&&p.distance-g.distance<80);
    this.pickupBlocks.update(visible,p=>({x:p.lane*2.35,y:.68,z:p.distance-g.distance+3,sx:1,sy:1,sz:1}));
    const byValue=new Map<number,Pickup[]>();for(const p of visible){const list=byValue.get(p.value);if(list)list.push(p);else byValue.set(p.value,[p]);}
    for(const value of byValue.keys())if(!this.pickupFaces.has(value)){
      const texture=new DynamicTexture('pickup-face',{width:256,height:150},this.scene,false),ctx=texture.getContext() as CanvasRenderingContext2D;
      ctx.fillStyle='#1676ed';ctx.fillRect(0,0,256,150);ctx.strokeStyle='#8fc4ff';ctx.lineWidth=8;ctx.strokeRect(4,4,248,142);
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 104px Arial';ctx.lineWidth=7;ctx.strokeStyle='#10427f';ctx.fillStyle='#fff';ctx.strokeText('+'+value,128,80);ctx.fillText('+'+value,128,80);texture.update();
      const mat=new StandardMaterial('pickup-face',this.scene);mat.diffuseTexture=texture;mat.emissiveColor=Color3.White();mat.disableLighting=true;
      const face=MeshBuilder.CreatePlane('pickup-faces',{width:3.7,height:1.22},this.scene);face.material=mat;this.pickupFaces.set(value,new InstanceBatch(face));
    }
    for(const [value,batch] of this.pickupFaces)batch.update(byValue.get(value)??[],p=>({x:p.lane*2.35,y:.69,z:p.distance-g.distance+3-.17,sx:1,sy:1,sz:1}));
  }
  flash(x:number,y:number,z:number,enemy=false){this.combat.flash(x,y,z,enemy);}
  impact(x:number,z:number){this.combat.impact(x,z);}
  rebuild(){
    for(const root of this.bridgeMeshes.values())root.dispose();this.bridgeMeshes.clear();
    this.squad.reset();this.enemyCrowd.reset();this.combat.clear();this.shooterRings.clear();for(const root of this.obstacleMeshes.values())this.disposeObstacle(root);this.obstacleMeshes.clear();for(const bar of this.healthBars.values())bar.root.dispose();this.healthBars.clear();
    this.airborne=[];for(const blast of this.blasts)blast.mesh.dispose();this.blasts=[];
    for(const root of this.powerupMeshes.values()){for(const m of root.getChildMeshes())if(m.name==='powerup-label')m.material?.dispose(false,true);root.dispose();}this.powerupMeshes.clear();
    this.alliedGiant?.dispose();this.alliedGiant=undefined;this.allyTank?.dispose();this.allyTank=undefined;
    for(const root of this.barricadeMeshes.values())this.disposeLabelled(root);this.barricadeMeshes.clear();
    this.ammoBoxes.clear();this.ammoLabels.clear();
    this.pickupBlocks.clear();for(const batch of this.pickupFaces.values())batch.clear();this.farCrowd.clear();this.crowdShadows.clear();
    for(const shard of this.crateShards)shard.mesh.dispose();this.crateShards=[];
    this.biomeId=0;this.sparks=[];for(const batch of this.sparkBatches.values())batch.clear();
    for(const mesh of this.enemyMeshes.values()){for(const part of mesh.getChildMeshes())this.shadows.removeShadowCaster(part,false);mesh.dispose();}this.enemyMeshes.clear();
    this.gateKey='reset';this.syncGates();
  }
  resize(){
    const width=this.canvas.clientWidth||window.innerWidth,height=this.canvas.clientHeight||window.innerHeight;
    const scaling=renderScaling(width,height,window.devicePixelRatio);
    if(this.engine.getHardwareScalingLevel()!==scaling)this.engine.setHardwareScalingLevel(scaling);
    else this.engine.resize();
    this.camera.fov = width < 700 ? .34 : .30;
  }
  get inputWidth(){return 2*Math.tan(this.camera.fov/2)*this.camera.position.subtract(new Vector3(0,0,3+this.game.offset)).length()*this.canvas.clientWidth/this.canvas.clientHeight;}
  get inputDepth(){return 2*Math.tan(this.camera.fov/2)*this.camera.position.subtract(new Vector3(0,0,3+this.game.offset)).length()/Math.max(.15,Math.sin(this.camera.rotation.x));}
  crateShards:{mesh:Mesh;life:number;vx:number;vy:number;vz:number;spin:number}[]=[];
  breakCrate(x:number,z:number,color='gateBlue'){
    for(let i=0;i<12&&this.crateShards.length<72;i++){
      const angle=i*Math.PI*2/12,mesh=this.box('crate-shard',.35,.4,.22,color,x+Math.cos(angle)*.6,1+(i%3)*.4,z+Math.sin(angle)*.4);
      this.crateShards.push({mesh,life:.8+(i%3)*.12,vx:Math.cos(angle)*(3+i%3),vy:3+i%4,vz:Math.sin(angle)*4,spin:(i%2?1:-1)*8});
    }
  }
  burst(x:number,z:number,color:string,count=6){for(let i=0;i<count&&this.sparks.length<SPARK_LIMIT;i++)this.sparks.push({x,y:.8,z,vx:(Math.random()-.5)*8,vy:1+Math.random()*2.5,vz:(Math.random()-.5)*8,life:.35+Math.random()*.25,color});}
  /** All sparks of one colour share one instanced box: no mesh is created per spark. */
  private updateSparks(dt:number,travel:number){
    for(let i=this.sparks.length-1;i>=0;i--){const s=this.sparks[i];s.life-=dt;s.x+=s.vx*dt;s.z+=s.vz*dt-travel;s.y+=s.vy*dt;s.vy-=5*dt;if(s.life<=0){this.sparks[i]=this.sparks[this.sparks.length-1];this.sparks.pop();}}
    const byColor=new Map<string,Spark[]>();for(const s of this.sparks){const list=byColor.get(s.color);if(list)list.push(s);else byColor.set(s.color,[s]);}
    for(const color of byColor.keys())if(!this.sparkBatches.has(color)){const mesh=MeshBuilder.CreateBox('sparks-'+color,{size:.15},this.scene);mesh.material=this.mats[color]??this.mats.yellow;this.sparkBatches.set(color,new InstanceBatch(mesh));}
    for(const [color,batch] of this.sparkBatches)batch.update(byColor.get(color)??[],s=>{const size=Math.max(.01,s.life*2);return {x:s.x,y:s.y,z:s.z,sx:size,sy:size,sz:size};});
  }
  update(dt:number,time:number){
    const g=this.game;const ready=g.phase==='ready';const distance=g.distance;
    const cameraX=ready && window.innerWidth>700 ? -7 : 0;
    const cameraBlend=Math.min(1,dt*4);const ambush=!!g.overrun;const animationTime=g.elapsed+(g.overrun?.age??0);
    this.camera.position.x+=(cameraX-this.camera.position.x)*cameraBlend;
    // A long lens compresses depth. Army growth never pulls the camera away from the soldiers.
    this.camera.position.y+=(CAMERA.height+(ambush?2:0)-this.camera.position.y)*cameraBlend;
    this.camera.position.z+=(CAMERA.back-(ambush?5:0)-this.camera.position.z)*cameraBlend;
    // Tilt towards the rear ranks as they grow; retain the same lens and camera distance.
    const focus=ambush?2:CAMERA.target-Math.min(5,Math.max(0,g.troops.depth-5)*.65);
    this.cameraFocus+=(focus-this.cameraFocus)*cameraBlend;
    this.camera.setTarget(new Vector3(this.camera.position.x,0,this.cameraFocus));
    this.syncGates();this.syncObstacles(dt);this.syncPowerups();this.syncBridges();this.syncBarricades(dt);this.syncPickups();
    if(this.biomeId!==g.config.id){this.biomeId=g.config.id;this.coast.configure(g.config);this.scene.fogColor=Color3.FromHexString(g.config.fog);this.scene.clearColor=Color4.FromHexString(g.config.fog+'ff');}
    this.coast.update(distance,time);
    for(const item of this.scenery)item.node.position.z=((item.z-distance)%180+180)%180-15;
    this.player.position.set(g.troops.center(g.x),0,3+g.offset);
    this.squad.weapon=g.activeWeapon;
    this.squad.display(g.giantActive?g.troops.units.slice(1):g.troops.units,dt,g.elapsed,g.phase==='playing',0,g.phase==='playing'&&g.shotTimer>0);
    if(g.giantActive){
      this.alliedGiant??=this.assets.create(false,true);this.alliedGiant.setEnabled(true);this.alliedGiant.scaling.setAll(1.7);
      this.alliedGiant.position.set(this.player.position.x,0,5.3+g.offset);
      this.assets.animate(this.alliedGiant,g.elapsed,g.phase==='playing',g.phase==='playing'&&g.ammo>0);
    }else this.alliedGiant?.setEnabled(false);
    if(g.tankActive){
      if(!this.allyTank){this.allyTank=new TransformNode('ally-tank',this.scene);if(!this.props.create('tank',this.allyTank,1.3)){this.box('tank-hull',2.2,1,3,'blueDark',0,.6,0,this.allyTank);this.box('tank-turret',1.3,.7,1.4,'blue',0,1.4,0,this.allyTank);this.box('tank-gun',.25,.25,2,'black',0,1.45,1.5,this.allyTank);}}
      this.allyTank.setEnabled(true);this.allyTank.position.set(this.player.position.x,0,3+g.offset-g.troops.depth-1.8);
    }else this.allyTank?.setEnabled(false);
    g.gates.forEach((gate,i)=>{const m=this.gateMeshes[i];m.setEnabled(!gate.passed && gate.distance-distance<75);m.position.z=gate.distance-distance+3;});
    const visibleEnemies=g.enemies.filter(e=>!e.dead&&e.distance-distance<100&&e.distance-distance>(ambush?-25:-4));
    let infantry=visibleEnemies.filter(e=>!e.boss),far:Enemy[]=[];
    if(infantry.length>FULL_ENEMIES){const sorted=infantry.sort((a,b)=>a.distance-b.distance);infantry=sorted.slice(0,FULL_ENEMIES);far=sorted.slice(FULL_ENEMIES);}
    this.farCrowd.display(far,animationTime,distance,g.phase==='playing');
    const footprints=[...visibleEnemies.filter(e=>!e.entry).map(e=>({x:e.x,z:e.distance-distance+3,scale:e.scale})),
      ...g.troops.units.filter(u=>u.delay<=0&&u.z> -28).map(u=>({x:this.player.position.x+u.x,z:this.player.position.z+u.z,scale:u.scale}))];
    this.crowdShadows.update(footprints,p=>({x:p.x+.12,y:.035,z:p.z-.12,sx:p.scale*1.35,sy:1,sz:p.scale*.9}));
    for(const body of this.airborne){body.age+=dt;body.x+=body.vx*dt;body.z+=body.vz*dt-(g.phase==='playing'?PLAYER_SPEED*dt:0);body.y=body.vy*body.age-7*body.age*body.age;body.roll+=body.spin*dt;body.heading+=body.yaw*dt;}
    this.airborne=this.airborne.filter(body=>body.y>-5&&body.age<3);
    for(const casualty of this.enemyCrowd.casualties)casualty.z-=(g.phase==='playing'?PLAYER_SPEED*dt:0);
    const overrunFiring=g.phase==='overrun'&&g.overrun?.fireAt!=null&&g.overrun.age>=g.overrun.fireAt;
    this.enemyCrowd.display([...infantry.map(e=>({id:e.id,x:e.x,z:e.distance-distance+3,y:0,scale:e.scale,heading:e.facing??0,idle:!!e.caged,firing:overrunFiring?g.overrun!.attackers.includes(e.id):e.shooter&&e.fireTimer>3,...(e.entry?entryPose(e.entry,g.elapsed,e.lane,e.slotX):{})})),...g.skyRaiders.filter(e=>e.age>=e.warning).map(e=>({id:e.id,x:e.x,z:e.distance-distance+3,y:e.y,scale:e.scale})),...this.airborne.map(body=>({...body,hurt:.25}))],dt,animationTime,g.phase==='playing'||(g.phase==='overrun'&&(g.overrun?.fireAt===null||g.overrun!.age<g.overrun!.fireAt!)),Math.PI);
    this.dropRings.update(g.skyRaiders.filter(e=>!e.landed),e=>({x:e.x,y:.12,z:e.distance-distance+3,sx:.7+Math.sin(g.elapsed*12)*.08,sy:1,sz:.7+Math.sin(g.elapsed*12)*.08}));
    this.shooterRings.update(infantry.filter(e=>e.shooter&&!e.entry),e=>{const s=e.scale*(e.fireTimer<.25?1.35:1);return {x:e.x,y:.12,z:e.distance-distance+3,sx:s,sy:s,sz:s};});
    const giants=new Set(visibleEnemies.filter(e=>e.boss).map(e=>e.id));
    for(const [id,root] of this.enemyMeshes)if(!giants.has(id)){for(const part of root.getChildMeshes())this.shadows.removeShadowCaster(part,false);root.dispose();this.enemyMeshes.delete(id);this.healthBars.get(id)?.root.dispose();this.healthBars.delete(id);}
    for(const enemy of visibleEnemies){
      if(!enemy.boss)continue;
      let mesh=this.enemyMeshes.get(enemy.id);
      if(!mesh&&this.assetsLoaded){mesh=this.soldier(true);mesh.scaling.setAll(enemy.scale);this.enemyMeshes.set(enemy.id,mesh);this.healthBar(enemy.id);}
      if(mesh){
        mesh.position.set(enemy.x,0,enemy.distance-distance+3);mesh.rotation.y=Math.PI+(enemy.facing??0);
        this.assets.animate(mesh,animationTime*.55,g.phase==='playing'||(g.phase==='overrun'&&!enemy.facing),false,.65);
        const bar=this.healthBars.get(enemy.id)!;bar.root.position.set(enemy.x,enemy.scale*2.1+.55,enemy.distance-distance+3);
        bar.ratio=Math.max(0,enemy.hp/enemy.maxHp);bar.fill.scaling.x=Math.max(.001,bar.ratio);bar.fill.position.x=-1.45*(1-bar.ratio);bar.fill.material=this.mats[bar.ratio>.5?'green':bar.ratio>.2?'yellow':'red'];
      }
    }
    this.combat.update(g,dt);
    for(let i=this.blasts.length-1;i>=0;i--){const blast=this.blasts[i];blast.age+=dt;blast.mesh.scaling.set(1+blast.age*14,Math.max(.05,1-blast.age*2),1+blast.age*14);blast.mesh.position.z-=(g.phase==='playing'?PLAYER_SPEED*dt:0);if(blast.age>.45){blast.mesh.dispose();this.blasts.splice(i,1);}}
    for(let i=this.crateShards.length-1;i>=0;i--){const shard=this.crateShards[i];shard.life-=dt;shard.vy-=14*dt;shard.mesh.position.addInPlaceFromFloats(shard.vx*dt,shard.vy*dt,(shard.vz-(g.phase==='playing'?PLAYER_SPEED:0))*dt);shard.mesh.rotation.x+=shard.spin*dt;shard.mesh.rotation.z+=shard.spin*.6*dt;shard.mesh.scaling.setAll(Math.min(1,Math.max(.01,shard.life*4)));if(shard.life<=0){shard.mesh.dispose();this.crateShards.splice(i,1);}}
    this.updateSparks(dt,g.phase==='playing'?PLAYER_SPEED*dt:0);
  }
}
