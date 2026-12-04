import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:390,height:844}});p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();
 const results=[];
 for(const [width,height,tier] of [[390,844,0],[390,844,13],[1280,800,13]]){
  await p.setViewportSize({width,height});
  const r=await p.evaluate(tier=>{const {game:g,world:w}=window.__frontline;g.save.army=tier;g.reset();g.start();w.rebuild();for(let i=0;i<80;i++)w.update(.05,g.elapsed);g.phase='paused';g.events=[];w.scene.render();const V=w.camera.position.constructor,M=w.scene.getTransformMatrix().constructor,viewport=w.camera.viewport.toGlobal(w.engine.getRenderWidth(),w.engine.getRenderHeight());let clipped=0;for(const u of g.troops.units)for(const y of [0,u.scale*2]){const v=V.Project(new V(w.player.position.x+u.x,y,w.player.position.z+u.z),M.Identity(),w.scene.getTransformMatrix(),viewport);if(v.x<0||v.x>viewport.width||v.y<0||v.y>viewport.height)clipped++;}return {troops:g.soldiers,pitch:w.camera.rotation.x*180/Math.PI,clipped,inputDepth:w.inputDepth};},tier);
  assert.equal(r.clipped,0);assert.ok(r.pitch<30&&r.pitch>18);assert.ok(Number.isFinite(r.inputDepth));results.push(r);await p.screenshot({path:`artifacts/camera-behind-${width}-${tier}.png`});
 }
 await p.setViewportSize({width:390,height:844});await p.reload({waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();await p.waitForTimeout(1200);await p.screenshot({path:'artifacts/camera-behind-live.png'});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,results,errors}));
}finally{await b.close();}
