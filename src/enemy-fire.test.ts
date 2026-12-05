import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave,HEARTS} from './game';
import {LANE_X} from './progression';
function isolated(){
 const g=new Game(freshSave(),42);g.start();g.enemies=[];g.enemyBullets=[];g.formations.clear();g.gates=[];g.powerups=[];g.shotTimer=999;
 Object.defineProperty(g,'spawnWave',{value:()=>{}});Reflect.set(g,'nextPowerup',Infinity);Reflect.set(g,'nextSkyRaidAt',Infinity);
 return g;
}
function shoot(g:Game){
 const template=new Game(freshSave(),42).enemies[0];
 const enemy={...template,x:-LANE_X,lane:-1 as const,distance:32,shooter:true,fireTimer:0};
 g.enemies=[enemy];g.update(.01);assert.equal(g.enemyBullets.length,1);g.enemies=[];
 return g.enemyBullets[0];
}
test('enemies shoot across lanes toward a fixed position, one visible casualty per hit',()=>{
 const g=isolated(),b=shoot(g);assert.ok(b.vx>0);assert.equal(g.soldiers,12);
 for(let i=0;i<100;i++)g.update(.025);
 assert.equal(g.soldiers,11);assert.equal(g.stats.enemyHits,1);
 assert.equal(g.events.filter(e=>e.type==='hurt').length,1);
 assert.equal(g.events.find(e=>e.type==='hurt')?.casualties?.length,1);
});
test('switching lanes after launch dodges the shot; pause freezes projectiles',()=>{
 const g=isolated(),b=shoot(g),vx=b.vx,distance=b.distance;
 g.phase='paused';g.update(.05);assert.equal(b.distance,distance);g.phase='playing';g.selectLane(-1);
 for(let i=0;i<100;i++)g.update(.025);
 assert.equal(b.vx,vx);assert.equal(g.soldiers,12);assert.equal(g.stats.enemyHits,0);assert.equal(g.enemyBullets.length,0);
});
test('ordinary and approaching groups include a small minority of shooters with bounded volleys',()=>{
 const g=new Game(freshSave(),997);g.start(undefined,{choreographed:true});g.update(.01);
 assert.ok(g.enemies.some(e=>e.shooter));assert.ok(g.enemies.filter(e=>e.shooter).length<g.enemies.length/4);
 const template=g.enemies[0];g.formations.clear();g.shotTimer=999;
 g.enemies=Array.from({length:20},(_,i)=>({...template,id:1000+i,distance:30,shooter:true,fireTimer:0}));
 g.update(.01);assert.equal(g.enemyBullets.length,5);
 const shots=g.stats.enemyShots;g.update(.05);assert.equal(g.stats.enemyShots,shots);
});
test('an enemy missed during a lane transition cannot silently disappear',()=>{
 const g=isolated(),template=new Game(freshSave(),42).enemies[0];
 g.enemies=[{...template,id:900,x:8,lane:g.lane,distance:.2,shooter:false}];
 g.update(.01);assert.equal(g.enemies.length,1);assert.equal(g.soldiers,12);
 for(let i=0;i<10&&g.defense===HEARTS;i++)g.update(.05);
 assert.equal(g.phase,'playing');assert.equal(g.defense,HEARTS-1);assert.ok(g.enemies.every(e=>e.escaped));assert.ok(g.events.some(e=>e.type==='heart'));
});
test('enemy firing accelerates by 25 percent of the base rate per active minute and resets each run',()=>{
 const g=isolated(),template=new Game(freshSave(),42).enemies[0];
 const enemy={...template,id:900,distance:32,shooter:true,fireTimer:1};g.enemies=[enemy];
 for(const [seconds,multiplier] of [[0,1],[59,1],[60,1.25],[120,1.5],[240,2],[600,3.5]]){
  g.elapsed=seconds;enemy.distance=g.playerDistance+32;enemy.fireTimer=1;g.update(.04);
  assert.ok(Math.abs(enemy.fireTimer-(1-.04*multiplier))<1e-8);
 }
 g.phase='paused';const timer=enemy.fireTimer,time=g.elapsed;g.update(.05);assert.equal(enemy.fireTimer,timer);assert.equal(g.elapsed,time);
 g.reset();g.start();assert.equal(g.elapsed,0);
});
