import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:480,height:900},locale:'it-IT'}); const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await page.locator('#play').filter({hasText:'INIZIA'}).click();
 for(const mode of ['base','piercing','heavy','rapid','shotgun','sniper','base']){
  await page.evaluate(mode=>{const {game:g}=window.__frontline;g.weapon=mode==='base'?undefined:mode;g.weaponUntil=mode==='base'?0:g.elapsed+20;},mode);
  await page.waitForFunction(mode=>{const {world:w}=window.__frontline;return w.squad.meshes.filter(m=>m.isEnabled()).map(m=>m.name).join()===`squad-blue${mode==='base'?'':'-'+mode}`;},mode);
  const state=await page.evaluate(()=>{const s=window.__frontline.world.squad;return {visible:s.meshes.filter(m=>m.isEnabled()).length,count:s.count,instances:s.meshes.find(m=>m.isEnabled()).thinInstanceCount};});
  assert.equal(state.visible,1);assert.ok(state.instances>=state.count);
  await page.screenshot({path:`artifacts/blaster-${mode}.png`});
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,variants:6,expiry:true,errors}));
} finally {await browser.close();}
