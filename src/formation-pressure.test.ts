import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TroopFormation} from './troops';
import {fluidStep,rankSlots,INFANTRY_SEPARATION,DENSE_SPACING,CROWD_HALF_WIDTH} from './crowd-fluid';
import {SOLDIER_SCALE} from './progression';
import {Game,freshSave} from './game';

const separation=(units:{x:number;z:number}[])=>{
  let min=Infinity;
  for(let i=0;i<units.length;i++)for(let j=0;j<i;j++)min=Math.min(min,Math.hypot(units[i].x-units[j].x,units[i].z-units[j].z));
  return min;
};
test('contact broadens the allied front without stacking, crossing the combat line or shrinking',()=>{
  const troops=new TroopFormation();troops.reset(60);
  const initialFront=troops.units.filter(u=>u.z>-.3).length;
  for(let i=0;i<120;i++){
    troops.update(.05,0,2.1,{pressure:1});
    assert.ok(separation(troops.units)>.62);
    assert.ok(troops.units.every(u=>u.z<=.001&&u.scale===SOLDIER_SCALE&&Math.abs(u.x+2.1)<=4.17+.001));
  }
  assert.ok(troops.units.filter(u=>u.z>-.3).length>initialFront,'several soldiers share the contact front');
  for(let i=0;i<120;i++)troops.update(.05,0,2.1);
  assert.ok(troops.pressure<.001,'the crowd relaxes when the threat passes');
});
test('crowd contacts respect a wall reaching the bridge edge, including a slow frame',()=>{
  const wall={left:.325,right:4.375,back:-3,front:-2.3};
  const units=Array.from({length:20},(_,id)=>({id,x:.8+id%5*.78,z:-3.5-Math.floor(id/5)*.8,tx:1+(id%5)*.7,tz:-1}));
  for(let i=0;i<160;i++){
    fluidStep(units,.05,{radius:INFANTRY_SEPARATION,follow:5,stiffness:1,halfWidth:4.17,maxZ:0,blockers:[wall],iterations:32});
    for(const u of units){
      assert.ok(Math.abs(u.x)<=4.171&&u.z<=0);
      assert.ok(u.x<=wall.left-.33+.001||u.x>=wall.right+.33-.001||u.z<=wall.back-.33+.001||u.z>=wall.front+.33-.001);
    }
  }
  assert.ok(separation(units)>.62);
});
test('waiting hordes have a dense full-width front and full-size separation up to 1200 units',()=>{
  for(const n of [12,80,96,360,1200])for(const taper of [false,true]){
    const units=rankSlots(n,taper?.70:DENSE_SPACING,CROWD_HALF_WIDTH,taper);
    assert.equal(units.length,n);assert.ok(separation(units)>=INFANTRY_SEPARATION);
    assert.ok(units.every(u=>Math.abs(u.x)<=CROWD_HALF_WIDTH&&u.z>=0));
    const front=units.filter(u=>u.row===0);
    assert.ok(front.length>=3);
    if(!taper)assert.ok(Math.max(...front.map(u=>u.x))-Math.min(...front.map(u=>u.x))>2.9);
  }
});
test('a close horde queues at the defended line rather than marching through the entire squad',()=>{
  const g=new Game(freshSave(),42);g.start(undefined,{rounds:true});
  g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];g.soldiers=60;g.troops.reset(60);g.ammo=0;
  Reflect.get(g,'spawnWave').call(g,false,{count:120,gap:1,lane:g.lane,hp:20,speed:3});
  for(let i=0;i<30;i++){
    g.update(1/60);
    assert.ok(g.enemies.every(e=>e.distance>=g.playerDistance+.49),'the rear cannot pass through the combat front');
  }
  assert.ok(g.stats.contacts>0,'contact still removes soldiers');
  assert.ok(g.soldiers>30,'rear ranks need time to reach the front');
});
