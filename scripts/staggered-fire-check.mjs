import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:480,height:900}});p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();
 await p.waitForFunction(()=>window.__frontline.world.squad.meshes.length>0);
 await p.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;g.reset();g.start();g.soldiers=50;g.troops.reset(50);g.runWeapon='grenade';g.powerups=[];g.gates=[];g.events=[];g.shotTimer=0;g.enemies=[];g.formations.clear();g.wave=3;g.spawnWave();g.enemies=g.enemies.filter(e=>!e.boss);g.events=[];
  const group=g.formations.get(4);group.distance=16;group.speed=0;g.x=g.targetX=group.lane*2.35;
  g.enemies.forEach(e=>{e.shooter=false;e.speed=0;});
  window.fireHistory={launches:[],impacts:[],audio:0};const original=g.update.bind(g);
  g.update=dt=>{original(dt);for(const e of g.events){if(e.type==='muzzle')window.fireHistory.launches.push(g.elapsed);if(e.type==='shot'){window.fireHistory.audio++;g.shotTimer=999;}if(e.type==='explosion')window.fireHistory.impacts.push({time:g.elapsed,kills:g.events.filter(e=>e.type==='kill').length});}
   if(window.fireHistory.impacts.length>=4)g.phase='paused';
  };
 });
 await p.waitForFunction(()=>window.fireHistory.launches.length>=3&&window.fireHistory.impacts.length===0);
 const flight=await p.evaluate(()=>window.__frontline.game.bullets.filter(b=>b.launched).map(b=>({y:b.y,z:b.distance,flight:b.flight})));
 assert.ok(new Set(flight.map(b=>b.flight.toFixed(2))).size>=3);await p.screenshot({path:'artifacts/staggered-grenade-flight.png'});
 await p.waitForFunction(()=>window.fireHistory.impacts.length>=4);
 const result=await p.evaluate(()=>({history:window.fireHistory,alive:window.__frontline.game.enemies.length,airborne:window.__frontline.world.airborne.map(e=>({id:e.id,vx:e.vx,age:e.age})),pending:window.__frontline.game.bullets.filter(b=>b.launched===false).length}));
 assert.equal(result.history.audio,1);assert.equal(result.history.launches.length,5);assert.ok(result.alive>0);assert.ok(result.history.impacts.every(i=>i.kills<=13));
 for(let i=1;i<result.history.impacts.length;i++)assert.ok(result.history.impacts[i].time-result.history.impacts[i-1].time>.1);
 assert.ok(new Set(result.airborne.map(e=>e.vx.toFixed(2))).size>3);assert.ok(new Set(result.airborne.map(e=>e.age.toFixed(2))).size>1);
 await p.screenshot({path:'artifacts/staggered-grenade-casualties.png'});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,flight,history:result.history,survivors:result.alive,airborne:result.airborne.length,errors}));
}finally{await b.close();}
