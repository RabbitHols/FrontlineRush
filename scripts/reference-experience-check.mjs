import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('artifacts/reference-experience',{recursive:true});
const base=process.env.GAME_URL??'http://127.0.0.1:5175/';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:390,height:844}});p.setDefaultTimeout(90000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await p.goto(base,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await p.locator('#play').click();
 await p.evaluate(async()=>{
  const {world:w,game:g}=window.__frontline;window.__testFrame=w.engine._activeRenderLoops[0];w.engine.stopRenderLoop();
  for(let i=0;i<360;i++){g.update(1/60);g.events=[];w.update(1/60,g.elapsed);}
  await w.scene.whenReadyAsync();w.engine._drawCalls?.fetchNewFrame();window.__testFrame();
 });
 await p.screenshot({path:'artifacts/reference-experience/opening.png'});
 const opening=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;return {phase:g.phase,elapsed:g.elapsed,army:g.soldiers,camera:w.camera.position.asArray(),enemies:g.enemies.length,joining:g.troops.units.filter(u=>u.joining).length,draws:w.engine._drawCalls?.current}});
 await p.evaluate(async()=>{
  const {world:w,game:g}=window.__frontline;const {roundSpec}=await import('/src/rounds.ts');
  g.reset();g.start(undefined,{rounds:true});g.soldiers=96;g.troops.reset(96);w.rebuild();g.gates=[];g.powerups=[];g.enemies=[];g.formations.clear();g.elapsed=20;g.round=4;g.roundSpawned=roundSpec(4).groups-1;g.roundSupply=true;g.roundHoldUntil=0;g.roundNextAt=0;g.update(.01);
  const barrier=g.barricades[0];g.distance=barrier.distance-4;g.x=g.targetX=barrier.lane*2.35;g.shotTimer=999;
  for(let i=0;i<60;i++){g.troops.update(1/60,0,g.troops.center(g.x),{pressure:.8});w.update(1/60,g.elapsed);}
  await w.scene.whenReadyAsync();w.engine._drawCalls?.fetchNewFrame();window.__testFrame();
 });
 await p.screenshot({path:'artifacts/reference-experience/horde.png'});
 const horde=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;const V=w.camera.position.constructor,viewport=w.camera.viewport.toGlobal(w.engine.getRenderWidth(),w.engine.getRenderHeight());w.player.computeWorldMatrix(true);const bottoms=g.troops.units.filter(u=>!u.joining).map(u=>V.Project(new V(u.x,0,u.z),w.player.getWorldMatrix(),w.scene.getTransformMatrix(),viewport).y/viewport.height);return {army:g.soldiers,enemies:g.enemies.length,full:w.enemyCrowd.count,far:w.farCrowd.count,farTriangles:w.farCrowd.mesh.getTotalIndices()/3,draws:w.engine._drawCalls?.current,lastRank:Math.max(...bottoms)}});
 await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.soldiers=50;g.troops.reset(20);g.syncTroops();for(let i=0;i<60;i++){g.troops.update(1/60,0,g.troops.center(g.x),{pressure:1});w.update(1/60,g.elapsed+i/60);}w.scene.render();});
 await p.screenshot({path:'artifacts/reference-experience/recruits.png'});
 await p.setViewportSize({width:1280,height:800});await p.evaluate(()=>{const w=window.__frontline.world;w.resize();w.update(.05,1);w.scene.render()});await p.screenshot({path:'artifacts/reference-experience/desktop.png'});
 const checks=await p.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;
  const before=JSON.stringify(g.troops.units);g.phase='paused';g.update(.5);w.update(0,g.elapsed);w.scene.render();
  return {pauseFrozen:before===JSON.stringify(g.troops.units),scaleEqual:g.enemies.every(e=>e.boss||e.scale===g.troops.units[0].scale),lodReady:w.farCrowd.mesh.material.getEffect()?.isReady()};
 });
 assert.equal(horde.army,96);assert.equal(horde.full,120);assert.ok(horde.far>200);assert.ok(horde.farTriangles<400);assert.ok(horde.lastRank<.91,'rear ranks fit above the bottom controls');
 assert.equal(checks.pauseFrozen,true);assert.equal(checks.scaleEqual,true);assert.equal(checks.lodReady,true);
 assert.deepEqual(opening.camera,[0,48,-52]);
 console.log(JSON.stringify({opening,horde,checks,errors},null,2));assert.deepEqual(errors,[]);
}finally{await b.close()}
