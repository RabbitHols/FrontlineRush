import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:390,height:844}});p.setDefaultTimeout(45000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();
 await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.enemies=[];g.enemyBullets=[];g.formations.clear();g.obstacles=[];g.events=[];g.soldiers=20;g.troops.reset(20);g.gates=[{id:80,distance:g.playerDistance+18,passed:false,lucky:false,left:{op:'+',value:10},right:{op:'−',value:4,weapon:'piercing'}}];w.rebuild();});
 await p.waitForFunction(()=>document.getElementById('gate-right').textContent.includes('PERFORANTI'));await p.locator('#gate-preview').waitFor({state:'visible'});assert.match(await p.locator('#gate-right').innerText(),/PERFORANTI/);assert.match(await p.locator('#gate-right').innerText(),/−4 TRUPPE/);assert.match(await p.locator('#gate-right').innerText(),/3 BERSAGLI · 20 s/);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.screenshot({path:'artifacts/gate-tradeoffs-mobile.png'});
 await p.locator('#gate-right').click();await p.evaluate(()=>{const g=window.__frontline.game;g.x=g.targetX=2.35;g.gates[0].distance=g.playerDistance+.01;});
 await p.waitForFunction(()=>window.__frontline.game.activeWeapon==='piercing');assert.equal(await p.evaluate(()=>window.__frontline.game.soldiers),16);assert.match(await p.locator('#toast').innerText(),/PERFORANTI/);await p.locator('#weapon-status').waitFor({state:'visible'});
 await p.locator('#pause').click();const seconds=await p.evaluate(()=>window.__frontline.game.weaponSeconds);await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>window.__frontline.game.weaponSeconds),seconds);await p.locator('#resume').click();
 await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.enemies=[];g.enemyBullets=[];g.formations.clear();g.soldiers=4;g.troops.reset(4);g.gates=[{id:81,distance:g.playerDistance+18,passed:false,lucky:false,left:{op:'+',value:10},right:{op:'−',value:4,weapon:'heavy'}}];w.rebuild();});
 await p.waitForFunction(()=>document.getElementById('gate-right').textContent.includes('SERVONO 5 SOLDATI'));
 await p.evaluate(()=>{const g=window.__frontline.game;g.x=g.targetX=2.35;g.gates[0].distance=g.playerDistance+.01;});await p.waitForFunction(()=>document.getElementById('toast').textContent==='SOLDATI INSUFFICIENTI');assert.equal(await p.evaluate(()=>window.__frontline.game.soldiers),4);assert.equal(await p.evaluate(()=>window.__frontline.game.activeWeapon),'piercing');assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,offers:true,purchase:16,pause:true,rejected:true,errors}));
}finally{await b.close();}
