import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:1280,height:900}});p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{if(!localStorage.getItem('frontline-rush-v1'))localStorage.setItem('frontline-rush-v1',JSON.stringify({version:2,coins:789,army:4,power:4,best:99,level:10,completed:[1,2],sound:true}));});
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();
 assert.equal(await p.locator('#level-list').count(),0);assert.equal(await p.locator('#level-label').innerText(),'ENDLESS');
 assert.equal(await p.evaluate(()=>window.__frontline.game.save.coins),789);assert.equal(await p.evaluate(()=>window.__frontline.game.save.version),3);
 await p.screenshot({path:'artifacts/endless-home.png'});await p.locator('#play').click();
 await p.waitForFunction(()=>window.__frontline.combatAudio.shotsPlayed>0);
 const start=await p.evaluate(()=>{const g=window.__frontline.game;return g.enemies.map(e=>({id:e.id,distance:e.distance}));});
 await p.waitForFunction(before=>{const g=window.__frontline.game;return before.every(e=>!g.enemies.some(n=>n.id===e.id&&n.distance>=e.distance));},start);
 // Advance the actual simulation, keeping steering and gate choices active.
 const sample=await p.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;
  for(let i=0;i<60*20&&g.phase==='playing';i++){
   const obstacle=g.obstacles.find(o=>!o.passed),gate=g.gates.find(a=>!a.passed);
   if(obstacle&&obstacle.distance-g.playerDistance<7)g.selectLane(obstacle.left.kind==='wall'?1:obstacle.right.kind==='wall'?-1:obstacle.left.kind==='open'?-1:1);
   else if(gate&&gate.distance-g.playerDistance<5)g.selectLane(gate.left.op==='×'?-1:1);else if(g.enemies[0])g.selectLane(g.enemies[0].lane);
   g.update(1/60);g.events=[];
  }
  w.update(0,g.elapsed);return {phase:g.phase,elapsed:g.elapsed,wave:g.wave,losses:g.stats.losses,shots:g.stats.enemyShots,enemies:g.enemies.length};
 });
 assert.equal(sample.phase,'playing');assert.ok(sample.wave>=3);assert.ok(sample.losses>0);assert.ok(sample.shots>0);
 await p.screenshot({path:'artifacts/endless-battle.png'});
 await p.locator('#pause').click();const distance=await p.evaluate(()=>window.__frontline.game.distance);await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>window.__frontline.game.distance),distance);
 assert.equal(await p.evaluate(()=>window.__frontline.combatAudio.voices.size),0);
 await p.locator('#resume').click();await p.waitForFunction(before=>window.__frontline.game.distance>before,distance);
 await p.evaluate(()=>{const g=window.__frontline.game;g.enemies=[];g.enemyBullets=[];g.gates=[];g.obstacles=[];g.formations.clear();});
 await p.keyboard.down('w');await p.waitForFunction(()=>window.__frontline.game.offset>3.79);await p.keyboard.up('w');
 const forward=await p.evaluate(()=>window.__frontline.game.playerDistance);
 await p.keyboard.down('ArrowDown');await p.waitForFunction(()=>window.__frontline.game.offset< -2.19);await p.keyboard.up('ArrowDown');
 assert.ok(await p.evaluate(before=>window.__frontline.game.playerDistance>before,forward));
 await p.setViewportSize({width:390,height:844});
 const cdp=await p.context().newCDPSession(p);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:190,y:700}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:130,y:380}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await p.waitForFunction(()=>window.__frontline.game.offset>3.79);
await p.screenshot({path:'artifacts/endless-mobile.png'});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.evaluate(()=>window.__frontline.game.finish());await p.locator('#result').waitFor({state:'visible'});
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('frontline-rush-v1')).bestTime>20);
 const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('frontline-rush-v1')));assert.ok(saved.coins>789);assert.equal(saved.runs,1);assert.ok(saved.performance.killRate>0);
 await p.locator('#continue').click();assert.equal(await p.evaluate(()=>window.__frontline.game.elapsed),0);
 await p.reload({waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();assert.equal(await p.evaluate(()=>window.__frontline.game.save.bestTime),saved.bestTime);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,sample,saved:{coins:saved.coins,bestTime:saved.bestTime,bestWave:saved.bestWave,skill:saved.performance.skill},errors},null,2));
}finally{await b.close();}
