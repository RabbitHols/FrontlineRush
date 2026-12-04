import {chromium,devices} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({...devices['iPhone 13 Pro'],locale:'it-IT'}),errors=[];
 page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5174',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await page.locator('#play').tap();await page.waitForFunction(()=>window.__frontline.game.round===1&&window.__frontline.game.enemies.length);
 // Finish a fixture round; balancing and natural round duration are left to the human playtest.
 await page.evaluate(()=>{const g=window.__frontline.game;g.roundSpawned=999;g.roundSupply=true;g.enemies=[];g.formations.clear();g.enemyBullets=[];g.bullets=[];g.gates=[];g.powerups=[];});
 await page.locator('#round-shop').waitFor({state:'visible'});
 const time=await page.evaluate(()=>window.__frontline.game.elapsed);await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>window.__frontline.game.elapsed),time);
 await page.screenshot({path:'artifacts/round-shop-mobile.png'});
 for(const [width,height] of [[320,568],[390,844],[844,390]]){
  await page.setViewportSize({width,height});
  for(const button of await page.locator('#round-shop button').all()){
   await button.scrollIntoViewIfNeeded();const r=await button.boundingBox();assert.ok(r.width>=44&&r.height>=44);assert.ok(r.x>=0&&r.x+r.width<=width&&r.y>=0&&r.y+r.height<=height);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('#round-settings').tap();await page.locator('#language-toggle').tap();await page.locator('[data-locale="de"]').tap();
 await page.locator('#settings-close').tap();assert.equal(await page.evaluate(()=>window.__frontline.game.phase),'shopping');
 await page.locator('[data-offer="power"]').tap();
 await page.waitForFunction(()=>window.__frontline.game.round===2&&window.__frontline.game.phase==='playing');
 assert.equal(await page.evaluate(()=>window.__frontline.game.roundPower),1);assert.equal(await page.locator('#round-shop').isVisible(),false);
 await page.locator('#pause').tap();await page.locator('#quit').tap();assert.equal(await page.evaluate(()=>window.__frontline.game.roundCoins),0);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,viewports:3,shopPause:true,purchase:true,settings:true,errors}));
}finally{await browser.close();}
