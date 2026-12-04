import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({locale:'it-IT',viewport:{width:390,height:844}}),errors=[];
 page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5174',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 console.log('loaded');await page.locator('#play').click();
 await page.evaluate(()=>{
  const g=window.__frontline.game,update=g.update.bind(g);window.until=20.25;window.originalUpdate=update;
  g.update=()=>{
   if(g.phase!=='playing'||g.elapsed>=window.until)return;
   for(let i=0;i<120&&g.elapsed<window.until&&g.phase==='playing';i++){
    const threat=g.enemies.filter(e=>!e.dead&&!e.entry).sort((a,b)=>a.distance-b.distance)[0];
    const gate=g.gates.find(p=>!p.passed&&p.distance-g.playerDistance<9),crate=g.powerups.find(p=>!p.collected&&p.distance>g.playerDistance&&p.distance-g.playerDistance<23);
    if(threat&&threat.distance-g.playerDistance<20)g.selectLane(threat.lane);else if(gate)g.selectLane(-1);else if(crate)g.selectLane(crate.lane);else if(threat)g.selectLane(threat.lane);
    g.events=[];update(1/60);
   }
  };
 });
 await page.waitForFunction(()=>window.__frontline.game.elapsed>=20.25||window.__frontline.game.phase==='lost');
 assert.equal(await page.evaluate(()=>window.__frontline.game.phase),'playing');
 assert.equal(await page.evaluate(()=>new Set(window.__frontline.game.enemies.map(e=>e.lane)).size),2);
 console.log('two lanes');await page.screenshot({path:'artifacts/sequence-two-lanes.png'});
 await page.evaluate(()=>{window.until=65;});await page.waitForFunction(()=>window.__frontline.game.elapsed>=65||window.__frontline.game.phase==='lost');
 assert.equal(await page.evaluate(()=>window.__frontline.game.phase),'playing');
 assert.ok(await page.evaluate(()=>window.__frontline.game.enemies.some(e=>e.entry)));
 assert.equal(await page.evaluate(()=>window.__frontline.world.bridgeMeshes.size),1);
 console.log('overpass');await page.screenshot({path:'artifacts/sequence-overpass.png'});
 await page.locator('#pause').click();const frozen=await page.evaluate(()=>window.__frontline.game.elapsed);await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.__frontline.game.elapsed),frozen);await page.locator('#resume').click();
 await page.evaluate(()=>{window.until=67.65;});await page.waitForFunction(()=>window.__frontline.game.elapsed>=67.65);
 await page.screenshot({path:'artifacts/sequence-landing.png'});
 await page.evaluate(()=>{window.until=121;});await page.waitForFunction(()=>window.__frontline.game.elapsed>=121||window.__frontline.game.phase==='lost');
 const result=await page.evaluate(()=>({phase:window.__frontline.game.phase,army:window.__frontline.game.soldiers,losses:window.__frontline.game.stats.losses,patterns:window.__frontline.game.encounterHistory.slice(0,6).map(e=>e.kind)}));
 assert.equal(result.phase,'playing');assert.deepEqual(result.patterns,['build','pincer','recover','overpass','recover','siege']);assert.ok(result.losses>5);
 assert.equal(await page.locator('#toast').evaluate(el=>el.classList.contains('visible')),false);
 await page.screenshot({path:'artifacts/sequence-endless.png'});
 await page.setViewportSize({width:320,height:568});await page.screenshot({path:'artifacts/sequence-small-phone.png'});
 await page.evaluate(()=>window.__frontline.game.finish());await page.locator('#result').waitFor({state:'visible'});
 await page.locator('#continue').click();assert.equal(await page.evaluate(()=>window.__frontline.world.bridgeMeshes.size),0);
 await page.locator('#play').click();assert.equal(await page.evaluate(()=>window.__frontline.game.choreographed),true);
 await page.evaluate(()=>window.__frontline.world.engine.stopRenderLoop());assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,...result,pause:true,replay:true,errors}));
}finally{await browser.close();}
