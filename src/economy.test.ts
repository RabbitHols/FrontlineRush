import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runReward} from './economy';
import {upgradeCost} from './progression';
import {Game,freshSave} from './game';
import {WEAPONS,WEAPON_MODES,RUN_WEAPON_COST} from './weapons';
test('dense waves cannot exceed 30 coins per active minute',()=>{
 for(const seconds of [0,30,180,420,600]){assert.ok(runReward(seconds,100000)<=seconds*.5);assert.ok(runReward(seconds,0)<=runReward(seconds,100));}
 assert.ok(runReward(420,100000)<210);assert.ok(runReward(600,100000)<300);assert.ok(runReward(420,1500)>runReward(420,700));
 assert.equal(upgradeCost(0),90);assert.equal(upgradeCost(1),135);
});
test('all weapons charge their price and emit their distinct projectile patterns',()=>{
 for(const mode of WEAPON_MODES){
  const save={...freshSave(),completedRuns:6};save.coins=200;const g=new Game(save,42);assert.equal(g.start(mode),true);
  assert.equal(save.coins,200-RUN_WEAPON_COST[mode]);g.enemies=[];g.obstacles=[];g.gates=[];g.update(.01);
  assert.ok(g.bullets.length>0,mode);assert.ok(g.bullets.every(b=>b.range===WEAPONS[mode].range&&b.weapon===mode));
  assert.equal(g.shotTimer,WEAPONS[mode].interval);
  if(mode==='shotgun'){assert.equal(g.bullets.length%3,0);assert.deepEqual([...new Set(g.bullets.map(b=>b.vx))],[-3,0,3]);}
 }
});
test('tracers survive effective range and are cleaned up beyond the horizon',()=>{
 const s={...freshSave(),completedRuns:6};s.coins=100;const g=new Game(s,42);g.start('shotgun');g.enemies=[];g.obstacles=[];g.gates=[];g.update(.01);
 const ids=g.bullets.map(b=>b.id);g.shotTimer=100;g.formations.clear();g.powerups=[];Object.defineProperty(g,'spawnWave',{value:()=>{}});Object.defineProperty(g,'nextPowerup',{value:Infinity,writable:true});
 for(let i=0;i<40;i++)g.update(.02);
 assert.ok(g.bullets.some(b=>ids.includes(b.id)&&b.travelled!>b.range!));
 for(let i=0;i<220;i++)g.update(.02);
 assert.ok(g.bullets.every(b=>!ids.includes(b.id)));
});
