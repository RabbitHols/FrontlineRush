import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await browser.newPage({locale:'it-IT',viewport:{width:1280,height:900}});p.setDefaultTimeout(45000);
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.locator('#play').filter({hasText:'INIZIA'}).waitFor();await p.locator('#play').click();
 await p.waitForFunction(()=>window.__frontline.combatAudio.shotsPlayed>0);
 const recruitStart=await p.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;g.reset();g.obstacles=[];g.start();g.enemies=[];g.formations.clear();g.x=g.targetX=2.35;g.offset=g.targetOffset=0;g.shotTimer=0;
  g.gates=[{id:1,distance:.01,passed:false,lucky:false,left:{op:'×',value:2},right:{op:'×',value:2}}];g.update(.01);g.phase='paused';g.gates=[];g.enemies=[];g.formations.clear();
  document.getElementById('army').textContent=String(g.soldiers);document.getElementById('play-hint').hidden=true;w.update(.05,g.elapsed);
  return {army:g.soldiers,joining:g.troops.units.filter(u=>u.joining).length,furthest:Math.min(...g.troops.units.map(u=>u.z)),volley:g.bullets.length};
 });assert.equal(recruitStart.army,24);assert.equal(recruitStart.joining,12);assert.equal(recruitStart.volley,4);assert.ok(recruitStart.furthest< -19);
 const arriving=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.phase='playing';for(let i=0;i<60;i++){g.update(1/60);g.events=[];}g.phase='paused';w.update(.1,g.elapsed);return g.troops.units.filter(u=>u.joining).map(u=>({id:u.id,z:u.z,scale:u.scale}));});
 assert.ok(arriving.length>0&&arriving.every(u=>u.scale>.3));assert.ok(arriving.some(u=>u.z> -9));
 await p.screenshot({path:'artifacts/reinforcements-arriving.png'});
 const joined=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.phase='playing';for(let i=0;i<150;i++){g.update(1/60);g.events=[];}g.phase='paused';w.update(.1,g.elapsed);return g.troops.units.filter(u=>u.joining).length;});assert.equal(joined,0);
 // Stylized tracers carry the squad firepower and have individual glow instances.
 const volley=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline;g.soldiers=50;g.troops.reset(50);g.bullets=[];g.events=[];g.shotTimer=0;g.phase='playing';g.update(.01);g.phase='paused';w.update(.1,g.elapsed);document.getElementById('army').textContent='50';return {army:g.soldiers,bullets:g.bullets.length,owners:new Set(g.bullets.map(b=>b.troopId)).size,rendered:w.playerBullets.count};});
 assert.deepEqual(volley,{army:50,bullets:5,owners:5,rendered:5});await p.screenshot({path:'artifacts/volley-50.png'});
 const formation=await p.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;g.reset();g.obstacles=[];g.soldiers=40;g.troops.reset(40);g.start();g.enemies=[];g.formations.clear();g.shotTimer=999;
  g.gates=[{id:1,distance:.01,passed:false,lucky:false,left:{op:'+',value:1},right:{op:'+',value:1}}];g.update(.01);g.gates=[];g.bullets=[];g.events=[];
  const group=g.formations.get(g.wave);group.distance=g.playerDistance+14;g.update(.01);g.phase='paused';w.rebuild();w.update(.2,g.elapsed);
  document.getElementById('army').textContent=String(g.soldiers);document.getElementById('wave-status').textContent='FORMAZIONE NEMICA';
  return {enemies:g.enemies.length,rendered:w.enemyCrowd.count,shooters:g.enemies.filter(e=>e.shooter).length,rings:w.shooterRings.count,aligned:g.enemies.every(e=>Math.abs(e.x-group.x-e.slotX)<1e-8&&Math.abs(e.distance-group.distance-e.slotZ)<1e-8)};
 });assert.equal(formation.enemies,formation.rendered);assert.equal(formation.shooters,formation.rings);assert.ok(formation.aligned);await p.screenshot({path:'artifacts/enemy-formation.png'});
 const giant=await p.evaluate(()=>{
  const {game:g,world:w}=window.__frontline;g.reset();g.obstacles=[];g.start();g.shotTimer=999;
  for(let i=0;i<12&&!g.enemies.some(e=>e.boss);i++){
   g.enemies=[];g.enemyBullets=[];g.formations.clear();g.soldiers=24;g.troops.reset(24);
   g.gates=[{id:i+1,distance:g.playerDistance+.01,passed:false,lucky:false,left:{op:'+',value:1},right:{op:'+',value:1}}];g.update(.02);g.events=[];
  }
  g.gates=[];g.bullets=[];const enemy=g.enemies.find(e=>e.boss);if(!enemy)throw new Error('No giant scheduled');
  g.formations.get(enemy.wave).distance=g.playerDistance+14;g.update(.01);g.phase='paused';w.rebuild();w.update(.2,g.elapsed);
  document.getElementById('army').textContent=String(g.soldiers);document.getElementById('wave-status').textContent='GIGANTE IN ARRIVO';
  return {id:enemy.id,count:g.enemies.length,scale:enemy.scale,speed:enemy.speed,hp:enemy.hp,ratio:w.healthBars.get(enemy.id).ratio};
 });assert.equal(giant.count,1);assert.ok(giant.scale>2&&giant.speed<3);assert.equal(giant.ratio,1);
 await p.setViewportSize({width:540,height:900});await p.evaluate(()=>{const w=window.__frontline.world;w.resize();w.update(.1,10);});
 await p.screenshot({path:'artifacts/giant-full-health.png'});
 const barScreen=await p.evaluate(()=>{const w=window.__frontline.world,bar=[...w.healthBars.values()][0],V=w.camera.position.constructor;bar.root.computeWorldMatrix(true);const screen=V.Project(V.Zero(),bar.root.getWorldMatrix(),w.scene.getTransformMatrix(),w.camera.viewport.toGlobal(w.engine.getRenderWidth(),w.engine.getRenderHeight()));return {x:screen.x,y:screen.y,waveHidden:getComputedStyle(document.getElementById('wave-status')).visibility};});
 assert.equal(barScreen.waveHidden,'hidden');
 const damage=await p.evaluate(()=>{const {game:g,world:w}=window.__frontline,e=g.enemies[0];g.bullets=[{id:900000,x:e.x,distance:e.distance-1,damage:e.maxHp*.25,dead:false}];g.phase='playing';g.update(.02);g.phase='paused';w.update(.02,g.elapsed);return {ratio:w.healthBars.get(e.id).ratio,scale:w.healthBars.get(e.id).fill.scaling.x};});
 assert.ok(Math.abs(damage.ratio-.75)<1e-6&&Math.abs(damage.scale-.75)<1e-6);await p.screenshot({path:'artifacts/giant-damaged.png'});
 await p.evaluate(()=>{const {game:g,world:w}=window.__frontline,e=g.enemies[0];g.bullets=[{id:900001,x:e.x,distance:e.distance-1,damage:e.maxHp*2,dead:false}];g.phase='playing';g.update(.02);g.phase='paused';w.update(.02,g.elapsed);});
 assert.equal(await p.evaluate(()=>window.__frontline.world.healthBars.size),0);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,recruitStart,arriving:arriving.length,joined,volley,formation,giant,barScreen,damage,errors},null,2));
}finally{await browser.close();}
