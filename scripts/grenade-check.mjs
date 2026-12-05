import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:480,height:900}});p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.evaluate(()=>{window.__frontline.game.save.coins=200;});await p.locator('#open-armory').click();await p.locator('#weapon-grenade').click();await p.locator('#armory-play').click();
 assert.equal(await p.evaluate(()=>window.__frontline.game.save.coins),110);
 await p.waitForFunction(()=>window.__frontline.world.squad.meshes.some(m=>m.isEnabled()&&m.name==='squad-blue-grenade'));
 await p.evaluate(()=>{const g=window.__frontline.game;const e=g.enemies[0];g.formations.clear();g.obstacles=[];g.gates=[];g.enemyBullets=[];g.shotTimer=999;const d=g.playerDistance+12;g.enemies=Array.from({length:6},(_,i)=>({...e,id:900+i,x:2+(i%3)*.4,distance:d+Math.floor(i/3)*.5,hp:1,maxHp:1,lane:1,boss:false,dead:false,shooter:false}));g.bullets=[{id:800,x:2.35,distance:g.playerDistance+1,damage:100,dead:false,lane:1,weapon:'grenade',origin:g.playerDistance+1,landing:d,flight:0,flightTime:.7}];});
 await p.waitForFunction(()=>window.__frontline.game.bullets.some(b=>b.weapon==='grenade'&&b.y>2));await p.screenshot({path:'artifacts/grenade-arc.png'});
 await p.waitForFunction(()=>window.__frontline.world.airborne.length===6);
 const motion=await p.evaluate(()=>window.__frontline.world.airborne.map(e=>({vx:e.vx,vz:e.vz,vy:e.vy,spin:e.spin})));
 for(const field of ['vx','vz','vy','spin'])assert.ok(new Set(motion.map(e=>e[field].toFixed(2))).size>=5,field);
 assert.ok(motion.some(e=>e.vx<0)&&motion.some(e=>e.vx>0));
 await p.waitForFunction(()=>window.__frontline.world.airborne.some(e=>Math.abs(e.x)>5.5));await p.screenshot({path:'artifacts/grenade-knockback.png'});
 await p.locator('#pause').click();const age=await p.evaluate(()=>window.__frontline.world.airborne[0]?.age);await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>window.__frontline.world.airborne[0]?.age),age);await p.locator('#resume').click();
 await p.waitForFunction(()=>window.__frontline.world.airborne.length===0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,price:90,arc:true,areaKills:6,offBridge:true,pause:true,cleanup:true,errors}));
}finally{await b.close();}
