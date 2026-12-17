import test from 'node:test';
import assert from 'node:assert/strict';
import { createEntityReactions, createReactionUniforms } from '../src/entity/entity-reactions.js';
import { emotionCatalog } from '../src/entity/emotion-map.js';
import { defaultPersonality } from '../src/entity/personality.js';

const advance=(model,from,to)=>{let frame;for(let t=from;t<=to;t+=16)frame=model.sample(t);return frame;};

test('contact, comforting and repeated poking develop distinct sustained expressions',()=>{
  const curious=createEntityReactions();curious.tap(.7,0,0);
  const first=curious.sample(16).emotion;
  assert.ok(first.every(value=>value<.002));
  advance(curious,32,2000);assert.equal(curious.getEmotion(),'Curious');
  const calm=createEntityReactions();calm.press(.7,0,0);
  const held=advance(calm,16,2400);
  assert.equal(calm.getEmotion(),'Trusting');assert.ok(held.emotion[0]>.7);
  const wary=createEntityReactions();
  for(let n=0;n<16;n++){wary.tap(.7,0,n*128);advance(wary,n*128,n*128+112);}
  assert.equal(wary.getEmotion(),'Overwhelmed');
});

test('saved mood changes the resting expression, while zero strength preserves the base material',()=>{
  const positive=createEntityReactions(),negative=createEntityReactions(),neutral=createEntityReactions();
  positive.reset({...defaultPersonality,mood:1});
  negative.reset({...defaultPersonality,mood:-1});
  advance(positive,0,4000);advance(negative,0,4000);advance(neutral,0,4000);
  assert.equal(positive.getEmotion(),'Joyful');assert.equal(negative.getEmotion(),'Sad');
  assert.equal(neutral.getEmotion(),'Neutral');
  positive.reset({...defaultPersonality,mood:1,strength:0});
  const still=advance(positive,0,4000);
  assert.deepEqual(still.emotion,[0,0,0,0]);assert.equal(positive.getEmotion(),'Neutral');
});

test('abrupt mood and temperament changes cannot snap the color or silhouette weights',()=>{
  const model=createEntityReactions();let previous=[0,0,0,0];
  for(let t=0;t<60000;t+=16){
    model.configure({mood:t%800<400?-1:1,temperament:t%1200<600?'timid':'playful',strength:2});
    if(t%64===0)model.tap(.8,-.4,t);
    const frame=model.sample(t);
    frame.emotion.forEach((value,i)=>{
      assert.ok(Number.isFinite(value)&&value>=0&&value<=1);
      assert.ok(Math.abs(value-previous[i])<=.55*.016+1e-10);
    });
    previous=frame.emotion;
  }
});

test('reduced motion retains emotional color but disables emotional deformation in both renderers',()=>{
  const calls={};
  const gl={getUniformLocation:(_,name)=>name,uniform4fv:(name,value)=>calls[name]=value,
    uniform3fv:()=>{},uniform2fv:(name,value)=>calls[name]=value,uniform1f:(name,value)=>calls[name]=value};
  const reactions=createEntityReactions();reactions.reset({...defaultPersonality,mood:-1});
  advance(reactions,0,3000);
  const push=createReactionUniforms(gl,{},reactions);
  push(3010,false);const colors=calls.uEmotion;
  assert.ok(colors[3]>.5);assert.equal(calls.uEmotionMotion,1);
  push(3010,true);
  assert.deepEqual(calls.uEmotion,colors);assert.equal(calls.uEmotionMotion,0);
  assert.deepEqual(calls.uLife,[0,0,0,0]);
});

test('color and form gains stay independent of emotion, motion and each other',()=>{
  const results=[];
  for(const [color,shape] of [[0,2],[2,0],[1,1]]) {
    const model=createEntityReactions();
    model.reset({...defaultPersonality,mood:-1,emotionColorStrength:color,emotionShapeStrength:shape});
    model.tap(.7,0,0);
    results.push(advance(model,16,1500));
    assert.deepEqual(results.at(-1).expressionStrength,[color,shape]);
  }
  for(const frame of results.slice(1)) {
    for(const key of ['emotion','life','behavior','audio','touch'])assert.deepEqual(frame[key],results[0][key]);
  }
  const calls={};
  const gl={getUniformLocation:(_,name)=>name,uniform4fv:()=>{},uniform3fv:()=>{},uniform2fv:()=>{},uniform1f:(key,value)=>calls[key]=value};
  const model={sample:()=>results[0]};
  const push=createReactionUniforms(gl,{},model);
  push(0);assert.equal(calls.uEmotionColor,0);assert.equal(calls.uEmotionMotion,2);
  model.sample=()=>results[1];push(0);
  assert.equal(calls.uEmotionColor,2);assert.equal(calls.uEmotionMotion,0);
  push(0,true);assert.equal(calls.uEmotionColor,2);assert.equal(calls.uEmotionMotion,0);
});

test('editing one expression gain blends it without changing the other',()=>{
  const model=createEntityReactions();model.sample(0);
  model.configure({emotionColorStrength:0});
  const next=model.sample(16).expressionStrength;
  assert.ok(next[0]>0 && next[0]<1);assert.equal(next[1],1);
  const settled=advance(model,32,3000).expressionStrength;
  assert.ok(settled[0]<1e-8);assert.equal(settled[1],1);
});


test('all mapped emotions can be previewed smoothly and previews can return to live behavior',()=>{
  assert.equal(emotionCatalog.length,22);
  assert.equal(new Set(emotionCatalog.map(item=>item.id)).size,22);
  const model=createEntityReactions();let time=0,previous=Array(17).fill(0);
  for(const item of emotionCatalog){
    model.configure({emotionPreview:item.id});
    for(let n=0;n<400;n++,time+=16){
      const frame=model.sample(time);
      [...frame.emotionExtra,...frame.nuance].forEach((value,i)=>{
        assert.ok(Number.isFinite(value)&&value>=0&&value<=1);
        assert.ok(Math.abs(value-previous[i])<=1.8*.016+1e-10);
      });
      previous=[...frame.emotionExtra,...frame.nuance];
    }
    assert.equal(model.getEmotion(),item.id,item.label);
  }
  model.configure({emotionPreview:'auto'});advance(model,time,time+8000);
  assert.equal(model.getEmotion(),'Neutral');
  model.configure({emotionPreview:'Irritated',strength:0});
  const frame=advance(model,time+8016,time+16000);
  assert.ok(frame.emotionExtra.every(value=>value<1e-5));
});

test('live behavior distinguishes safe curiosity, timid fear, irritation, overload and relaxing trust',()=>{
  const curious=createEntityReactions();curious.tap(.6,0,0);
  advance(curious,16,1200);assert.equal(curious.getEmotion(),'Curious');
  const timid=createEntityReactions();timid.reset({...defaultPersonality,temperament:'timid'});
  timid.tap(.6,0,0);advance(timid,16,1000);assert.equal(timid.getEmotion(),'Frightened');
  const poked=createEntityReactions();
  for(let n=0;n<10;n++){poked.tap(.6,0,n*128);advance(poked,n*128,n*128+112);}
  assert.equal(poked.getEmotion(),'Irritated');
  for(let n=10;n<24;n++){poked.tap(.6,0,n*128);advance(poked,n*128,n*128+112);}
  assert.equal(poked.getEmotion(),'Overwhelmed');
  const held=createEntityReactions();held.press(.6,0,0);
  advance(held,16,1600);assert.equal(held.getEmotion(),'Relaxed');
  advance(held,1616,4000);assert.equal(held.getEmotion(),'Trusting');
  const calm=createEntityReactions();calm.reset({...defaultPersonality,temperament:'calm'});
  advance(calm,0,4000);assert.equal(calm.getEmotion(),'Calm');
});


test('safe prolonged contact develops tenderness or serenity rather than repeating simple trust',()=>{
  for(const [temperament,expected] of [['playful','Tender'],['calm','Serene']]){
    const model=createEntityReactions();model.reset({...defaultPersonality,temperament});model.press(.5,0,0);
    advance(model,16,4000);assert.equal(model.getEmotion(),'Trusting');
    advance(model,4016,12000);assert.equal(model.getEmotion(),expected);
  }
  const listening=createEntityReactions();listening.setAudioReader(()=>[.8,.3,.2,.1,0,.4]);
  advance(listening,0,7000);assert.equal(listening.getEmotion(),'Awed');
});
