import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogs,resolveLocale,setLocale,t,troopCount} from './i18n';
import {freshSave,parseSave} from './game';
test('all ten locales cover every key and preserve interpolation tokens',()=>{
 const keys=Object.keys(catalogs.en).sort();assert.equal(Object.keys(catalogs).length,10);
 for(const [locale,entries] of Object.entries(catalogs)){
  assert.deepEqual(Object.keys(entries).sort(),keys,locale);
  for(const key of keys){assert.ok(entries[key].trim(),`${locale}: ${key}`);assert.deepEqual(entries[key].match(/\{\w+\}/g)?.sort()??[],catalogs.en[key].match(/\{\w+\}/g)?.sort()??[],`${locale}: ${key}`);}
 }
});
test('browser language variants and unsupported languages resolve predictably',()=>{
 for(const [input,expected] of [['pt-PT','pt-BR'],['es-MX','es'],['zh-CN','zh-Hans'],['zh-TW','zh-Hans'],['en-US','en'],['de-AT','de'],['ar','en']])assert.equal(resolveLocale([input]),expected);
 assert.equal(resolveLocale(['ar','ja-JP']),'ja');assert.equal(resolveLocale([]),'en');
});
test('language preference survives save parsing without changing old saves',()=>{
 const save=freshSave();assert.equal(parseSave(JSON.stringify(save)).locale,undefined);
 for(const locale of Object.keys(catalogs))assert.equal(parseSave(JSON.stringify({...save,locale})).locale,locale);
 assert.equal(parseSave(JSON.stringify({...save,locale:'invalid'})).locale,undefined);
});
test('interpolation, fallback and Russian troop counts',()=>{
 setLocale('de');assert.equal(t('ONDATA {n}',{n:12}),'WELLE 12');
 setLocale('ru');assert.equal(troopCount(1),'1 БОЕЦ');assert.equal(troopCount(2),'2 БОЙЦА');assert.equal(troopCount(5),'5 БОЙЦОВ');assert.equal(troopCount(21),'21 БОЕЦ');
 setLocale('invalid');assert.equal(t('INIZIA LA CORSA'),'START RUN');assert.equal(t('+2'),'+2');
});
