import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const p=await b.newPage({locale:'es-MX',viewport:{width:390,height:844}});p.setDefaultTimeout(45000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5173',{waitUntil:'networkidle'});await p.waitForFunction(()=>!document.getElementById('language-toggle').disabled);
 assert.equal(await p.locator('html').getAttribute('lang'),'es');
 for(const lang of ['it','en','es','pt-BR','fr','de','ru','zh-Hans','ja','ko']){
  const dict=JSON.parse(readFileSync(new URL('../src/locales/'+lang+'.json',import.meta.url)));
  await p.locator('#language-toggle').click();await p.locator(`[data-locale="${lang}"]`).click();
  assert.equal(await p.locator('html').getAttribute('lang'),lang);
  assert.equal(await p.locator('#play-label').innerText(),dict['INIZIA LA CORSA']);
  assert.equal(await p.locator('#lane-left').getAttribute('aria-label'),dict['Corsia sinistra']);
  assert.equal(await p.locator('#stage-detail').innerText(),dict['Difendi entrambe le corsie. Spara ai power-up per sbloccarli.']);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,lang+' overflow');
  await p.waitForFunction(l=>JSON.parse(localStorage.getItem('frontline-rush-v1')).locale===l,lang);
  if(['de','zh-Hans'].includes(lang))await p.screenshot({path:`artifacts/locale-${lang}-mobile.png`});
 }
 await p.reload({waitUntil:'networkidle'});await p.waitForFunction(()=>!document.getElementById('language-toggle').disabled);
 assert.equal(await p.locator('html').getAttribute('lang'),'ko');
 await p.locator('#language-toggle').click();await p.locator('[data-locale="en"]').click();await p.locator('#play').click();await p.waitForFunction(()=>document.getElementById('mission').textContent.startsWith('WAVE'));
 await p.locator('#pause').click();assert.match(await p.locator('#pause-screen h2').innerText(),/Paused/);await p.locator('#resume').click();
 await p.evaluate(()=>{const g=window.__frontline.game;g.obstacles=[{id:999,distance:g.playerDistance+.6,passed:false,left:{kind:'wall',cost:0},right:{kind:'wall',cost:0}}];g.update(.01);});
 await p.locator('#result').waitFor({state:'visible'});assert.match(await p.locator('#result-description').innerText(),/You hit a wall/);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,locales:10,browserDetection:true,persistence:true,translatedGameplay:true,errors}));
}finally{await b.close();}
