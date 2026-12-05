import {Color3,Engine,Mesh,MeshBuilder,Scene,ShaderMaterial,StandardMaterial,Texture,Vector3} from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import {InstanceBatch} from './instance-batch';
import {shotVariation} from './volley';
import type {Bullet,Game} from './game';
import {PLAYER_SPEED} from './progression';

type SpritePose={x:number;y:number;z:number;width:number;height:number;yaw?:number;alpha?:number};
type Puff=SpritePose&{age:number;life:number;size:number;vx:number;vy:number;vz:number};

/** Camera-facing sprites, or ribbons aligned to the actual projectile direction. */
export class CombatSpriteBatch {
  readonly batch:InstanceBatch;
  readonly material:ShaderMaterial;
  private opacity=new Float32Array(0);
  constructor(scene:Scene,name:string,texture:Texture,tint:string,directional=false,blend:'additive'|'alpha'='additive'){
    const mesh=MeshBuilder.CreatePlane(name,{size:1},scene);
    this.material=new ShaderMaterial(name+'-material',scene,{
      vertexSource:`precision highp float;
        attribute vec3 position;attribute vec2 uv;attribute float effectOpacity;
        uniform mat4 viewProjection;uniform vec3 cameraPosition;uniform vec3 cameraRight;uniform vec3 cameraUp;
        varying vec2 vUV;varying float vOpacity;
        #include<instancesDeclaration>
        void main(){
          #include<instancesVertex>
          vec3 center=finalWorld[3].xyz;
          vec3 up=${directional?'normalize(finalWorld[2].xyz)':'cameraUp'};
          vec3 right=${directional?'normalize(cross(up,normalize(cameraPosition-center)))':'cameraRight'};
          vec3 p=center+right*position.x*length(finalWorld[0].xyz)+up*position.y*length(finalWorld[2].xyz);
          vUV=uv;vOpacity=effectOpacity*(1.-smoothstep(110.,180.,distance(cameraPosition,center)));
          gl_Position=viewProjection*vec4(p,1.);
        }`,
      fragmentSource:`precision highp float;uniform sampler2D sprite;uniform vec3 tint;varying vec2 vUV;varying float vOpacity;
        void main(){vec4 tex=texture2D(sprite,vUV);float mask=tex.a;
          float alpha=mask*vOpacity;if(alpha<.005)discard;gl_FragColor=vec4(tint,alpha);
        }`,
    },{attributes:['position','uv','effectOpacity'],uniforms:['world','viewProjection','cameraPosition','cameraRight','cameraUp','tint'],samplers:['sprite'],needAlphaBlending:true});
    this.material.setTexture('sprite',texture);this.material.setColor3('tint',Color3.FromHexString(tint));
    this.material.alphaMode=blend==='alpha'?Engine.ALPHA_COMBINE:Engine.ALPHA_ADD;
    this.material.backFaceCulling=false;this.material.disableDepthWrite=true;
    mesh.material=this.material;this.batch=new InstanceBatch(mesh);
  }
  get mesh(){return this.batch.mesh;}
  get count(){return this.batch.count;}
  clear(){this.batch.clear();}
  update<T>(items:readonly T[],pose:(item:T)=>SpritePose){
    if(items.length>this.opacity.length){this.opacity=new Float32Array(Math.max(32,items.length*2));this.mesh.thinInstanceSetBuffer('effectOpacity',this.opacity,1,false);}
    let i=0;
    this.batch.update(items,item=>{const p=pose(item);this.opacity[i++]=p.alpha??1;return {x:p.x,y:p.y,z:p.z,sx:p.width,sy:1,sz:p.height,yaw:p.yaw};});
    if(items.length)this.mesh.thinInstanceBufferUpdated('effectOpacity');
  }
  camera(right:Vector3,up:Vector3){this.material.setVector3('cameraRight',right);this.material.setVector3('cameraUp',up);}
}

/** A small pointed metal slug, without a cartridge casing flying out of the barrel. */
function roundMesh(scene:Scene,name:string,color:string){
  const mesh=MeshBuilder.CreateLathe(name,{shape:[new Vector3(0,-.5,0),new Vector3(.43,-.5,0),new Vector3(.43,.05,0),new Vector3(.3,.3,0),new Vector3(0,.5,0)],tessellation:8,cap:Mesh.NO_CAP},scene);
  mesh.rotation.x=Math.PI/2;mesh.bakeCurrentTransformIntoVertices();
  const mat=new StandardMaterial(name+'-metal',scene);mat.diffuseColor=Color3.FromHexString(color);mat.specularColor=new Color3(.7,.5,.25);mat.specularPower=48;mat.emissiveColor=mat.diffuseColor.scale(.25);mesh.material=mat;mesh.isPickable=false;
  return mesh;
}
export function tracerPose(b:Bullet,distance:number):SpritePose{
  const length=b.weapon==='sniper'?2.4:b.weapon==='rapid'?1.35:b.weapon==='shotgun'?1.1:1.8;
  const variedLength=length*(.72+shotVariation(b.id,301)*.56);
  const tail=Math.min(variedLength,Math.max(0,b.travelled??variedLength));
  const yaw=Math.atan2(b.vx??0,42);
  return {x:b.x-Math.sin(yaw)*tail/2,y:b.y??.83,z:b.distance-distance+3-Math.cos(yaw)*tail/2,
    width:(b.empowered?1.15:b.weapon==='heavy'||(b.scale??1)>1.5?1.05:.88)*(.88+shotVariation(b.id,302)*.24),height:Math.max(.001,tail),yaw,alpha:b.empowered?1:.8+shotVariation(b.id,303)*.2};
}

export class CombatEffects {
  readonly ready:Promise<void>;
  readonly rounds:InstanceBatch;readonly heavyRounds:InstanceBatch;readonly grenades:InstanceBatch;
  readonly trails:CombatSpriteBatch;readonly heavyTrails:CombatSpriteBatch;readonly hostileTrails:CombatSpriteBatch;
  readonly flashes:CombatSpriteBatch;readonly impacts:CombatSpriteBatch;readonly smoke:CombatSpriteBatch;
  readonly recruitTrails:CombatSpriteBatch;
  readonly enemyBulletMeshes=new Map<number,Mesh>();
  private enemyTemplate:Mesh;
  private flashesLive:Puff[]=[];private impactsLive:Puff[]=[];private smokeLive:Puff[]=[];
  private right=new Vector3();private up=new Vector3();
  constructor(private scene:Scene){
    const loads:Promise<void>[]=[],textures:Texture[]=[];
    const texture=(file:string)=>{let texture!:Texture;loads.push(new Promise<void>((resolve,reject)=>{
      texture=new Texture(`${import.meta.env.BASE_URL}assets/combat/${file}`,scene,false,false,Texture.BILINEAR_SAMPLINGMODE,()=>resolve(),message=>reject(new Error(message||`Cannot load ${file}`)));
    }));texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;textures.push(texture);return texture;};
    const trace=texture('trace_02.png'),muzzle=texture('muzzle_02.png'),star=texture('star_01.png'),smoke=texture('smoke_03.png');
    this.rounds=new InstanceBatch(roundMesh(scene,'player-projectiles','#dca75d'));
    this.heavyRounds=new InstanceBatch(roundMesh(scene,'special-projectiles','#ffe4a0'));
    this.enemyTemplate=roundMesh(scene,'hostile-projectile-template','#f79255');this.enemyTemplate.setEnabled(false);
    const grenade=MeshBuilder.CreateSphere('grenade-projectiles',{diameter:1,segments:6},scene);
    const mat=new StandardMaterial('grenade-metal',scene);mat.diffuseColor=Color3.FromHexString('#53613e');mat.specularColor=new Color3(.5,.5,.4);grenade.material=mat;this.grenades=new InstanceBatch(grenade);
    // Alpha blending keeps ally/hostile colours distinct on the bright road.
    this.trails=new CombatSpriteBatch(scene,'bullet-tracers',trace,'#ffd68a',true,'alpha');
    this.heavyTrails=new CombatSpriteBatch(scene,'heavy-tracers',trace,'#ffe9ae',true,'alpha');
    this.hostileTrails=new CombatSpriteBatch(scene,'hostile-tracers',trace,'#ff8155',true,'alpha');
    this.flashes=new CombatSpriteBatch(scene,'muzzle-flashes',muzzle,'#ffe4a3',true);
    this.impacts=new CombatSpriteBatch(scene,'bullet-impacts',star,'#ffcf89');
    this.smoke=new CombatSpriteBatch(scene,'gun-smoke',smoke,'#a8a49a',false,'alpha');
    this.recruitTrails=new CombatSpriteBatch(scene,'recruit-stream',trace,'#6edbff',true,'alpha');
    this.ready=Promise.all(loads).then(()=>{});
    scene.onDisposeObservable.addOnce(()=>textures.forEach(t=>t.dispose()));
  }
  flash(x:number,y:number,z:number,enemy=false){
    if(this.flashesLive.length<90)this.flashesLive.push({x,y,z:z+(enemy?-.22:.22),width:1.05,height:1.4,yaw:enemy?Math.PI:0,age:0,life:.09,size:1,vx:0,vy:0,vz:0});
    if(this.smokeLive.length<48)this.smokeLive.push({x,y,z,width:.35,height:.35,age:0,life:.24,size:.35,vx:.12,vy:.6,vz:0});
  }
  impact(x:number,z:number){
    // Events identify the target centre; place the hit flash on its visible front surface.
    if(this.impactsLive.length<140)this.impactsLive.push({x,y:1,z:z-.4,width:1.2,height:1.2,age:0,life:.15,size:1.2,vx:0,vy:0,vz:0});
    if(this.smokeLive.length<48)this.smokeLive.push({x,y:.8,z,width:.65,height:.65,age:0,life:.3,size:.65,vx:.2,vy:.7,vz:0});
  }
  update(g:Game,dt:number){
    const camera=this.scene.activeCamera!;
    Vector3.TransformNormalToRef(Vector3.RightReadOnly,camera.getWorldMatrix(),this.right);
    Vector3.TransformNormalToRef(Vector3.UpReadOnly,camera.getWorldMatrix(),this.up);
    for(const batch of [this.trails,this.heavyTrails,this.hostileTrails,this.flashes,this.impacts,this.smoke,this.recruitTrails])batch.camera(this.right,this.up);
    this.recruitTrails.update(g.troops.units.filter(u=>u.joining&&u.delay<=0&&u.z> -28),u=>({
      x:g.troops.center(g.x)+u.x,y:.65,z:3+g.offset+u.z-.45,width:.65,height:1.55,yaw:u.heading??0,alpha:.5,
    }));
    const flying=g.bullets.filter(b=>!b.dead&&b.launched!==false),normal=flying.filter(b=>!b.empowered&&b.weapon!=='grenade'),heavy=flying.filter(b=>b.empowered&&b.weapon!=='grenade');
    const core=(b:Bullet)=>{const big=(b.scale??1)>1.5?1.8:1;return {x:b.x,y:b.y??.83,z:b.distance-g.distance+3,sx:(b.weapon==='heavy'?.18:.13)*big,sy:(b.weapon==='heavy'?.18:.13)*big,sz:(b.empowered?.6:.42)*big,yaw:Math.atan2(b.vx??0,42)};};
    this.rounds.update(normal,core);this.heavyRounds.update(heavy,core);
    this.trails.update(normal,b=>tracerPose(b,g.distance));this.heavyTrails.update(heavy,b=>tracerPose(b,g.distance));
    this.grenades.update(flying.filter(b=>b.weapon==='grenade'),b=>({x:b.x,y:b.y??.8,z:b.distance-g.distance+3,sx:b.empowered?.48:.34,sy:b.empowered?.6:.42,sz:b.empowered?.48:.34}));
    const hostile=g.enemyBullets.filter(b=>!b.dead),live=new Set(hostile.map(b=>b.id));
    for(const [id,m]of this.enemyBulletMeshes)if(!live.has(id)){m.dispose();this.enemyBulletMeshes.delete(id);}
    for(const b of hostile){let m=this.enemyBulletMeshes.get(b.id);if(!m){m=this.enemyTemplate.clone('hostile-bullet')!;m.setEnabled(true);this.enemyBulletMeshes.set(b.id,m);}m.position.set(b.x,.85,b.distance-g.distance+3);m.scaling.set(.16,.16,.42);m.rotation.y=Math.atan2(b.vx,b.vz);}
    this.hostileTrails.update(hostile,b=>{const yaw=Math.atan2(b.vx,b.vz);return {x:b.x-Math.sin(yaw)*.6,y:.85,z:b.distance-g.distance+3-Math.cos(yaw)*.6,width:.85,height:1.4,yaw,alpha:1};});
    const move=(items:Puff[])=>{
      for(let i=items.length-1;i>=0;i--){const p=items[i];p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=(p.vz-(g.phase==='playing'?PLAYER_SPEED:0))*dt;if(p.age>=p.life)items.splice(i,1);}
    };
    move(this.flashesLive);move(this.impactsLive);move(this.smokeLive);
    this.flashes.update(this.flashesLive,p=>({...p,alpha:1-p.age/p.life}));
    this.impacts.update(this.impactsLive,p=>({...p,width:p.size*(1+p.age*4),height:p.size*(1+p.age*4),alpha:1-p.age/p.life}));
    this.smoke.update(this.smokeLive,p=>({...p,width:p.size+p.age*1.6,height:p.size+p.age*1.6,alpha:.22*(1-p.age/p.life)}));
  }
  clear(){
    for(const batch of [this.rounds,this.heavyRounds,this.grenades,this.trails,this.heavyTrails,this.hostileTrails,this.flashes,this.impacts,this.smoke,this.recruitTrails])batch.clear();
    this.flashesLive=[];this.impactsLive=[];this.smokeLive=[];
    for(const m of this.enemyBulletMeshes.values())m.dispose();this.enemyBulletMeshes.clear();
  }
}
