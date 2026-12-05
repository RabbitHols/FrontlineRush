// Opening ×3 portal, first clash, hearts HUD and emergency rescue on a phone viewport.
// Requires the dev server (npm run dev). Game logic is stepped from the page, so the check
// also works where headless WebGL renders only a few frames per second.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,locale:'it-IT'}),errors=[];
 page.setDefaultTimeout(240000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5174',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await page.evaluate(()=>document.querySelector('#play').click());
 // A simple player: hold the lane of the nearest group, as the bots in round-director-sim do.
 const step=seconds=>page.evaluate(s=>{const g=window.__frontline.game;for(let t=0;t<s&&g.phase==='playing';t+=1/30){const near=g.enemies.filter(e=>!e.dead&&!e.escaped&&e.distance>g.playerDistance).sort((a,b)=>a.distance-b.distance)[0];if(near)g.selectLane(near.lane);g.update(1/30);}return {t:g.elapsed,soldiers:g.soldiers,enemies:g.enemies.length,hearts:g.defense,gate:g.gates[0]};},seconds);
 const hold=async()=>{await page.evaluate(()=>{window.__frontline.game.phase='paused';});await page.waitForTimeout(1500);};
 const resume=()=>page.evaluate(()=>{window.__frontline.game.phase='playing';});
 let state=await step(1.6);
 const choice=state.gate&&(await page.evaluate(()=>window.__frontline.game.lane))<0?state.gate.left:state.gate?.right;
 assert.equal(choice?.op,'×');assert.equal(choice.value,3);
 assert.equal(await page.locator('#defense-status svg').count(),3);assert.equal(await page.locator('#defense-status svg.empty').count(),0);
 await hold();await page.screenshot({path:'artifacts/opening-x3-portal.png'});await resume();
 state=await step(2);assert.equal(state.soldiers,36,'12 soldiers become 36');assert.ok(state.enemies>=20,'a crowd follows the portal');
 // The first kill marks the first clash; the screenshot follows once the crowd is being mowed down.
 do{state=await step(.1);}while(await page.evaluate(()=>window.__frontline.game.kills===0)&&state.t<15);
 assert.ok(state.t<10,`first clash within 10 s (${state.t.toFixed(1)} s)`);
 do{state=await step(.1);}while(await page.evaluate(()=>window.__frontline.game.kills<12)&&state.t<15);
 await hold();await page.screenshot({path:'artifacts/opening-first-clash.png'});await resume();
 // Force one escape in the other lane: exactly one heart, and the rescue arrives once.
 await page.evaluate(()=>{const g=window.__frontline.game,e=g.enemies[0];g.enemies.push({...e,id:99999,wave:999,lane:-g.lane,x:-g.x,distance:g.playerDistance-1.5,shooter:false,entry:undefined});});
 state=await step(.1);assert.equal(state.hearts,2);
 await hold();
 assert.equal(await page.locator('#defense-status svg.empty').count(),1);
 assert.equal(await page.locator('#defense-status').getAttribute('aria-label'),'CUORI · 2/3');
 assert.equal(await page.evaluate(()=>window.__frontline.game.rescueUsed),true);
 await page.screenshot({path:'artifacts/heart-lost-rescue.png'});
 assert.deepEqual(errors,[]);
 console.log('hearts-opening-check ok');
}finally{await browser.close();}
