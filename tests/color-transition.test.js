import test from 'node:test';
import assert from 'node:assert/strict';
import { createColorTransition, transitionModes, motionLimits } from '../src/entity/color-transition.js';

const warm = [[.9,.05,1.3],[.8,.15,1.1],[.7,.18,.7],[.55,.18,.2]];
const green = [[.9,.04,2.7],[.7,.17,2.7],[.6,.18,4.4],[.5,.16,5.1]];
const violet = [[.9,.04,5.4],[.7,.17,5.4],[.6,.18,6.8],[.5,.16,7.8]];
const close = (a, b) => a.forEach((value, i) => assert.ok(Math.abs(value - b[i]) < 1e-10));

test('starts with the current palette, blends, then settles without residual deformation', () => {
  const transition = createColorTransition();
  transition.setTarget(warm, 0);
  assert.deepEqual(transition.sample(0).palette, warm);
  transition.setTarget(green, 100, { mode: 'liquid', duration: 1.2 });
  assert.deepEqual(transition.sample(100).palette, warm);
  const halfway = transition.sample(700);
  assert.ok(halfway.active);
  assert.ok(halfway.motion[0] > .04);
  assert.notDeepEqual(halfway.palette, warm);
  assert.notDeepEqual(halfway.palette, green);
  const done = transition.sample(1300);
  assert.equal(done.active, false);
  close(done.motion, [0,0,0,0]);
  green.forEach((stop, i) => close(done.palette[i], stop));
});

test('rapid retargeting preserves visible colors, deformation and cool hue alignment', () => {
  const transition = createColorTransition();
  transition.setTarget(warm, 0);
  transition.setTarget(green, 100, { mode: 'twist', duration: 1.2 });
  const before = transition.sample(530);
  transition.setTarget(violet, 530, { mode: 'pulse', duration: .8 });
  assert.deepEqual(transition.sample(530), before);
  assert.equal(transition.sample(1330).active, false);
  close(transition.sample(1330).motion, [0,0,0,0]);
});

test('each morph is distinct and reduced motion finishes immediately', () => {
  const motions = transitionModes.map(({id}) => {
    const transition = createColorTransition();
    transition.setTarget(warm, 0);
    transition.setTarget(green, 0, { mode: id, duration: 1 });
    const motion = transition.sample(500).motion;
    transition.finish();
    assert.equal(transition.sample(500).active, false);
    close(transition.sample(500).motion, [0,0,0,0]);
    return motion;
  });
  assert.equal(new Set(motions.map(JSON.stringify)).size, transitionModes.length);
});

test('repeated interruptions remain bounded and never introduce NaN or a palette jump', () => {
  const transition = createColorTransition();
  transition.setTarget(warm, 0);
  for (let i=1;i<=200;i++) {
    const now=i*35;
    const before=transition.sample(now);
    transition.setTarget([green,violet,warm][i%3],now,{mode:transitionModes[i%3].id,duration:1});
    const after=transition.sample(now);
    assert.deepEqual(after.palette,before.palette);
    close(after.motion,before.motion);
    assert.ok(after.palette.flat().every(Number.isFinite));
    assert.ok(after.motion.every((value,index)=>value<=motionLimits[index]));
  }
});

test('strength changes geometry without changing the color blend or the original Liquid morph', () => {
  const frames = [0,.5,1,2].map(strength => {
    const transition = createColorTransition();
    transition.setTarget(warm,0);
    transition.setTarget(green,0,{mode:'liquid',duration:1,strength});
    return transition.sample(500);
  });
  frames.forEach(frame=>assert.deepEqual(frame.palette,frames[0].palette));
  close(frames[0].motion,[0,0,0,0]);
  close(frames[2].motion,[.065,0,0,0]);
  close(frames[1].motion,[.0325,0,0,0]);
  close(frames[3].motion,[.13,0,0,0]);
});

test('maximum-strength rapid switching stays inside geometric safety bounds', () => {
  const transition=createColorTransition();
  transition.setTarget(warm,0);
  for(let i=1;i<=2000;i++){
    const now=i*40;
    const before=transition.sample(now);
    transition.setTarget([green,violet,warm][i%3],now,{mode:transitionModes[i%4].id,duration:1,strength:2});
    close(transition.sample(now).motion,before.motion);
    assert.ok(before.motion.every((value,index)=>value>=0 && value<=motionLimits[index]));
  }
});
