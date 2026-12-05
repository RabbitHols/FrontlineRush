import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({viewport:{width:480,height:900}});p.setDefaultTimeout(90000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:5181',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);await p.locator('#play').click();
 await p.evaluate(()=>window.__frontline.world.engine.stopRenderLoop());
 await mkdir('artifacts/larger-horde',{recursive:true});
 const results=[];
 for(const round of [1,13]){
  const result=await p.evaluate(async round=>{
   const {world:w,game:g}=window.__frontline;
   const {roundSpec}=await import('/src/rounds.ts');const {VISIBLE_SQUAD,SOLDIER_SCALE}=await import('/src/progression.ts');
   g.reset();g.start(undefined,{rounds:true});w.rebuild();await w.ready;
   g.round=round;g.gates=[];g.roundNextAt=g.elapsed;g.roundHoldUntil=0;g.roundSupply=true;g.roundSpawned=roundSpec(round).groups-1;g.update(.01);g.events=[];
   const cage=g.barricades[0];g.distance=cage.distance-22;g.soldiers=80;g.troops.reset(VISIBLE_SQUAD);g.x=g.targetX=cage.lane*2.35;g.shotTimer=999;
   document.getElementById('army').textContent=String(g.soldiers);
   for(let i=0;i<120;i++)w.update(1/60,g.elapsed);w.scene.render();
   const infantry=g.enemies.filter(e=>!e.boss),visible=infantry.filter(e=>e.distance-g.distance<100&&e.distance-g.distance>-4);
   const start=performance.now();for(let i=0;i<30;i++)g.reformEnemies(1/60);const stepMs=(performance.now()-start)/30;
   return {round,spawned:infantry.length,visible:visible.length,animated:w.enemyCrowd.count,far:w.farCrowd.count,scale:SOLDIER_SCALE,sameScale:infantry.every(e=>e.scale===g.troops.units[0].scale),depth:Math.max(...infantry.map(e=>e.slotZ)),stepMs};
  },round);
  await p.evaluate(async()=>{const {world:w}=window.__frontline;await w.scene.whenReadyAsync();w.scene.render();});
  assert.equal(result.spawned,round===1?360:1200);assert.ok(result.sameScale);assert.equal(result.animated+result.far,result.visible);assert.equal(result.animated,120);assert.ok(result.far>200);
  await p.screenshot({path:`artifacts/larger-horde/round-${round}.png`});results.push(result);
 }
 const effects=await p.evaluate(()=>{
  const {world:w,game:g}=window.__frontline;const units=g.enemies.filter(e=>!e.boss).map(e=>({id:e.id,x:e.x,z:e.distance-g.distance+3,scale:e.scale}));
  w.enemyCrowd.fall(units);for(const u of units)w.launchEnemy(u.id,u.x,u.z,u.scale,u.x,u.z);
  w.update(1/60,g.elapsed);w.scene.render();
  return {rendered:w.enemyCrowd.meshes.find(m=>m.isEnabled()).thinInstanceCount,kills:units.length,recorded:w.enemyCrowd.removed,deaths:w.enemyCrowd.casualties.length,airborne:w.airborne.length};
 });
 assert.equal(effects.kills,1200);assert.equal(effects.recorded,1200);assert.equal(effects.deaths,64);assert.equal(effects.airborne,48);assert.equal(effects.rendered,120+64+48);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({results,effects,errors},null,2));
}finally{await b.close()}
