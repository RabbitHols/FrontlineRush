import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:480,height:900}});p.setDefaultTimeout(90000);
const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
try{
await mkdir('artifacts/crowd-render',{recursive:true});
await p.goto(process.env.GAME_URL||'http://127.0.0.1:5181',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
await p.locator('#play').click();
const stats=await p.evaluate(async()=>{
const {world:w,game:g}=window.__frontline;w.engine.stopRenderLoop();g.reset();g.start(undefined,{rounds:true});w.rebuild();await w.ready;
g.soldiers=999;g.syncTroops();g.troops.reset(80);document.getElementById('army').textContent=String(g.soldiers);g.x=g.targetX=2.35;g.offset=0;g.elapsed=4;
g.gates=[];g.obstacles=[];g.powerups=[];g.bullets=[];g.enemyBullets=[];
const {blobSlots,DENSE_SPACING}=await import('/src/crowd-fluid.ts');
g.enemies=blobSlots(200,DENSE_SPACING,1.75).map((s,i)=>({id:1000+i,x:-2.35+s.x,distance:g.distance+12+s.z,slotX:s.x,slotZ:s.z,scale:.66,lane:-1,wave:1,dead:false,boss:false,caged:true,hp:1,maxHp:1,fireTimer:0}));
for(let i=0;i<60;i++)w.update(1/60,g.elapsed);w.scene.render();
const vertices=w.farCrowd.mesh.getVerticesData('position'),ys=vertices.filter((_,i)=>i%3===1);
const farSize={height:Math.max(...ys)-Math.min(...ys),floor:Math.min(...ys)};
const minGap=units=>Math.min(...units.flatMap((u,i)=>units.slice(0,i).map(v=>Math.hypot(u.x-v.x,(u.z??u.distance)-(v.z??v.distance)))));
return {farSize,allies:g.troops.units.length,alliedMinGap:minGap(g.troops.units),enemyMinGap:minGap(g.enemies),rendered:w.enemyCrowd.count,far:w.farCrowd.count,meshes:w.squad.meshes.filter(m=>m.isEnabled()).map(m=>({name:m.name,count:m.thinInstanceCount})),camera:w.camera.position.asArray()};
});
assert.ok(Math.abs(stats.farSize.height-2.05)<.00001);assert.ok(Math.abs(stats.farSize.floor)<.00001);
assert.equal(stats.allies,80);assert.equal(stats.rendered+stats.far,200);
assert.ok(stats.alliedMinGap>.66&&stats.enemyMinGap>.66);
await p.screenshot({path:`artifacts/crowd-render/${process.env.SNAPSHOT||'after'}.png`});
await p.setViewportSize({width:390,height:844});
const checks=await p.evaluate(()=>{
 const {world:w,game:g}=window.__frontline;w.resize();const results=[];
 for(const count of [12,36,80]){
  g.soldiers=count;g.troops.reset(count);document.getElementById('army').textContent=String(count);
  for(let i=0;i<120;i++)w.update(1/60,g.elapsed);w.scene.render();
  const mesh=w.squad.meshes.find(m=>m.isEnabled()),V=w.camera.position.constructor;
  const viewport=w.camera.viewport.toGlobal(w.engine.getRenderWidth(),w.engine.getRenderHeight());w.player.computeWorldMatrix(true);
  const points=g.troops.units.flatMap(u=>[0,u.scale*2.05].map(y=>V.Project(new V(u.x,y,u.z),w.player.getWorldMatrix(),w.scene.getTransformMatrix(),viewport)));
  results.push({count,instances:mesh.thinInstanceCount,enabled:w.squad.meshes.filter(m=>m.isEnabled()).length,
    minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),maxY:Math.max(...points.map(p=>p.y)),width:w.engine.getRenderWidth(),height:w.engine.getRenderHeight(),transparent:mesh.material.needAlphaBlending(),noDepth:mesh.material.disableDepthWrite});
 }
 return results;
});
for(const c of checks){assert.equal(c.instances,c.count);assert.equal(c.enabled,1);assert.ok(c.minX>0&&c.maxX<c.width);assert.ok(c.maxY<c.height-70);assert.ok(!c.transparent&&!c.noDepth);}
await p.screenshot({path:'artifacts/crowd-render/mobile.png'});assert.deepEqual(errors,[]);
console.log(JSON.stringify({stats,checks,errors},null,2));
}finally{await b.close()}
