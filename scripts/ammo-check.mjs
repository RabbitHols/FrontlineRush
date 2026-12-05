import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:390,height:844}});p.setDefaultTimeout(90000);const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:5181',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);await p.locator('#play').click();
 await mkdir('artifacts/ammo',{recursive:true});
 const stocked=await p.evaluate(async()=>{
  const {world:w,game:g}=window.__frontline;window.__ammoFrame=w.engine._activeRenderLoops[0];w.engine.stopRenderLoop();w.engine.getDeltaTime=()=>1000/60;
  const {AmmoSupply}=await import('/src/ammo.ts');g.reset();g.start(undefined,{rounds:true});w.rebuild();g.ammoSupply=new AmmoSupply(1);g.gates=[];g.roundHoldUntil=Infinity;g.events=[];
  window.__ammoFrame();await w.scene.whenReadyAsync();window.__ammoFrame();
  return {ammo:g.ammo,crates:g.ammoPickups.length,models:w.ammoBoxes.count,labels:w.ammoLabels.count,dry:g.ammoSupply.dry};
 });
 assert.equal(stocked.ammo,90);assert.equal(stocked.dry,false);assert.equal(stocked.models,1);assert.equal(stocked.labels,1);
 await p.screenshot({path:'artifacts/ammo/crate.png'});
 const empty=await p.evaluate(()=>{
  const {game:g}=window.__frontline;g.ammo=1;g.shotTimer=0;g.targetAhead=()=>true;window.__ammoFrame();const fired=g.bullets.length;
  g.bullets=[];g.shotTimer=0;window.__ammoFrame();return {ammo:g.ammo,fired,after:g.bullets.length};
 });
 assert.equal(empty.ammo,0);assert.ok(empty.fired>0);assert.equal(empty.after,0);assert.equal(await p.locator('#ammo-count').textContent(),'0');assert.ok(await p.locator('#ammo-stat').evaluate(e=>e.classList.contains('empty')));
 await p.screenshot({path:'artifacts/ammo/empty.png'});
 const refill=await p.evaluate(()=>{
  const {game:g}=window.__frontline;g.ammoPickups=[{id:100,lane:g.lane,distance:g.playerDistance+.01,amount:60,taken:false}];window.__ammoFrame();
  return {ammo:g.ammo,bullets:g.bullets.length,taken:g.ammoPickups[0].taken};
 });
 assert.equal(refill.ammo,59);assert.ok(refill.bullets>0);assert.ok(refill.taken);assert.equal(await p.locator('#ammo-count').textContent(),'59');
 await p.screenshot({path:'artifacts/ammo/refilled.png'});
 const dry=await p.evaluate(async()=>{
  const {game:g,world:w}=window.__frontline;const {AmmoSupply}=await import('/src/ammo.ts');g.reset();g.start(undefined,{rounds:true});w.rebuild();g.ammoSupply=new AmmoSupply(3);g.gates=[];g.roundHoldUntil=Infinity;g.events=[];g.targetAhead=()=>true;
  for(let i=0;i<600;i++){g.update(.05);g.events=[];g.bullets=[];}
  g.round=2;window.__ammoFrame();return {dry:g.ammoSupply.dry,ammo:g.ammo,crates:g.ammoPickups.length,models:w.ammoBoxes.count};
 });
 assert.deepEqual(dry,{dry:true,ammo:0,crates:0,models:0});
 const bounds=await p.locator('#ammo-stat').boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<390);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({stocked,empty,refill,dry,errors},null,2));
}finally{await b.close()}
