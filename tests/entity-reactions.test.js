import test from 'node:test';
import assert from 'node:assert/strict';
import {createEntityReactions} from '../src/entity/entity-reactions.js';
import {audioSamples,createAudioFeatures} from '../src/entity/sample-audio.js';
import {readFileSync} from 'node:fs';

test('touch records position and age, clamps scene bounds, and can be disabled',()=>{
  const reactions=createEntityReactions();
  assert.equal(reactions.tap(.4,-.3,1000),true);
  assert.deepEqual(reactions.sample(1250).touch,[.4,-.3,.25,1]);
  reactions.tap(5,-5,1300);
  assert.deepEqual(reactions.sample(1300).touch,[1,-1,0,1]);
  reactions.configure({taps:false});
  assert.equal(reactions.tap(0,0,1500),false);
  assert.equal(reactions.sample(1500).touch[3],0);
});

test('audio uses sampled signal, attacks smoothly, and settles after silence',()=>{
  const reactions=createEntityReactions();let sound=[.7,.4,.2,0,0,0];
  reactions.setAudioReader(()=>sound);
  const first=reactions.sample(1000).audio;
  assert.ok(first[0]>0 && first[0]<sound[0]);
  for(let t=1016;t<1500;t+=16)reactions.sample(t);
  const sustained=reactions.sample(1500).audio;
  assert.ok(sustained[0]>.08 && sustained[0]<.2);
  sound=[0,0,0,0,0,0];
  const release=reactions.sample(1516).audio;
  assert.ok(Math.abs(release[0]-sustained[0])<=.3*.016);
  for(let t=1532;t<7000;t+=16)reactions.sample(t);
  assert.ok(reactions.sample(7000).audio.every(level=>level<.001));
});

test('sensitivity and toggles bound audio energy without discontinuous release',()=>{
  const reactions=createEntityReactions();reactions.setAudioReader(()=>[10,5,3]);
  reactions.configure({sensitivity:2});
  for(let t=0;t<1000;t+=16)reactions.sample(t);
  assert.ok(reactions.sample(1000).audio.every(level=>level<=1));
  reactions.configure({sound:false});
  assert.ok(reactions.sample(1016).audio[0]>0);
  for(let t=1032;t<7000;t+=16)reactions.sample(t);
  assert.ok(reactions.sample(7000).audio.every(level=>level<.003));
});


test('two real music recordings and three English OpenAI voice scenarios are bundled with attribution',()=>{
  assert.equal(audioSamples.length,5);
  assert.equal(audioSamples.filter(sample=>sample.kind==='voice').length,3);
  for(const sample of audioSamples){
    const bytes=readFileSync(new URL('./fixtures'+sample.src,import.meta.url));
    assert.ok(bytes.length>100000);
    if(sample.kind==='music'){
      assert.equal(bytes.subarray(0,4).toString(),'OggS');
      assert.match(sample.source,/^https:\/\/commons\.wikimedia\.org\//);
      assert.match(sample.license,/^https:\/\/(creativecommons\.org\/|commons\.wikimedia\.org\/wiki\/Template:PD-EU-audio$)/);
      assert.ok(sample.length>=30 && sample.length<=60);
    }else{
      assert.ok(bytes.subarray(0,3).toString()==='ID3' || (bytes[0]===255 && (bytes[1]&224)===224),'valid MP3 header');
      assert.match(sample.credit,/OpenAI, Marin/);
      const transcript=readFileSync(new URL('./fixtures'+sample.source,import.meta.url),'utf8');
      assert.match(transcript,/[A-Za-z]/);
      assert.doesNotMatch(transcript,/[А-Яа-яЁё]/);
      const provenance=JSON.parse(readFileSync(new URL('./fixtures/audio/voice-prompts.json',import.meta.url),'utf8'));
      assert.equal(provenance.provider,'OpenAI');assert.equal(provenance.voice,'marin');
      assert.equal(provenance.samples.find(item=>item.id===sample.id).input,transcript.trim());
      assert.ok(transcript.split(/\s+/).length>20);
      assert.ok(sample.length>=12 && sample.length<=20);
    }
  }
});

test('audio features preserve frequency separation without generating note kicks',()=>{
  const extractor=createAudioFeatures();
  const wave=new Float32Array(2048).fill(.08),spectrum=new Uint8Array(1024);
  spectrum.fill(200,3,12);
  const first=extractor.sample(wave,spectrum,44100,1);
  assert.ok(first[0]>.4);assert.ok(first[1]>first[2]);assert.equal(first[4],0);
  const sustain=extractor.sample(wave,spectrum,44100,1.1);
  assert.equal(sustain[4],0);
  extractor.reset();
  const silent=extractor.sample(new Float32Array(2048),new Uint8Array(1024),44100,2);
  assert.deepEqual(silent,[0,0,0,0,0,0]);
});

test('single contact, repeated pokes and calm holding create different behavioral states',()=>{
  const step=(model,start,end)=>{for(let now=start;now<=end;now+=16)model.sample(now);};
  const gentle=createEntityReactions();gentle.tap(.7,.1,1000);
  gentle.sample(1020);assert.equal(gentle.getState(),'Startled');
  step(gentle,1036,1800);assert.equal(gentle.getState(),'Curious');
  assert.ok(gentle.sample(1800).life[0]>0);
  const poked=createEntityReactions();
  for(let n=0;n<6;n++){poked.tap(.8,0,1000+n*120);step(poked,1000+n*120,1100+n*120);}
  poked.sample(1750);assert.equal(poked.getState(),'Overwhelmed');
  step(poked,1766,2050);assert.ok(poked.sample(2050).life[0]<0);
  const held=createEntityReactions();held.press(.2,0,1000);
  step(held,1016,2400);assert.equal(held.getState(),'Relaxed');
  assert.ok(held.sample(2400).life[3]>.5);
  held.release();step(held,2416,16000);assert.equal(held.getState(),'Idle');
});

test('spring motion and behavioral energy stay bounded under sustained rapid input',()=>{
  const model=createEntityReactions();model.setAudioReader(()=>[10,10,10,10,10,10]);
  model.configure({sensitivity:2});
  for(let now=1000;now<20000;now+=16){
    if(now%64===40)model.tap(1,-1,now);
    const frame=model.sample(now);
    assert.ok([...frame.life,...frame.behavior,...frame.audio].every(Number.isFinite));
    assert.ok(Math.abs(frame.life[0])<=.075 && Math.abs(frame.life[1])<=.075);
    assert.ok(frame.life[2]>=0 && frame.life[2]<=1);
    assert.ok(frame.audio.every(value=>value>=0 && value<=1));
  }
});
