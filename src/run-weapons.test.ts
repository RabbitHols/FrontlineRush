import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,freshSave,parseSave} from './game';
import {RUN_WEAPON_COST} from './weapons';
test('run weapon is paid exactly once, expires on reset, and is not saved as ownership',()=>{
 const s={...freshSave(),completedRuns:6};s.coins=200;const g=new Game(s,42);
 assert.equal(g.start('piercing'),true);assert.equal(s.coins,200-RUN_WEAPON_COST.piercing);
 assert.equal(g.start('heavy'),false);assert.equal(s.coins,140);
 g.elapsed=600;assert.equal(g.activeWeapon,'piercing');
 const loaded=new Game(parseSave(JSON.stringify(s)),42);assert.equal(loaded.activeWeapon,undefined);
 g.reset();assert.equal(g.activeWeapon,undefined);assert.equal(g.start('piercing'),true);assert.equal(s.coins,80);
});
test('insufficient funds cannot begin a paid run; base is always free',()=>{
 const g=new Game(freshSave(),42);assert.equal(g.start('heavy'),false);assert.equal(g.phase,'ready');assert.equal(g.save.coins,0);
 assert.equal(g.start(),true);assert.equal(g.activeWeapon,undefined);
});
test('temporary portal weapon overrides then restores the purchased weapon',()=>{
 const s={...freshSave(),completedRuns:6};s.coins=80;const g=new Game(s,42);g.start('heavy');
 g.weapon='piercing';g.weaponUntil=20;g.elapsed=19;assert.equal(g.activeWeapon,'piercing');
 g.elapsed=20;assert.equal(g.activeWeapon,'heavy');assert.equal(g.weaponSeconds,0);
 g.reset();assert.equal(g.runWeapon,undefined);assert.equal(g.start(),true);assert.equal(g.activeWeapon,undefined);
});
