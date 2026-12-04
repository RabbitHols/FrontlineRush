import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:480,height:900}});p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();
 const count=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.save.army=13;g.reset();g.start();g.obstacles=[];g.gates=[];g.shotTimer=100;for(let i=0;i<20;i++)g.update(.05);g.phase='paused';g.events=[];w.update(0,g.elapsed);w.scene.render();return {enemies:g.enemies.length,rendered:w.enemyCrowd.count,hp:g.enemies[0].hp};});
 assert.ok(count.enemies>=100);assert.equal(count.enemies,count.rendered);assert.equal(count.hp,.55);await p.screenshot({path:'artifacts/enemy-stream.png'});
 const recovery=await p.evaluate(()=>{const {game:g}=window.__frontline;g.reset();g.start();g.enemies=[];g.formations.clear();g.obstacles=[];g.gates=[{id:2,distance:10,passed:false,lucky:false,left:{op:'+',value:5},right:{op:'+',value:5}}];const wave=g.wave;for(let i=0;i<60;i++)g.update(.05);const quiet=g.wave===wave&&g.enemies.length===0;for(let i=0;i<40;i++)g.update(.05);return {quiet,resumed:g.wave>wave};});
 assert.equal(recovery.quiet,true);assert.equal(recovery.resumed,true);assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,...count,...recovery,errors}));
}finally{await b.close();}
