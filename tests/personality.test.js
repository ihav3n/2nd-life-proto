import test from 'node:test';
import assert from 'node:assert/strict';
import { createEntityReactions } from '../src/entity/entity-reactions.js';
import { defaultPersonality, parsePersonality } from '../src/entity/personality.js';
import { serializePreset, parsePreset } from '../src/entity/palette-utils.js';

test('temperaments change startle, attention and guarded retreat',()=>{
  const frames={};
  for(const temperament of ['calm','playful','timid']) {
    const model=createEntityReactions();model.configure({temperament});model.tap(.7,0,0);
    frames[temperament]=model.sample(16);
  }
  assert.ok(frames.calm.life[2]<frames.playful.life[2]);
  assert.ok(frames.playful.life[2]<frames.timid.life[2]);
  assert.ok(frames.playful.life[0]>0 && frames.timid.life[0]<0);
  assert.equal(frames.calm.behavior[2],0);
  assert.ok(frames.timid.behavior[2]>.5);
});

test('mood changes tolerance and zero reaction strength blocks contact',()=>{
  const guard=(mood)=>{
    const model=createEntityReactions();model.configure({mood});
    for(let n=0;n<3;n++)model.tap(.8,0,n*100);
    return model.sample(220).behavior[2];
  };
  assert.ok(guard(-1)>guard(1));
  const still=createEntityReactions();still.reset({...defaultPersonality,strength:0});
  assert.equal(still.press(.8,0,0),false);
  still.setAudioReader(()=>[1,1,1,1,1,1]);
  for(let now=0;now<1000;now+=16) {
    const frame=still.sample(now);
    assert.equal(frame.touch[3],0);
    assert.ok(frame.life.every(value=>value===0));
    assert.ok(frame.audio.every(value=>value===0));
  }
});

test('export/import restores all personality preferences and accepts older files',()=>{
  const schemas={test:{defaults:{speed:1},controls:[{id:'speed',min:0,max:10}],presets:[]}};
  const validate={schemas,isColor:value=>/^#[0-9a-f]{6}$/.test(value)};
  const personality={...defaultPersonality,temperament:'timid',mood:-.7,strength:1.75,tapResponse:false,audioResponse:true,audioSensitivity:.5,
    emotionColorStrength:0,emotionShapeStrength:1.75,emotionHalfLife:73,emotionResponseSpeed:2.5};
  const json=serializePreset({type:'test',settings:{speed:3},palette:Array(4).fill('#778899'),baseColor:'#778899',personality});
  assert.deepEqual(parsePreset(json,validate).personality,personality);
  const previous=JSON.parse(json);
  delete previous.personality.emotionColorStrength;delete previous.personality.emotionShapeStrength;delete previous.personality.emotionHalfLife;delete previous.personality.emotionResponseSpeed;
  assert.deepEqual(parsePreset(JSON.stringify(previous),validate).personality,
    {...personality,emotionColorStrength:1,emotionShapeStrength:1,emotionHalfLife:14,emotionResponseSpeed:1});
  const legacy=JSON.parse(json);delete legacy.personality;
  assert.deepEqual(parsePreset(JSON.stringify(legacy),validate).personality,defaultPersonality);
  legacy.personality={...personality,strength:10};
  assert.throws(()=>parsePreset(JSON.stringify(legacy),validate));
  for(const value of [null,{},'calm',{...personality,mood:NaN},{...personality,tapResponse:'false'}])assert.throws(()=>parsePersonality(value));
  for(const value of [0,.24,3.01,NaN,Infinity,null,'1'])assert.throws(()=>parsePersonality({...personality,emotionResponseSpeed:value}));
  for(const value of [0,-1,120.1,NaN,Infinity,null,'14'])assert.throws(()=>parsePersonality({...personality,emotionHalfLife:value}));
  for(const key of ['emotionColorStrength','emotionShapeStrength']) {
    for(const value of [-.01,2.01,NaN,Infinity,null,'1'])assert.throws(()=>parsePersonality({...personality,[key]:value}));
  }
});
