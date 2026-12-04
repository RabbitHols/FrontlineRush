import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

// A deterministic host stub verifies our integration without publishing to YouTube.
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const errors = [];
try {
  const page = await browser.newPage({ locale:'it-IT', viewport: { width: 900, height: 800 } });
  page.setDefaultTimeout(90000);
  page.on('pageerror', error => {errors.push(error.message); console.error(error.message);});
  page.on('console', message => {if(message.type()==='error')console.error(message.text());});
  await page.route('https://www.youtube.com/game_api/v1', route => route.fulfill({
    contentType: 'application/javascript',
    body: `
      const host = window.testHost = { events: [], writes: [], failLoad: true, loaded: false, muted: true };
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('Local storage accessed in Playables'); } });
      window.ytgame = {
        IN_PLAYABLES_ENV: true,
        game: {
          firstFrameReady() { host.events.push('firstFrame'); },
          gameReady() { host.events.push('ready'); },
          async loadData() {
            host.events.push('load');
            if(host.failLoad) throw new Error('Temporary load failure');
            host.loaded = true;
            return '';
          },
          async saveData(data) {
            if(!host.loaded) throw new Error('Save before successful load');
            host.writes.push(JSON.parse(data));
          }
        },
        system: {
          isAudioEnabled() { return !host.muted; },
          onAudioEnabledChange(cb) { host.audio = enabled => {host.muted = !enabled; cb(enabled);}; },
          onPause(cb) { host.pause = cb; },
          onResume(cb) { host.resume = cb; }
        }
      };
    `,
  }));
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:5174', {waitUntil:'networkidle'});
  await page.locator('#play').filter({hasText:'RIPROVA'}).waitFor().catch(async error => {console.error(await page.locator('#save-status').innerText());console.error(await page.evaluate(()=>window.testHost));throw error;});
  assert.deepEqual(await page.evaluate(() => window.testHost.events), ['firstFrame', 'load']);
  assert.equal(await page.evaluate(() => window.testHost.writes.length), 0);
  await page.evaluate(() => { window.testHost.failLoad = false; });
  await page.locator('#play').click();
  await page.evaluate(()=>{const g=window.__frontline.game;g.enemies=[];g.enemyBullets=[];g.gates=[];g.obstacles=[];g.formations.clear();});
  await page.locator('#play').filter({hasText:'GIOCA'}).waitFor();
  assert.deepEqual(await page.evaluate(() => window.testHost.events), ['firstFrame', 'load', 'load', 'ready']);
  assert.equal(await page.locator('#sound').isVisible(), false);
  await page.locator('#settings').click();await page.locator('#language-toggle').click();await page.locator('[data-locale="ja"]').click();
  await page.waitForFunction(()=>window.testHost.writes.at(-1)?.locale==='ja');
  assert.equal(await page.locator('html').getAttribute('lang'),'ja');
  await page.locator('#language-toggle').click();await page.locator('[data-locale="it"]').click();
  await page.waitForFunction(()=>window.testHost.writes.at(-1)?.locale==='it');await page.locator('#settings-close').click();

  // Host pause also applies on the main menu, before a mission starts.
  await page.evaluate(() => window.testHost.pause());
  const frame = await page.evaluate(() => window.__frontline.world.scene.getFrameId());
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__frontline.world.scene.getFrameId()), frame);
  assert.equal(await page.evaluate(() => document.body.inert), true);
  await page.evaluate(() => window.testHost.resume());
  await page.locator('#play').click();
  await page.evaluate(()=>{const g=window.__frontline.game;g.enemies=[];g.enemyBullets=[];g.gates=[];g.obstacles=[];g.formations.clear();});
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__frontline.audioState), 'suspended');
  await page.evaluate(() => window.testHost.audio(true));
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => window.__frontline.audioState), 'running');
  await page.waitForFunction(() => window.__frontline.combatAudio.buffers.length === 1);
  assert.equal(await page.evaluate(() => {const a=window.__frontline.combatAudio;a.stop();a.reward(true);return a.voices.size;}),1);

  // YouTube controls suspension even when keys, browser focus or audio events occur.
  await page.evaluate(() => window.testHost.pause());
  const paused = await page.evaluate(() => ({distance:window.__frontline.game.distance, frame:window.__frontline.world.scene.getFrameId()}));
  await page.keyboard.press('Escape');
  await page.evaluate(() => {window.testHost.audio(true); window.dispatchEvent(new Event('focus'));});
  await page.waitForTimeout(200);
  assert.deepEqual(await page.evaluate(() => ({distance:window.__frontline.game.distance, frame:window.__frontline.world.scene.getFrameId()})), paused);
  assert.equal(await page.evaluate(() => window.__frontline.audioState), 'suspended');
  assert.ok(await page.evaluate(() => window.testHost.writes.length >= 2));
  assert.equal(await page.evaluate(() => window.__frontline.combatAudio.voices.size), 0);
  await page.evaluate(() => window.testHost.resume());
  await page.waitForFunction(before => window.__frontline.game.distance > before, paused.distance, {timeout:15000});
  assert.equal(await page.evaluate(() => document.body.inert), false);

  // A host interruption must preserve a pause the player already chose.
  await page.locator('#pause').click();
  await page.evaluate(() => {window.testHost.pause();window.testHost.resume();});
  assert.equal(await page.evaluate(() => window.__frontline.game.phase), 'paused');
  assert.equal(await page.locator('#pause-screen').isVisible(), true);
  await page.locator('#resume').click();
  const beforeBlur = await page.evaluate(() => window.__frontline.game.distance);
  await page.evaluate(() => {window.dispatchEvent(new Event('blur'));document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForFunction(before => window.__frontline.game.distance > before, beforeBlur, {timeout:15000});
  await page.evaluate(() => window.testHost.audio(false));
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => window.__frontline.audioState), 'suspended');
  assert.deepEqual(errors, []);
  console.log('Playables host simulation passed: loading recovery, cloud-only saves, menu/game pause, rendering, input, audio, resume and manual pause.');
} finally {
  await browser.close();
}
