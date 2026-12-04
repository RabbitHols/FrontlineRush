import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({locale:'it-IT',viewport:{width:390,height:844}}),errors=[];
 page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://www.youtube.com/game_api/v1',route=>route.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5174',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await page.evaluate(()=>{window.previousGate=window.__frontline.world.gateMeshes[0];});
 await page.locator('#play').click();
 await page.waitForFunction(()=>window.__frontline.world.gateMeshes[0]!==window.previousGate);
 // Reusing gate id 0 for the tutorial must redraw +5, not keep the home preview's old values.
 assert.equal(await page.evaluate(()=>window.__frontline.game.gates[0].left.value),5);
 const count=await page.evaluate(()=>{
  const g=window.__frontline.game;g.guided=false;g.soldiers=40;g.troops.reset(40);g.elapsed=60;g.enemies=[];g.enemyBullets=[];g.formations.clear();g.gates=[];g.powerups=[];g.events=[];g.nextSkyRaidAt=0;g.nextPowerup=Infinity;g.nextGate=Infinity;g.recoveryUntil=0;
  if(!g.trySkyRaid())throw Error('Raid did not start');
  const update=g.update.bind(g);window.skyPauseAt=60.8;
  g.update=()=>{for(let i=0;i<15&&g.elapsed<window.skyPauseAt&&g.phase==='playing';i++)update(1/60);if(g.elapsed>=window.skyPauseAt)g.phase='paused';};
  return g.skyRaiders.length;
 });
 await page.waitForFunction(()=>window.__frontline.game.phase==='paused');
 const warning=await page.evaluate(()=>{const {game:g,world:w}=window.__frontline;return {army:g.soldiers,rendered:w.enemyCrowd.count,markers:w.dropRings.count,elapsed:g.elapsed};});
 assert.equal(warning.army,40);assert.equal(warning.rendered,0);assert.equal(warning.markers,count);
 await page.screenshot({path:'artifacts/sky-raid-warning.png'});
 await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.__frontline.game.elapsed),warning.elapsed);
 await page.evaluate(()=>{window.skyPauseAt=65;const g=window.__frontline.game;g.selectLane(g.skyRaiders[0].lane===1?-1:1);g.phase='playing';});
 await page.waitForFunction(()=>window.__frontline.game.phase==='paused');
 const result=await page.evaluate(()=>({army:window.__frontline.game.soldiers,defense:window.__frontline.game.defense,report:window.__frontline.game.skyRaids[0],raiders:window.__frontline.game.skyRaiders.length}));
 assert.equal(result.raiders,0);assert.equal(result.army,40);assert.equal(result.defense,1);assert.equal(result.report.actualLoss,0);
 await page.screenshot({path:'artifacts/sky-raid-dodged.png'});assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,count,warning,result,errors}));
}finally{await browser.close();}
