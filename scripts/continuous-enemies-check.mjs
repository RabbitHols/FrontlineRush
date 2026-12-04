import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:390,height:844}});p.setDefaultTimeout(45000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();
 const result=await p.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;g.gates=[];g.obstacles=[];g.save.power=20;g.soldiers=50;g.troops.reset(50);
  let empty=0,longest=0,minProjectedY=Infinity;
  const V=w.camera.position.constructor,M=w.scene.getTransformMatrix().constructor;
  for(let i=0;i<600;i++){
   g.selectLane(g.enemies[0]?.lane??1);g.update(.05);g.events=[];w.update(.05,g.elapsed);
   const viewport=w.camera.viewport.toGlobal(w.engine.getRenderWidth(),w.engine.getRenderHeight());
   const visible=g.enemies.some(e=>{
    const point=V.Project(new V(e.x,e.scale,e.distance-g.distance+3),M.Identity(),w.scene.getTransformMatrix(),viewport);
    const inside=!e.dead&&point.x>=0&&point.x<=viewport.width&&point.y>=0&&point.y<=viewport.height&&point.z>=0&&point.z<=1;
    if(inside)minProjectedY=Math.min(minProjectedY,point.y);return inside;
   });
   empty=visible?0:empty+.05;longest=Math.max(longest,empty);
  }
  g.enemies=[];g.formations.clear();for(let i=0;i<8;i++){g.update(.05);g.events=[];}g.phase='paused';w.update(0,g.elapsed);w.scene.render();
  return {longest,waves:g.wave,minProjectedY,rendered:w.enemyCrowd.count,enemyCount:g.enemies.length};
 });
 assert.ok(result.longest<=1,JSON.stringify(result));assert.ok(result.waves>=5);assert.ok(result.enemyCount>0);await p.screenshot({path:'artifacts/continuous-enemies-mobile.png'});assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,...result,errors}));
}finally{await b.close();}
