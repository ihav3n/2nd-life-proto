import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudioInterpretation } from '../src/entity/audio-interpretation.js';
import { audioSamples } from '../src/entity/sample-audio.js';
import { defaultPersonality } from '../src/entity/personality.js';
import { createEntityReactions } from '../src/entity/entity-reactions.js';

test('rapid piano attacks and maximum sensitivity cannot jerk the motion channels',()=>{
  const model=createAudioInterpretation();let previous=[0,0,0,0,0,0];
  for(let n=0;n<15000;n++) {
    const note=n%12<2;
    const next=model.sample(note?[1,.8,.9,.7,1,.9]:[.08,.1,.05,.02,0,.1],1/60,'music',4);
    next.forEach((value,i)=>assert.ok(Math.abs(value-previous[i])<=.3/60+1e-10));
    previous=next;
  }
});

test('a short note has little influence while sustained music builds a response',()=>{
  const short=createAudioInterpretation(),long=createAudioInterpretation();
  let shortMax=0,longEnd;
  for(let n=0;n<180;n++) {
    shortMax=Math.max(shortMax,short.sample(n<5?[.8,.5,.4,.1,1,.2]:[],1/60)[0]);
    longEnd=long.sample([.8,.5,.4,.1,0,.2],1/60);
  }
  assert.ok(shortMax<longEnd[0]/5);
  assert.ok(longEnd[0]>.4);
});

test('speech bridges syllable gaps and acknowledges a pause after a phrase',()=>{
  const speech=createAudioInterpretation();
  for(let n=0;n<120;n++)speech.sample(n%18<14?[.5,.2,.6,.1,1,.3]:[],1/60,'voice');
  assert.equal(speech.getState(),'Following speech');
  for(let n=0;n<30;n++)speech.sample([],1/60,'voice');
  assert.equal(speech.getState(),'Acknowledging pause');
  for(let n=0;n<240;n++)speech.sample([],1/60,'voice');
  assert.equal(speech.getState(),'Speech pause');
});

test('tempo changes never reset or jump the accumulated motion phase',()=>{
  const model=createEntityReactions();model.sample(1_000_000);
  for(let now=1_000_016;now<1_100_000;now+=16) {
    model.configure({temperament:now%32===0?'calm':'timid'});
    const before=model.sample(now).behavior[0];
    const after=model.sample(now+8).behavior[0];
    assert.ok(after>=before && after-before<=.008*1.35+1e-10);
  }
});


const advance=(model,from,to)=>{let frame;for(let t=from;t<=to;t+=16)frame=model.sample(t);return frame;};

test('recording roles remain recognizable across temperaments, negative mood and earlier pokes',()=>{
  for(const sample of audioSamples){
    for(const temperament of ['calm','playful','timid']){
      const model=createEntityReactions();model.reset({...defaultPersonality,mood:-1,temperament});
      for(let n=0;n<16;n++){model.tap(.7,0,n*128);advance(model,n*128,n*128+112);}
      model.configure({audioKind:sample.kind,audioEmotion:sample.emotion});
      model.setAudioReader(()=>[.2,.2,.3,.2,0,.4]);
      advance(model,2048,8500);
      assert.equal(model.getEmotion(),sample.emotion,`${sample.id}: ${temperament}`);
    }
  }
});

test('selecting a silent scenario has no effect; speech gaps bridge and stopping retains an emotion that gradually settles',()=>{
  const model=createEntityReactions();let sound=[];
  model.configure({audioKind:'voice',audioEmotion:'Trusting'});model.setAudioReader(()=>sound);
  advance(model,0,5000);assert.equal(model.getEmotion(),'Neutral');
  sound=[.2,.1,.3,.1,0,.4];advance(model,5016,11000);
  assert.equal(model.getEmotion(),'Trusting');
  sound=[];advance(model,11016,11400);assert.equal(model.getEmotion(),'Trusting');
  model.configure({audioEmotion:null});const after=advance(model,11416,20000);
  assert.equal(model.getEmotion(),'Trusting');
  assert.ok(after.emotionExtra[1]>.3 && after.emotionExtra[1]<.9);
  advance(model,20016,100000);assert.equal(model.getEmotion(),'Neutral');
});

test('scenario interruptions remain smooth and audio controls can disable semantic reactions',()=>{
  const model=createEntityReactions();model.setAudioReader(()=>[.3,.2,.3,.2,0,.4]);
  let previous=Array(12).fill(0);
  for(let now=0;now<16000;now+=16){
    model.configure({audioEmotion:now%640<320?'Irritated':'Joyful',sensitivity:2,strength:2});
    const frame=model.sample(now),next=[...frame.emotion,...frame.emotionExtra];
    next.forEach((v,i)=>{assert.ok(v>=0&&v<=1&&Number.isFinite(v));assert.ok(Math.abs(v-previous[i])<=1.8*.016+1e-10);});
    previous=next;
  }
  for(const disabled of [{sound:false},{sensitivity:0},{strength:0}]){
    const muted=createEntityReactions();muted.configure({audioEmotion:'Joyful',...disabled});
    muted.setAudioReader(()=>[.5,.4,.4,.2,0,.4]);advance(muted,0,7000);
    assert.equal(muted.getEmotion(),'Neutral');
  }
});


test('reset clears the remembered sound feeling, while another sample replaces it smoothly',()=>{
  const model=createEntityReactions();let sound=[.2,.1,.3,.1,0,.4];
  model.configure({audioEmotion:'Joyful'});model.setAudioReader(()=>sound);
  advance(model,0,6000);assert.equal(model.getEmotion(),'Joyful');
  sound=[];model.configure({audioEmotion:null});
  const immediate=advance(model,6016,6500);assert.ok(immediate.emotion[2]>.7);
  const later=advance(model,6516,20000);assert.ok(later.emotion[2]>.3&&later.emotion[2]<immediate.emotion[2]);
  model.reset();const reset=model.sample(20016);
  assert.equal(model.getEmotion(),'Neutral');assert.ok(reset.emotion.every(v=>v<1e-6));
  assert.ok(reset.nuance.every(v=>v===0));
  sound=[.2,.1,.3,.1,0,.4];model.configure({audioEmotion:'Sad'});
  advance(model,20032,26000);assert.equal(model.getEmotion(),'Sad');
});


test('short and long decay settings change the visible after-feeling without changing the played reaction',()=>{
  const results=[];
  for(const emotionHalfLife of [2,30]){
    const model=createEntityReactions();let sound=[.2,.1,.3,.1,0,.4];
    model.configure({audioEmotion:'Joyful',emotionHalfLife});model.setAudioReader(()=>sound);
    const played=advance(model,0,6000).emotion[2];
    sound=[];model.configure({audioEmotion:null});
    const after=advance(model,6016,16000).emotion[2];
    results.push({played,after});
    if(emotionHalfLife===30){
      model.configure({emotionHalfLife:1});
      const next=model.sample(16016).emotion[2];assert.ok(Math.abs(next-after)<=.55*.016+1e-10);
      advance(model,16032,26000);assert.equal(model.getEmotion(),'Neutral');
    }
  }
  assert.ok(Math.abs(results[0].played-results[1].played)<1e-10);
  assert.ok(results[0].after<.08);assert.ok(results[1].after>.6);
});


const heardEmotion=(id,speed=1)=>{
  const model=createEntityReactions();model.configure({audioEmotion:id,audioKind:'voice',emotionResponseSpeed:speed});
  model.setAudioReader(()=>[.2,.1,.3,.1,0,.4]);return model;
};

test('an unpleasant message develops faster than trust, while silence retains its after-feeling',()=>{
  const angry=heardEmotion('Irritated'),kind=heardEmotion('Trusting');
  const a=advance(angry,0,600),k=advance(kind,0,600);
  assert.ok(a.emotionExtra[3]>.45,'irritation is visibly established in the first 600ms');
  assert.ok(k.emotionExtra[1]<.15,'trust develops gently');
  advance(angry,616,5000);const peak=angry.sample(5000).emotionExtra[3];
  angry.configure({audioEmotion:null});angry.setAudioReader(()=>[]);
  const settling=advance(angry,5016,5600).emotionExtra[3];
  assert.ok(settling>peak*.95,'returning toward neutral is much slower than arrival');
});

test('the response speed control changes arrival without shortening the configured decay',()=>{
  const slow=heardEmotion('Irritated',.25),fast=heardEmotion('Irritated',3);
  const s=advance(slow,0,900),f=advance(fast,0,900);
  assert.ok(f.emotionExtra[3]>s.emotionExtra[3]+.4);
  const after=[];
  for(const model of [slow,fast]){
    advance(model,916,20000);
    model.configure({audioEmotion:null});model.setAudioReader(()=>[]);
    after.push(advance(model,20016,30000).emotionExtra[3]);
  }
  assert.ok(Math.abs(after[0]-after[1])<.001,'the same half-life must retain the same after-feeling');
});
