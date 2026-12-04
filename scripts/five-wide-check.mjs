import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:480,height:900}});p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();
 const count=await p.evaluate(()=>{const {game:g}=window.__frontline;g.save.army=13;g.reset();g.start();g.gates=[];g.obstacles=[];g.shotTimer=999;const group=g.formations.get(1);group.distance=16;group.speed=0;g.enemies.forEach(e=>e.shooter=false);g.update(.01);const rear=g.enemies[20];g.bullets=[{id:900,x:rear.x,distance:rear.distance-.6,damage:group.unitHp*3,dead:false,lane:rear.lane}];return {allies:g.troops.units.filter(u=>Math.abs(u.z)<.01).length,enemies:group.columns};});
 assert.equal(count.allies,5);assert.equal(count.enemies,5);
 await p.waitForFunction(()=>window.__frontline.world.enemyCrowd.casualties.some(c=>c.age>.2));
 const state=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.phase='paused';w.update(0,g.elapsed);w.scene.render();const c=w.enemyCrowd.meshes[0].material._colors3.hurtColor;return {casualties:w.enemyCrowd.pendingLosses,colour:[c.r,c.g,c.b]};});
 assert.ok(state.casualties>=1);assert.deepEqual(state.colour,[1,.12,.06]);await p.screenshot({path:'artifacts/five-wide-red-casualties.png'});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,...count,...state,errors}));
}finally{await b.close();}
