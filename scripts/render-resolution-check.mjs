import {chromium,devices} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({...devices['iPhone 13 Pro'],locale:'it-IT'}),errors=[];
 page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5174',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await page.locator('#play').tap();
 await page.evaluate(()=>{const {game:g,world:w}=window.__frontline;w.engine.stopRenderLoop();g.soldiers=40;g.troops.reset(40);w.update(0,0);w.scene.render();});
 const sizes=[];
 for(const [width,height] of [[390,844],[844,390],[390,664]]){
  await page.setViewportSize({width,height});
  await page.evaluate(()=>{const w=window.__frontline.world;w.resize();w.scene.render();});
  const size=await page.evaluate(()=>{const c=document.querySelector('#game'),w=window.__frontline.world;return {css:[c.clientWidth,c.clientHeight],buffer:[c.width,c.height],scale:w.engine.getHardwareScalingLevel(),aa:w.engine.getCreationOptions().antialias};});
  assert.deepEqual(size.buffer,[width*2,height*2]);assert.equal(size.scale,.5);assert.equal(size.aa,true);sizes.push(size);
  if(width===390&&height===844)await page.screenshot({path:'artifacts/retina-phone.png'});
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,sizes,errors}));
}finally{await browser.close();}
