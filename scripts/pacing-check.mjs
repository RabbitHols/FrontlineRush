import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:390,height:844}});p.setDefaultTimeout(45000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();
 const target=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.enemies=[];g.enemyBullets=[];g.formations.clear();g.gates=[];g.obstacles=[];g.events=[];g.soldiers=50;g.troops.reset(50);g.elapsed=g.director.targetDuration-12;w.rebuild();return g.director.targetDuration;});
 await p.waitForFunction(()=>window.__frontline.game.events.length===0&&window.__frontline.game.enemyBullets.some(b=>b.finale));
 await p.screenshot({path:'artifacts/gaussian-final-assault.png'});
 await p.locator('#pause').click();const before=await p.evaluate(()=>window.__frontline.game.elapsed);await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>window.__frontline.game.elapsed),before);await p.locator('#resume').click();
 await p.locator('#result').waitFor({state:'visible'});
 const result=await p.evaluate(()=>({time:window.__frontline.game.elapsed,troops:window.__frontline.game.soldiers,visualLosses:window.__frontline.world.squad.pendingLosses}));
 assert.ok(result.time>=180&&result.time<=600);assert.ok(Math.abs(result.time-target)<1);assert.equal(result.troops,0);assert.equal(result.visualLosses,0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,target,...result,errors}));
}finally{await b.close();}
