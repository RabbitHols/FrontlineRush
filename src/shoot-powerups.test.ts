import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave,HEARTS} from './game';
function isolated(){const g=new Game(freshSave(),42);g.start();g.enemies=[];g.formations.clear();g.gates=[];g.obstacles=[];g.powerups=[];g.shotTimer=999;Object.defineProperty(g,'spawnWave',{value:()=>{}});Object.defineProperty(g,'nextPowerup',{value:Infinity,writable:true});return g;}
test('crates count hits down, block bullets, break at zero and grant their reward exactly once',()=>{
 const g=isolated(),crate={id:100,lane:1 as const,distance:10,hp:3,maxHp:3,reward:'giant' as const,collected:false};g.powerups=[crate];
 const fire=(damage:number)=>{g.bullets=[{id:500,x:2.35,lane:1,distance:9.4,damage,dead:false}];g.update(.05);};
 fire(10);assert.equal(crate.hp,2,'one hit, whatever the damage');assert.equal(g.bullets.length,0);assert.equal(g.giantActive,false);
 fire(.1);fire(3);assert.equal(crate.hp,0);assert.equal(crate.collected,true);assert.equal(g.giantActive,true);assert.equal(g.events.filter(e=>e.type==='crate-break').length,1);
 const expiry=g.giantUntil;fire(10);assert.equal(g.giantUntil,expiry);assert.equal(g.events.filter(e=>e.type==='powerup').length,1);
 g.distance=9;g.update(.01);assert.equal(g.giantActive,true);assert.equal(g.giantSeconds,20);assert.ok(g.events.some(e=>e.type==='powerup'));
 const until=g.giantUntil;g.phase='paused';g.update(1);assert.equal(g.giantUntil,until);g.elapsed=until;assert.equal(g.giantActive,false);g.reset();assert.equal(g.giantActive,false);
});
test('locked crates cannot be collected and do not damage troops',()=>{
 const g=isolated();g.powerups=[{id:100,lane:1,distance:1,hp:50,maxHp:50,reward:'troops',collected:false}];g.update(.01);assert.equal(g.soldiers,12);assert.equal(g.powerups[0].collected,false);
});
test('a passing group starts the defeat sequence without instantly deleting allied troops',()=>{
 const g=new Game(freshSave(),42);g.start();g.gates=[];g.powerups=[];g.shotTimer=999;const group=g.formations.get(1)!;group.lane=-1;group.distance=-2;group.speed=0;g.enemies.forEach(e=>{e.lane=-1;e.shooter=false;});g.defense=1;g.update(.01);assert.equal(g.phase,'overrun');assert.equal(g.defense,0);assert.equal(g.soldiers,12);
});
test('eligible massive encounter includes infantry, a giant, and an earlier giant crate',()=>{
 const g=new Game(freshSave(),42);g.start();g.elapsed=180;g.wave=3;g.enemies=[];g.formations.clear();g.gates=[];g.powerups=[];
 for(let i=0;i<8;i++)g.update(.05);
 assert.equal(g.wave,4);assert.equal(g.enemies.filter(e=>!e.boss).length,180);assert.equal(g.enemies.filter(e=>e.boss).length,1);
 const crate=g.powerups.find(p=>p.reward==='giant')!;assert.ok(crate);assert.equal(crate.hp,50);assert.equal(crate.lane,g.enemies[0].lane);assert.ok(crate.distance<Math.min(...g.enemies.map(e=>e.distance))-20);
});
test('temporary giant contributes fast heavy shots and expires on the game clock',()=>{
 const g=isolated();g.giantUntil=20;g.update(.01);assert.ok(g.bullets.some(b=>b.scale===2&&b.weapon==='heavy'));g.bullets=[];g.elapsed=20;g.update(.01);assert.equal(g.bullets.length,0);
});

test('giant rewards never appear before three minutes or within three minutes of collection',()=>{
 const g=new Game(freshSave(),42);g.start();
 function massiveAt(seconds:number){g.elapsed=seconds;g.wave=3;g.enemies=[];g.formations.clear();g.powerups=g.powerups.filter(p=>p.reward==='giant'&&!p.collected);Reflect.get(g,'spawnWave').call(g);}
 massiveAt(0);assert.ok(!g.powerups.some(p=>p.reward==='giant'));
 massiveAt(179.99);assert.equal(g.powerups.length,0);
 massiveAt(180);assert.equal(g.powerups.length,1);
 const crate=g.powerups[0];g.elapsed=186;crate.hp=0;Reflect.get(g,'collectPowerup').call(g,crate);
 assert.equal(g.giantActive,true);
 massiveAt(360);assert.equal(g.powerups.length,0);
 massiveAt(365.99);assert.equal(g.powerups.length,0);
 massiveAt(366);assert.equal(g.powerups.length,1);
 massiveAt(550);assert.equal(g.powerups.length,1,'an uncollected giant crate cannot stack');
 g.reset();massiveAt(179.99);assert.equal(g.powerups.length,0);
});
test('ordinary crates give modest reinforcements or a short weapon bonus',()=>{
 const g=isolated();const crate={id:1,lane:1 as const,distance:0,hp:0,maxHp:50,reward:'troops' as const,collected:false};
 Reflect.get(g,'collectPowerup').call(g,crate);assert.equal(g.soldiers,17);
 Reflect.get(g,'collectPowerup').call(g,{...crate,collected:false,reward:'heavy'});assert.equal(g.weaponSeconds,8);
});
