import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:1280,height:900}});p.setDefaultTimeout(45000);
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();
 await p.locator('#play').click();await p.waitForFunction(()=>window.__frontline.combatAudio.shotsPlayed>0);
 const audio=await p.evaluate(()=>{const a=window.__frontline.combatAudio;a.stop();a.reward(true);return {duration:a.powerup.duration,voices:a.voices.size};});
 assert.ok(audio.duration<=.12);assert.equal(audio.voices,1);
 await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.phase='paused';g.enemies=[];g.enemyBullets=[];g.events=[];g.soldiers=50;g.troops.reset(50);g.x=g.targetX=2.35;g.offset=g.targetOffset=0;document.getElementById('army').textContent='50';document.getElementById('play-hint').hidden=true;for(let i=0;i<60;i++)w.update(1/60,i/60);});
 const counts=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;return {army:g.soldiers,visual:w.squad.count,instances:w.squad.meshes.find(m=>m.isEnabled()).thinInstanceCount,triangles:w.squad.meshes.find(m=>m.isEnabled()).getTotalIndices()/3};});
 assert.deepEqual([counts.army,counts.visual,counts.instances],[50,50,50]);
 await p.screenshot({path:'artifacts/crowd-50-ocean.png'});
 // No invisible losses at the new 50 troop maximum: seven actual incoming shots remove seven models.
 const losses=await p.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;g.phase='playing';g.gates=[];g.obstacles=[];
  g.enemyBullets=Array.from({length:7},(_,id)=>({id:9000+id,x:g.x,distance:g.playerDistance+1,damage:1,dead:false,vx:0,vz:-18}));
  g.update(.05);g.phase='paused';
  // Allow the production event loop to deliver the events, then freeze animation for inspection.
  return g.soldiers;
 });assert.equal(losses,43);
 await p.waitForFunction(()=>window.__frontline.world.squad.pendingLosses===7);
 const dying=await p.evaluate(()=>{const w=window.__frontline.world;w.update(.2,2);return {count:w.squad.count,pending:w.squad.pendingLosses,unique:new Set(w.squad.casualties.map(u=>u.id)).size};});
 assert.deepEqual(dying,{count:43,pending:7,unique:7});
 await p.screenshot({path:'artifacts/crowd-casualties.png'});
 await p.evaluate(()=>{const w=window.__frontline.world;w.update(1,3);});
 assert.equal(await p.evaluate(()=>window.__frontline.world.squad.pendingLosses),0);
 assert.equal(await p.evaluate(()=>window.__frontline.world.squad.meshes.find(m=>m.isEnabled()).thinInstanceCount),43);
 await p.setViewportSize({width:390,height:844});
 const mobile=await p.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;g.soldiers=50;g.troops.reset(50);g.offset=-2.2;g.targetOffset=-2.2;w.resize();document.getElementById('army').textContent='50';
  for(let i=0;i<60;i++)w.update(1/60,4+i/60);
  w.player.computeWorldMatrix(true);w.scene.render();
  const V=w.camera.position.constructor,viewport=w.camera.viewport.toGlobal(w.engine.getRenderWidth(),w.engine.getRenderHeight());
  const points=w.squad.units.map(u=>V.Project(new V(u.x,u.scale*2,u.z),w.player.getWorldMatrix(),w.scene.getTransformMatrix(),viewport));
  return {count:w.squad.count,instances:w.squad.meshes.find(m=>m.isEnabled()).thinInstanceCount,bounds:{minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y))},width:w.engine.getRenderWidth(),height:w.engine.getRenderHeight()};
 });
 assert.equal(mobile.count,50);assert.equal(mobile.instances,50);
 assert.ok(mobile.bounds.minX>=0&&mobile.bounds.maxX<=mobile.width&&mobile.bounds.minY>=0&&mobile.bounds.maxY<=mobile.height,JSON.stringify(mobile));
 await p.screenshot({path:'artifacts/crowd-50-mobile.png'});
 const edges=await p.evaluate(()=>{
  const {game:g,world:w}=window.__frontline,V=w.camera.position.constructor;
  const viewport=w.camera.viewport.toGlobal(w.engine.getRenderWidth(),w.engine.getRenderHeight());
  const bounds=[];
  for(const x of [-3.65,3.65]){
   g.x=g.targetX=x;w.update(.05,6);w.player.computeWorldMatrix(true);w.scene.render();
   const points=w.squad.units.map(u=>V.Project(new V(u.x,u.scale*2,u.z),w.player.getWorldMatrix(),w.scene.getTransformMatrix(),viewport));
   bounds.push({minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x))});
  }
  g.x=g.targetX=2.35;return bounds;
 });
 assert.ok(edges.every(e=>e.minX>=0&&e.maxX<=mobile.width),JSON.stringify(edges));
 // The final casualty must complete before the result overlay hides the battlefield.
 await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.soldiers=3;g.troops.reset(3);w.squad.reset();for(let i=0;i<30;i++)w.update(1/60,5);g.phase='playing';g.enemyBullets=Array.from({length:3},(_,id)=>({id:500+id,x:g.x,distance:g.playerDistance+1,damage:1,dead:false,vx:0,vz:-18}));g.update(.05);});
 await p.waitForFunction(()=>window.__frontline.world.squad.pendingLosses>0);
 assert.equal(await p.locator('#result').isVisible(),false);
 await p.locator('#result').waitFor({state:'visible'});assert.equal(await p.evaluate(()=>window.__frontline.world.squad.pendingLosses),0);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,audio,counts,dying,mobile,edges,errors},null,2));
}finally{await b.close();}
