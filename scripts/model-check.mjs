// Native animation preview and GPU crowd integration. Requires a local Vite server.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.GAME_URL||'http://127.0.0.1:5173';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const page=await browser.newPage({locale:'it-IT',viewport:{width:800,height:750}});
 page.setDefaultTimeout(90000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await mkdir('artifacts/toon-shooter',{recursive:true});
 await page.goto(base+'/models.html',{waitUntil:'domcontentloaded'});
 await page.locator('#status').filter({hasText:'17 animazioni'}).waitFor();
 await page.locator('[data-motion="runfire"]').click();
 await page.waitForTimeout(500);
 await page.screenshot({path:'artifacts/toon-shooter/run-fire.png'});
 await page.locator('[data-motion="death"]').click();await page.waitForTimeout(1200);
 await page.screenshot({path:'artifacts/toon-shooter/death.png'});
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await page.locator('#play').click();
 const result=await page.evaluate(async()=>{
  const {world:w,game:g}=window.__frontline;w.engine.stopRenderLoop();
  g.soldiers=50;g.troops.reset(50);g.phase='playing';w.update(.25,g.elapsed);
  const q=w.squad;const units=g.troops.units;
  const enemies=Array.from({length:180},(_,i)=>({id:1000+i,x:-2.35+(i%5-2)*.68,z:9+Math.floor(i/5)*.8,scale:.8}));
  w.enemyCrowd.display(enemies,0,1.7,true,Math.PI,true);
  const modes=[undefined,'grenade','piercing','heavy','rapid','shotgun','sniper'];
  const variants=[];
  for(const mode of modes){
   q.weapon=mode;q.display(units,0,1.7,true,0,true);
   const mesh=q.meshes.find(m=>m.isEnabled());
   await mesh.material.forceCompilationAsync(mesh,{useInstances:true});
   w.scene.render();
   variants.push({name:mesh.name,count:mesh.thinInstanceCount,
    correctBuffer:mesh.getVertexBuffer('world0').getBuffer()===mesh._thinInstanceDataStorage.matrixBuffer.getBuffer(),
    animated:mesh.subMeshes[0].effect.defines.includes('BAKED_VERTEX_ANIMATION_TEXTURE'),
    positioned:units.every((u,i)=>Math.abs(q.matrices[i*16+12]-u.x)<1e-5&&Math.abs(q.matrices[i*16+14]-u.z)<1e-5)});
  }
  q.weapon=undefined;q.display(units,0,1.7,true,0,true);w.scene.render();
  const settings=[...q.animationSettings.slice(0,4)],clock=q.animator.time;
  q.display(units,0,1.7,true,0,true);const frozen=clock===q.animator.time;
  const actor=w.assets.create();actor.position.set(-2.35,0,5);w.assets.pose(actor,.2,'RunFire');w.scene.render();
  const actorUsesSeparateGeometry=actor.getChildMeshes().filter(m=>m.skeleton).every(m=>m.geometry!==q.meshes[0].geometry);
  actor.dispose();
  return {variants,enemies:w.enemyCrowd.count,settings,frozen,actorUsesSeparateGeometry};
 });
 assert.equal(result.variants.length,7);
 for(const v of result.variants){assert.equal(v.count,50);assert.ok(v.correctBuffer&&v.animated&&v.positioned,JSON.stringify(v));}
 assert.equal(result.enemies,180);assert.equal(result.settings[0],169);assert.ok(result.frozen);assert.ok(result.actorUsesSeparateGeometry);
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{const w=window.__frontline.world;w.resize();w.scene.render();});
 await page.screenshot({path:'artifacts/toon-shooter/crowd-mobile.png'});
 const losses=await page.evaluate(()=>{
  const w=window.__frontline.world,q=w.squad,units=[...q.units];q.fall(units.slice(-3));q.display(units.slice(0,-3),.2,1.9,true);
  w.scene.render();const frame=q.animationSettings[(units.length-3)*4];const pending=q.pendingLosses;
  q.display(units.slice(0,-3),.7,2.6,true);w.scene.render();
  return {pending,frame,remaining:q.pendingLosses,count:q.count};
 });
 assert.equal(losses.pending,3);assert.ok(losses.frame>=214&&losses.frame<=260);assert.equal(losses.remaining,0);assert.equal(losses.count,47);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,...result,losses,errors},null,2));
}finally{await browser.close();}
