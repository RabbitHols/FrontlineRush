import {chromium,devices} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({...devices['iPhone 13 Pro'],locale:'it-IT'}),errors=[];
 page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5174',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await page.screenshot({path:'artifacts/touch-home.png'});
 await page.locator('#settings').tap();assert.equal(await page.locator('#pause-screen').isVisible(),true);
 for(const id of ['settings-close','sound','language-toggle','resume']){const r=await page.locator('#'+id).boundingBox();assert.ok(r.height>=52&&r.width>=52,id);}
 await page.screenshot({path:'artifacts/touch-settings.png'});
 await page.locator('#sound').tap();assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false');await page.locator('#sound').tap();
 await page.locator('#language-toggle').tap();await page.locator('[data-locale="de"]').tap();assert.equal(await page.locator('html').getAttribute('lang'),'de');
 await page.locator('#language-toggle').tap();await page.locator('[data-locale="it"]').tap();
 await page.locator('#settings-close').tap();await page.locator('#play').tap();
 await page.waitForFunction(()=>window.__frontline.audioState==='running');
 await page.screenshot({path:'artifacts/floating-hud.png'});
 assert.equal(await page.locator('#hud').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
 await page.locator('#pause').tap();const time=await page.evaluate(()=>window.__frontline.game.elapsed);
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  for(const locale of ['it','de','ru']){
   await page.locator('#language-toggle').tap();await page.locator(`[data-locale="${locale}"]`).tap();
   const fit=await page.locator('#sound').evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,font:getComputedStyle(el).fontSize,inside:Array.from(el.children).every(c=>{const b=c.getBoundingClientRect();return b.left>=r.left&&b.right<=r.right&&b.top>=r.top&&b.bottom<=r.bottom;}),overflow:el.scrollWidth>el.clientWidth};});
   assert.ok(fit.width>200&&fit.font==='17px'&&fit.inside&&!fit.overflow,JSON.stringify(fit));
  }
 }
 await page.locator('#language-toggle').tap();await page.locator('[data-locale="it"]').tap();
 await page.screenshot({path:'artifacts/paused-audio-row.png'});

 await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.__frontline.game.elapsed),time);
 await page.locator('#language-toggle').tap();await page.locator('[data-locale="en"]').tap();assert.equal(await page.evaluate(()=>window.__frontline.game.phase),'paused');
 await page.locator('#resume').tap();assert.equal(await page.evaluate(()=>window.__frontline.game.phase),'playing');
 await page.locator('#pause').tap();await page.locator('#quit').tap();
 await page.evaluate(()=>{const g=window.__frontline.game;g.save.completedRuns=6;g.save.tutorialComplete=true;g.save.coins=1000;});
 // Refresh the menu through its normal settings sound toggle.
 await page.locator('#settings').tap();await page.locator('#sound').tap();await page.locator('#sound').tap();await page.locator('#settings-close').tap();
 await page.locator('#open-armory').tap();await page.locator('#weapon-grenade').scrollIntoViewIfNeeded();await page.screenshot({path:'artifacts/touch-armory.png'});
 {const view=page.viewportSize();for(const id of ['armory-close','armory-play']){const r=await page.locator('#'+id).boundingBox();assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=view.width&&r.y+r.height<=view.height,id);}}
 await page.locator('#armory-close').tap();
 for(const [width,height] of [[320,568],[390,844],[844,390]]){
  await page.setViewportSize({width,height});await page.locator('#settings').tap();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  for(const id of ['settings-close','language-toggle','resume']){await page.locator('#'+id).scrollIntoViewIfNeeded();const r=await page.locator('#'+id).boundingBox();assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=width&&r.y+r.height<=height,id);}
  await page.locator('#settings-close').tap();
 }
 await page.evaluate(()=>window.__frontline.world.engine.stopRenderLoop());assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,touch:true,settings:true,mute:true,language:true,pause:true,viewports:3,errors}));
}finally{await browser.close();}
