import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.GAME_URL||'http://127.0.0.1:5181';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await b.newPage({locale:'it-IT',viewport:{width:440,height:900}});p.setDefaultTimeout(90000);
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.route('https://www.youtube.com/game_api/v1',r=>r.fulfill({contentType:'application/javascript',body:'window.ytgame=undefined;'}));
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__frontline&&!document.querySelector('#play').disabled);
 await p.locator('#play').click();
 const counts=await p.evaluate(async()=>{
  const {world:w,game:g}=window.__frontline;w.engine.stopRenderLoop();g.reset();g.start();g.gates=[];g.obstacles=[];g.powerups=[];g.formations.clear();g.elapsed=10;g.phase='playing';g.shotTimer=.2;
  g.enemies=Array.from({length:30},(_,i)=>({id:900+i,x:2.35+(i%5-2)*.65,distance:20+Math.floor(i/5)*.8,hp:3,maxHp:3,speed:3.2,charging:true,boss:false,dead:false,shooter:false,fireTimer:0,wave:1,slotX:0,slotZ:0,scale:.8,radius:.4,contactDamage:1,lane:1}));
  g.bullets=Array.from({length:12},(_,i)=>({id:i,x:2.35+(i%4-1.5)*.65,y:.85,distance:4+Math.floor(i/4)*4+(i%3)*.65,damage:1,dead:false,launched:true,travelled:4+Math.floor(i/4)*4,vx:0}));
  g.bullets.push({id:100,x:0,distance:8,damage:1,dead:false,launched:false});
  g.enemyBullets=[{id:200,x:-1.6,distance:10,damage:1,dead:false,vx:1,vz:-14}];
  w.rebuild();w.update(.2,10);w.flash(2.15,.85,4);w.impact(2.35,22.4);w.update(0,10);
  for(const batch of [w.combat.trails,w.combat.hostileTrails,w.combat.flashes,w.combat.impacts,w.combat.smoke])await batch.material.forceCompilationAsync(batch.mesh,{useInstances:true});
  w.scene.render();
  return {rounds:w.playerBullets.count,trails:w.tracerGlow.count,hostile:w.enemyBulletMeshes.size,flashes:w.combat.flashes.count,impacts:w.combat.impacts.count,smoke:w.combat.smoke.count};
 });
 assert.deepEqual(counts,{rounds:12,trails:12,hostile:1,flashes:1,impacts:1,smoke:2});
 await mkdir('artifacts/projectiles',{recursive:true});await p.screenshot({path:'artifacts/projectiles/combat-mobile.png'});
 // Capture actual game-generated fire, not a hand-arranged projectile fixture.
 const volley=await p.evaluate(()=>{
  const {world:w,game:g}=window.__frontline;g.soldiers=36;g.troops.reset(36);g.bullets=[];g.enemyBullets=[];g.events=[];g.shotTimer=0;
  g.enemies.forEach((e,i)=>{e.distance=30+Math.floor(i/5)*.8;e.hp=e.maxHp=10000;e.speed=0;});
  document.getElementById('army').textContent='36';w.rebuild();
  const history=[];
  for(let i=0;i<42;i++){
   g.events=[];g.update(1/60);
   for(const event of g.events){
    if(event.type==='muzzle'){history.push({t:g.elapsed,x:event.x,z:event.distance});for(const m of event.muzzles??[])w.flash(m.x,m.y,m.distance-g.distance+3);}
    if(event.type==='hit')w.impact(event.x,event.distance-g.distance+3);
   }
   w.update(1/60,g.elapsed);
  }
  w.scene.render();return {history,shooters:new Set(g.bullets.map(b=>b.troopId)).size,visible:w.playerBullets.count};
 });
 assert.ok(volley.history.length>=8);assert.ok(volley.shooters>=5);assert.ok(volley.visible>0);
 await p.screenshot({path:'artifacts/projectiles/irregular-mobile.png'});
 const checks=await p.evaluate(()=>{
  const {world:w,game:g}=window.__frontline,c=w.combat;
  const frozen=JSON.stringify(c.flashesLive);c.update(g,0);const paused=frozen===JSON.stringify(c.flashesLive);
  g.bullets=[{id:1,x:1,distance:8,y:2.5,damage:1,dead:false,weapon:'grenade'},{id:2,x:2,distance:10,damage:1,dead:false,empowered:true,travelled:5},{id:3,x:3,distance:12,damage:1,dead:false,weapon:'shotgun',travelled:5,vx:3}];
  c.update(g,0);w.scene.render();const matrix=c.trails.mesh.thinInstanceGetWorldMatrices()[0].m;const aligned=Math.abs(matrix[8]/matrix[10]-3/42)<1e-5;
  const special={grenades:c.grenades.count,normal:c.rounds.count,heavy:c.heavyRounds.count,trails:c.trails.count,heavyTrails:c.heavyTrails.count};
  for(let i=0;i<1000;i++){c.flash(0,1,5);c.impact(0,10);}c.update(g,0);
  const caps={flashes:c.flashes.count,impacts:c.impacts.count,smoke:c.smoke.count};
  c.update(g,1);const expired=c.flashes.count+c.impacts.count+c.smoke.count;
  c.clear();const cleared=c.rounds.count+c.heavyRounds.count+c.grenades.count+c.trails.count+c.heavyTrails.count+c.hostileTrails.count+c.enemyBulletMeshes.size;
  return {paused,aligned,special,caps,expired,cleared};
 });
 assert.ok(checks.paused);assert.ok(checks.aligned);assert.deepEqual(checks.special,{grenades:1,normal:1,heavy:1,trails:1,heavyTrails:1});
 assert.deepEqual(checks.caps,{flashes:40,impacts:64,smoke:48});assert.equal(checks.expired,0);assert.equal(checks.cleared,0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,counts,volley,checks,errors},null,2));
}finally{await b.close()}
