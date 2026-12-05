import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:390,height:844}});p.setDefaultTimeout(90000);
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:5181',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);await p.locator('#play').click();
 await p.evaluate(()=>{const {world:w,game:g}=window.__frontline;w.engine.stopRenderLoop();g.reset();g.start();g.gates=[];g.obstacles=[];g.powerups=[];g.bullets=[];g.enemyBullets=[];g.shotTimer=999;w.rebuild();});
 await mkdir('artifacts/circular-formation',{recursive:true});
 const sizes=[];
 for(const count of [12,36,50]){
  const result=await p.evaluate(count=>{
   const {world:w,game:g}=window.__frontline;g.soldiers=count;g.troops.reset(count);g.x=g.targetX=2.35;g.offset=0;g.elapsed=2.5;
   document.getElementById('army').textContent=String(count);
   for(let i=0;i<60;i++)w.update(1/60,g.elapsed);w.scene.render();
   const V=w.camera.position.constructor,viewport=w.camera.viewport.toGlobal(w.engine.getRenderWidth(),w.engine.getRenderHeight());w.player.computeWorldMatrix(true);
   const points=g.troops.units.flatMap(u=>[0,u.scale*2.05].map(y=>V.Project(new V(u.x,y,u.z),w.player.getWorldMatrix(),w.scene.getTransformMatrix(),viewport)));
   return {count,rendered:w.squad.count,instances:w.squad.meshes.find(m=>m.isEnabled()).thinInstanceCount,width:g.troops.halfWidth*2,depth:g.troops.depth,
    minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),maxY:Math.max(...points.map(p=>p.y)),screenWidth:w.engine.getRenderWidth(),screenHeight:w.engine.getRenderHeight()};
  },count);
  assert.equal(result.rendered,count);assert.equal(result.instances,count);assert.ok(result.minX>0&&result.maxX<result.screenWidth);assert.ok(result.maxY<result.screenHeight-75);
  sizes.push(result);await p.screenshot({path:`artifacts/circular-formation/squad-${count}.png`});
 }
 const movement=await p.evaluate(()=>{
  const {world:w,game:g}=window.__frontline;g.targetX=-2.35;
  for(let i=0;i<180;i++){const before=g.troops.center(g.x);g.x+=(g.targetX-g.x)*(1-Math.exp(-10/60));g.troops.update(1/60,g.troops.center(g.x)-before);g.elapsed+=1/60;w.update(1/60,g.elapsed);}
  w.scene.render();const center=g.troops.center(g.x),units=g.troops.units;
  return {center,count:units.length,left:Math.min(...units.map(u=>u.x+center))-.3264,right:Math.max(...units.map(u=>u.x+center))+.3264};
 });
 assert.ok(movement.center<0);assert.equal(movement.count,50);assert.ok(movement.left>=-4.501&&movement.right<=4.501);
 await p.screenshot({path:'artifacts/circular-formation/left-lane.png'});
 const recruit=await p.evaluate(()=>{
  const {world:w,game:g}=window.__frontline;g.soldiers=12;g.troops.reset(12);g.soldiers=36;g.troops.sync(36);
  const joining=g.troops.units.filter(u=>u.joining).length;
  for(let i=0;i<300;i++)g.troops.update(1/60);
  const lost=g.troops.remove(9,0);g.soldiers=27;for(let i=0;i<180;i++)g.troops.update(1/60);
  w.update(.1,g.elapsed);w.scene.render();return {joining,remaining:g.troops.units.length,stillJoining:g.troops.units.some(u=>u.joining),lost:lost.length};
 });
 assert.deepEqual(recruit,{joining:24,remaining:27,stillJoining:false,lost:9});assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,sizes,movement,recruit,errors},null,2));
}finally{await b.close()}
