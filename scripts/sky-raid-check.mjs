import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({locale:'it-IT',viewport:{width:390,height:844}}),errors=[];
 page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await page.locator('#play').click();
 const quota=await page.evaluate(()=>{
  const g=window.__frontline.game;g.soldiers=40;g.troops.reset(40);g.elapsed=60;g.enemies=[];g.enemyBullets=[];g.formations.clear();g.gates=[];g.powerups=[];g.events=[];g.nextSkyRaidAt=0;g.nextPowerup=Infinity;g.nextGate=Infinity;g.recoveryUntil=0;
  if(!g.trySkyRaid())throw Error('Raid did not start');
  const update=g.update.bind(g);window.skyPauseAt=60.7;window.skyContactIds=[];
  g.update=dt=>{update(dt);for(const e of g.events)if(e.type==='drop-contact')window.skyContactIds.push(e.fallen.id);if(g.elapsed>=window.skyPauseAt)g.phase='paused';};
  return g.skyRaiders.length;
 });
 await page.waitForFunction(()=>window.__frontline.game.phase==='paused');
 const falling=await page.evaluate(()=>{const {game:g,world:w}=window.__frontline;return {army:g.soldiers,airborne:g.skyRaiders.filter(e=>e.y>0).length,rendered:w.enemyCrowd.count,elapsed:g.elapsed};});
 assert.equal(falling.army,40);assert.equal(falling.airborne,quota);assert.equal(falling.rendered,quota);
 await page.screenshot({path:'artifacts/sky-raid-falling.png'});
 await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.__frontline.game.elapsed),falling.elapsed);
 await page.evaluate(()=>{window.skyPauseAt=63;window.__frontline.game.phase='playing';});
 await page.waitForFunction(()=>window.__frontline.game.phase==='paused');
 const contact=await page.evaluate(()=>({army:window.__frontline.game.soldiers,report:window.__frontline.game.skyRaids[0],raiders:window.__frontline.game.skyRaiders.length,ids:[...new Set(window.skyContactIds)].length}));
 assert.equal(contact.raiders,0);assert.equal(contact.army,40-quota);assert.equal(contact.report.actualLoss,quota);assert.equal(contact.ids,quota);assert.ok(contact.army>=20);
 await page.screenshot({path:'artifacts/sky-raid-after-contact.png'});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,quota,falling,contact,errors}));
}finally{await browser.close();}
