import {chromium,devices} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({...devices['iPhone 13 Pro'],locale:'it-IT'}),errors=[];
 page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5174',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await page.locator('#play').tap();
 await page.waitForFunction(()=>window.__frontline.game.enemyBullets.length>0);
 const visible=await page.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;g.phase='paused';w.update(0,g.elapsed);w.scene.render();
  return {shots:g.stats.enemyShots,bullets:g.enemyBullets.length,meshes:w.enemyBulletMeshes.size,shooters:g.enemies.filter(e=>e.shooter).length,enemies:g.enemies.length,shields:document.querySelectorAll('#defense-status svg').length};
 });
 assert.ok(visible.shots>0&&visible.bullets>0);assert.equal(visible.meshes,visible.bullets);assert.ok(visible.shooters<visible.enemies/4);assert.equal(visible.shields,1);
 await page.screenshot({path:'artifacts/enemy-fire-mobile.png'});
 await page.evaluate(()=>{
  const {game:g}=window.__frontline,template=g.enemies[0];g.formations.clear();g.gates=[];g.powerups=[];g.bullets=[];g.enemyBullets=[];g.shotTimer=999;
  g.enemies=[{...template,id:9000,wave:9000,entry:undefined,x:-g.x,lane:-g.lane,distance:g.playerDistance-2,shooter:false,dead:false}];g.phase='playing';
 });
 await page.waitForFunction(()=>window.__frontline.game.phase==='lost');
 const loss=await page.evaluate(()=>({army:window.__frontline.game.soldiers,defense:window.__frontline.game.defense}));
 assert.equal(loss.army,0);assert.equal(loss.defense,0);
 await page.waitForFunction(()=>!document.querySelector('#result').hidden);
 await page.screenshot({path:'artifacts/breach-defeat-mobile.png'});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,visible,loss,errors}));
}finally{await browser.close();}
