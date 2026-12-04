import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderScaling} from './render-resolution';
test('Retina phones render above CSS resolution rather than being downsampled',()=>{
 const scaling=renderScaling(390,844,3);assert.equal(scaling,.5);assert.equal(390/scaling,780);assert.equal(844/scaling,1688);
 assert.equal(renderScaling(844,390,3),scaling);assert.equal(renderScaling(390,664,3),scaling);
 assert.equal(renderScaling(390,844,1),1);assert.equal(renderScaling(390,844,1.5),1/1.5);
});
test('supersampling respects the pixel budget without reducing native CSS resolution',()=>{
 for(const [w,h] of [[1024,1366],[1920,1080],[3840,2160]]){
  const scale=renderScaling(w,h,3);assert.ok(scale>=.5&&scale<=1);assert.ok(w*h/(scale*scale)<=Math.max(2_000_000,w*h)+1);
 }
 assert.equal(renderScaling(390,844,NaN),1);
});
