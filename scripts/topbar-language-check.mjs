import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:390,height:844}}),errors=[];p.setDefaultTimeout(45000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!document.querySelector('#language-toggle').disabled);
 assert.equal(await p.locator('#home .language-picker').count(),0);
 const placement=await p.evaluate(()=>({sound:document.querySelector('#sound').getBoundingClientRect().right,language:document.querySelector('#language-toggle').getBoundingClientRect().left}));assert.ok(placement.language>placement.sound);
 await p.locator('#language-toggle').click();assert.equal(await p.locator('#language-menu button').count(),10);await p.screenshot({path:'artifacts/language-topbar-menu.png'});
 await p.keyboard.press('Escape');assert.equal(await p.locator('#language-toggle').getAttribute('aria-expanded'),'false');assert.equal(await p.locator('#language-toggle').evaluate(e=>e===document.activeElement),true);
 for(const code of ['it','en','es','pt-BR','fr','de','ru','zh-Hans','ja','ko']){
  await p.locator('#language-toggle').click();const option=p.locator(`[data-locale="${code}"]`);assert.ok((await option.locator('span').first().textContent()).length>0);await option.click();
  assert.equal(await p.locator('html').getAttribute('lang'),code);assert.equal(await p.evaluate(()=>window.__frontline.game.save.locale),code);
  assert.equal(await option.getAttribute('aria-checked'),'true');
 }
 await p.locator('#language-toggle').click();await p.locator('[data-locale="pt-BR"]').click();await p.setViewportSize({width:320,height:568});
 await p.locator('#play').click();await p.waitForFunction(()=>window.__frontline.game.elapsed>.1);await p.locator('#language-toggle').click();
 const time=await p.evaluate(()=>window.__frontline.game.elapsed);assert.equal(await p.evaluate(()=>window.__frontline.game.phase),'paused');await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>window.__frontline.game.elapsed),time);
 const bounds=await p.evaluate(()=>{const ids=['coins','sound','language-toggle','pause'];return ids.map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {id,left:r.left,right:r.right};});});for(const r of bounds)assert.ok(r.left>=0&&r.right<=320,JSON.stringify(bounds));
 await p.locator('[data-locale="en"]').click();assert.equal(await p.evaluate(()=>window.__frontline.game.phase),'playing');
 await p.locator('#language-toggle').click();await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');assert.equal(await p.locator('html').getAttribute('lang'),'es');
 await p.locator('#pause').click();assert.equal(await p.evaluate(()=>window.__frontline.game.phase),'paused');await p.locator('#resume').click();
 await p.evaluate(()=>window.__frontline.world.engine.stopRenderLoop());assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,languages:10,placement,bounds,pauseWhileChoosing:true,keyboard:true,errors}));
}finally{await b.close();}
