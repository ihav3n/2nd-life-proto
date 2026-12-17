import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlasmaMatter } from '../src/entity/plasma-matter.js';
import { createEntityReactions, createReactionUniforms } from '../src/entity/entity-reactions.js';

test('a contact compresses mostly in depth and expands again while conserving matter',()=>{
  const matter=createPlasmaMatter();matter.excite(.7);
  let compressed=false,expanded=false;
  for(let i=0;i<600;i++){
    const [x,y,z,density]=matter.sample({gain:1},.016);
    assert.ok(Math.abs(x*y*z*density-1)<1e-12);
    assert.ok(x>.93&&y>.93,'contact must not visibly zoom the entity down');
    if(density>1.05){compressed=true;assert.ok(z<x&&z<y);}
    if(density<.995)expanded=true;
  }
  assert.ok(compressed&&expanded);
  assert.deepEqual(matter.sample({gain:0},.016),[1,1,1,1]);
  matter.reset();assert.deepEqual(matter.sample({},0),[1,1,1,1]);
});

test('rapid tapping stays bounded and mass gain follows the same shape sent to the renderer',()=>{
  const model=createEntityReactions();model.configure({strength:2,emotionShapeStrength:2});
  let peak=1;
  for(let now=0;now<10000;now+=16){
    if(now%64===0)model.tap(.8,.3,now);
    const frame=model.sample(now),[x,y,z,density]=frame.matter;
    assert.ok(frame.matter.every(Number.isFinite));
    assert.ok(x>.93&&y>.95&&z>.7&&density<1.6);
    assert.ok(Math.abs(x*y*z*density-1)<1e-12);
    peak=Math.max(peak,density);
  }
  assert.ok(peak>1.2);
  const calls={};
  const gl={getUniformLocation:(_,name)=>name,uniform4fv:(name,value)=>calls[name]=value,
    uniform3fv:()=>{},uniform2fv:()=>{},uniform1f:()=>{}};
  const push=createReactionUniforms(gl,{},model);
  push(10016,true);assert.deepEqual(calls.uMatter,[1,1,1,1]);
  push(10032,false);assert.ok(calls.uMatter[3]>1);
});
