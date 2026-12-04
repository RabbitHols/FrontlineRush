import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:480,height:900}});p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();
 const before=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.reset();g.start();g.gates=[];g.obstacles=[];g.shotTimer=999;const group=g.formations.get(1);group.distance=16;group.speed=0;g.enemies.forEach(e=>e.shooter=false);g.update(.01);g.phase='paused';g.events=[];w.update(0,g.elapsed);w.scene.render();return {ids:g.enemies.map(e=>e.id),enemyScale:g.enemies[0].scale,allyScale:g.troops.units[0].scale};});
 assert.equal(before.enemyScale,before.allyScale);await p.screenshot({path:'artifacts/enemies-full-size.png'});
 const after=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.phase='playing';const rear=g.enemies[20],group=g.formations.get(1);g.bullets=[{id:900,x:rear.x,distance:rear.distance-.6,damage:group.unitHp*5,dead:false,lane:rear.lane}];g.update(.05);g.events=[];for(let i=0;i<30;i++)g.update(.05);g.phase='paused';w.update(0,g.elapsed);w.scene.render();return {ids:g.enemies.map(e=>e.id),frontSlot:g.enemies[0].slotZ,rendered:w.enemyCrowd.count,kills:g.kills};});
 assert.deepEqual(after.ids,before.ids.slice(5));assert.equal(after.kills,5);assert.ok(after.frontSlot<.001);assert.equal(after.rendered,after.ids.length);await p.screenshot({path:'artifacts/enemies-reformed.png'});assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,enemyScale:before.enemyScale,allyScale:before.allyScale,frontLosses:5,reformed:true,errors}));
}finally{await b.close();}
