import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:480,height:900}});p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();await p.waitForTimeout(700);
 assert.equal(await p.evaluate(()=>window.__frontline.game.obstacles.length),0);await p.screenshot({path:'artifacts/new-horizon-powerups.png'});
 const encounter=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.reset();g.start();g.elapsed=180;g.wave=3;g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];g.shotTimer=999;for(let i=0;i<8;i++)g.update(.05);g.x=g.targetX=g.powerups.find(p=>p.reward==='giant').lane*2.35;g.phase='paused';g.events=[];w.update(0,g.elapsed);w.scene.render();return {small:g.enemies.filter(e=>!e.boss).length,big:g.enemies.filter(e=>e.boss).length,crate:g.powerups.find(p=>p.reward==='giant').hp};});
 assert.deepEqual(encounter,{small:180,big:1,crate:50});await p.screenshot({path:'artifacts/mixed-horde-giant-crate.png'});
 const hit=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;const c=g.powerups.find(p=>p.reward==='giant');g.phase='playing';g.bullets=[{id:800,x:c.lane*2.35,lane:c.lane,distance:c.distance-.6,damage:2,dead:false}];g.update(.05);g.phase='paused';w.update(0,g.elapsed);w.scene.render();return {hp:c.hp,label:w.powerupMeshes.get(c.id).metadata.key};});
 assert.equal(hit.hp,42);assert.equal(hit.label,'42:giant');await p.screenshot({path:'artifacts/powerup-counter-42.png'});
 const helper=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;const c=g.powerups.find(p=>p.reward==='giant');g.phase='playing';g.bullets=[{id:801,x:c.lane*2.35,lane:c.lane,distance:c.distance-.6,damage:20,dead:false}];g.update(.05);g.distance=c.distance-1;g.update(.01);g.update(.01);g.phase='paused';w.update(0,g.elapsed);w.scene.render();return {active:g.giantActive,seconds:g.giantSeconds,visible:w.alliedGiant.isEnabled(),shots:g.bullets.some(b=>b.scale===2),count:w.squad.count+1};});
 assert.equal(helper.active,true);assert.equal(helper.seconds,20);assert.equal(helper.visible,true);assert.equal(helper.shots,true);await p.screenshot({path:'artifacts/allied-minigun-giant.png'});
 const failed=await p.evaluate(()=>{const {game:g}=window.__frontline;g.reset();g.start();g.gates=[];g.powerups=[];g.shotTimer=999;const group=g.formations.get(1);group.lane=-1;group.distance=-2;group.speed=0;g.enemies.forEach(e=>{e.lane=-1;e.shooter=false;});g.update(.01);return g.phase==='lost'&&g.endReason.includes('superato');});assert.equal(failed,true);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,encounter,hit,helper,breachDefeat:failed,errors}));
}finally{await b.close();}
