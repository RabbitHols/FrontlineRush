import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:390,height:844}});p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();
 assert.equal(await p.locator('#weapon-heavy').isDisabled(),true);
 await p.evaluate(()=>{window.__frontline.game.save.coins=200;});await p.locator('#open-armory').click();
 await p.locator('#weapon-heavy').click();assert.equal(await p.evaluate(()=>window.__frontline.game.save.coins),200);
 await p.screenshot({path:'artifacts/armory-mobile.png'});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.locator('#armory-play').click();assert.equal(await p.evaluate(()=>window.__frontline.game.save.coins),120);
 await p.waitForFunction(()=>window.__frontline.world.squad.meshes.some(m=>m.isEnabled()&&m.name==='squad-blue-heavy'));
 assert.match(await p.locator('#weapon-status').innerText(),/Questa corsa/);
 await p.locator('#pause').click();await p.locator('#quit').click();await p.locator('#open-armory').click();
 assert.equal(await p.locator('#weapon-base').getAttribute('aria-pressed'),'true');
 await p.locator('#weapon-piercing').click();await p.locator('#armory-play').click();
 assert.equal(await p.evaluate(()=>window.__frontline.game.activeWeapon),'piercing');assert.equal(await p.evaluate(()=>window.__frontline.game.save.coins),60);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,selectionFree:true,chargedOnStart:true,repurchase:true,errors}));
}finally{await b.close();}
