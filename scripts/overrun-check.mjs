import {chromium,devices} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({...devices['iPhone 13 Pro'],locale:'it-IT'}),errors=[];
 page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5174',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);await page.locator('#play').tap();
 await page.waitForFunction(()=>window.__frontline.game.enemies.length);
 await page.evaluate(()=>{const g=window.__frontline.game,t=g.enemies[0];g.formations.clear();g.gates=[];g.powerups=[];g.bullets=[];g.enemyBullets=[];g.shotTimer=999;
  g.enemies=Array.from({length:6},(_,i)=>({...t,id:9000+i,x:-g.x+(i%3-1)*.6,lane:-g.lane,distance:g.playerDistance-1.2+Math.floor(i/3)*.7,shooter:false,entry:undefined}));});
 await page.waitForFunction(()=>window.__frontline.game.phase==='overrun'&&window.__frontline.game.enemyBullets.length>0);
 await page.locator('#pause').tap();
 const state=await page.evaluate(()=>({phase:window.__frontline.game.phase,age:window.__frontline.game.overrun.age,army:window.__frontline.game.soldiers}));assert.equal(state.phase,'paused');
 await page.screenshot({path:'artifacts/overrun-paused.png'});
 await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.__frontline.game.overrun.age),state.age);
 await page.locator('#resume').tap();
 // Freeze only for a clear screenshot of the rear attack; restore the real frame loop afterwards.
 await page.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.phase='paused';document.querySelector('#pause-screen').hidden=true;w.update(.05,g.elapsed+g.overrun.age);w.scene.render();});
 await page.screenshot({path:'artifacts/overrun-rear-fire.png'});
 const visible=await page.evaluate(()=>{const {game:g,world:w}=window.__frontline;const shots=w.enemyBulletMeshes.size;g.phase='overrun';return shots;});assert.ok(visible>0);
 await page.waitForFunction(()=>!document.querySelector('#result').hidden);
 assert.equal(await page.evaluate(()=>window.__frontline.game.soldiers),0);assert.equal(await page.evaluate(()=>window.__frontline.game.save.runs),1);
 await page.locator('#retry').tap();await page.waitForFunction(()=>window.__frontline.game.phase==='playing'&&!window.__frontline.game.overrun);
 assert.equal(await page.locator('#lane-controls').isVisible(),true);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,visible,pause:true,replay:true,errors}));
}finally{await browser.close();}
