import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({locale:'it-IT',viewport:{width:390,height:844}}),errors=[];
 page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5174',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await page.locator('#play').click();
 await page.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;w.engine.stopRenderLoop();g.update=()=>{};g.guided=false;g.enemies=[];g.formations.clear();g.bullets=[];g.events=[];g.distance=0;g.offset=0;
  g.gates=[{id:901,distance:20,passed:false,lucky:false,left:{op:'+',value:10},right:{op:'−',value:3,weapon:'heavy'}}];
  g.powerups=[{id:902,lane:-1,distance:10,hp:50,maxHp:50,reward:'troops',collected:false}];w.update(0,0);w.scene.render();
 });
 assert.deepEqual(await page.evaluate(()=>window.__frontline.world.gateMeshes[0].getChildMeshes().filter(m=>m.name==='gate-top').map(m=>m.material.diffuseColor.toHexString())),['#1676ED','#E24640']);
 await page.screenshot({path:'artifacts/mobile-portals.png'});
 const result=await page.evaluate(()=>{
  const {game:g,world:w}=window.__frontline,box=g.powerups[0],before=g.soldiers;
  g.hitPowerup(box,10);const intermediate=box.hp;w.update(0,0);w.scene.render();
  g.hitPowerup(box,3);g.hitPowerup(box,99);
  for(const event of g.events)if(event.type==='crate-break')w.breakCrate(event.x,event.distance-g.distance+3);
  w.update(0,0);w.scene.render();
  return {intermediate,hp:box.hp,collected:box.collected,gain:g.soldiers-before,breaks:g.events.filter(e=>e.type==='crate-break').length,visible:w.powerupMeshes.has(box.id),fragments:w.crateShards.length};
 });
 assert.deepEqual(result,{intermediate:10,hp:0,collected:true,gain:5,breaks:1,visible:false,fragments:12});
 await page.screenshot({path:'artifacts/mobile-crate-break.png'});
 assert.equal(await page.evaluate(()=>{const w=window.__frontline.world,life=w.crateShards[0].life;w.update(0,0);return life===w.crateShards[0].life;}),true);
 await page.evaluate(()=>{const w=window.__frontline.world;for(let i=0;i<80;i++)w.update(.02,i*.02);});
 assert.equal(await page.evaluate(()=>window.__frontline.world.crateShards.length),0);
 for(const [width,height] of [[320,568],[390,844],[844,390]]){
  await page.setViewportSize({width,height});
  const bounds=await page.evaluate(()=>{const ids=['hud','language-toggle','pause','lane-left','lane-right'];return ids.map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {id,inBounds:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight};});});
  assert.ok(bounds.every(b=>b.inBounds),JSON.stringify(bounds));
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,gateColors:true,crate:result,viewports:3,errors}));
}finally{await browser.close();}
