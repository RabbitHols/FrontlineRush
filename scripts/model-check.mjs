import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
  const page=await browser.newPage({locale:'it-IT',viewport:{width:1200,height:900}});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
  await page.goto('http://127.0.0.1:5173/models.html',{waitUntil:'networkidle'});
  await page.locator('#status').filter({hasText:'GLB'}).waitFor();
  await page.getByRole('button',{name:'Riposo'}).click();await page.waitForTimeout(500);
  await mkdir('artifacts',{recursive:true});
  await page.screenshot({path:'artifacts/soldiers-preview.png'});
  await page.getByRole('button',{name:'Sparo',exact:true}).click();await page.waitForTimeout(200);
  assert.equal(await page.locator('[data-motion="fire"]').getAttribute('class'),'active');
  await page.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});
  await page.locator('#play').filter({hasText:'INIZIA'}).waitFor();
  const count=await page.evaluate(()=>window.__frontline.world.squad.count);assert.equal(count,12);
  await page.setViewportSize({width:480,height:900});await page.locator('#play').click();await page.waitForTimeout(800);
  await page.screenshot({path:'artifacts/game-new-soldiers.png'});
  const animated=await page.evaluate(()=>{const w=window.__frontline.world;return {enemies:w.enemyCrowd.count,instances:w.squad.meshes.find(m=>m.isEnabled()).thinInstanceCount};});
  assert.ok(animated.enemies>0);assert.ok(animated.instances>=12);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({passed:true,models:count,...animated,errors}));
}finally{await browser.close();}
