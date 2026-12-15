import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloudRotation, createCloudView, createCloudRotationUniforms, defaultRotation, parseRotation } from '../src/entity/cloud-rotation.js';
import { serializePreset, parsePreset } from '../src/entity/palette-utils.js';

test('drag threshold separates taps, ignores other pointers and retains the chosen view', () => {
  const view = createCloudView(), original = [...view.matrix];
  assert.equal(view.begin(1, 100, 100, 400), true);
  assert.equal(view.begin(2, 0, 0, 400), false);
  assert.equal(view.move(2, 250, 220), false);
  assert.equal(view.move(1, 103, 102), false);
  assert.deepEqual([...view.matrix], original);
  assert.equal(view.end(2), null);
  assert.equal(view.move(1, 200, 150), true);
  assert.equal(view.dragging, true);
  assert.notDeepEqual([...view.matrix], original);
  const chosen = [...view.matrix];
  assert.equal(view.end(1), true);
  assert.equal(view.active, false);
  assert.deepEqual([...view.matrix], chosen);
  assert.equal(view.end(1), null);
  view.begin(1, 0, 0, 400);
  assert.equal(view.end(1), false);
  view.reset();
  assert.deepEqual([...view.matrix], original);
});

test('many full turns preserve an orthonormal, finite 3D view without a pitch limit', () => {
  const view = createCloudView();
  for (let i=0;i<5000;i++) view.turn(.075, -.05);
  const m = view.matrix;
  assert.ok([...m].every(Number.isFinite));
  for (let a=0;a<3;a++) for (let b=0;b<3;b++) {
    const dot = m[a*3]*m[b*3]+m[a*3+1]*m[b*3+1]+m[a*3+2]*m[b*3+2];
    assert.ok(Math.abs(dot-Number(a===b))<1e-6);
  }
});

test('manual inspection pauses automatic spin, works with reduced motion and releases cleanly', () => {
  let angles, matrix;
  const gl = { getUniformLocation: (_, name) => name,
    uniform3fv: (_, value) => { angles = value; },
    uniformMatrix3fv: (_, transpose, value) => { assert.equal(transpose, false); matrix = [...value]; } };
  const push = createCloudRotationUniforms(gl, {}), view = createCloudView();
  const settings = { enabled: true, axis: 'y', speed: 30 };
  push(0, settings, false, view); push(50, settings, false, view);
  const prior = [...angles];
  view.begin(1, 0, 0, 400); view.move(1, 90, 50);
  push(100, settings, false, view);
  assert.deepEqual(angles, prior);
  assert.deepEqual(matrix, [...view.matrix]);
  view.end(1); push(150, settings, true, view);
  assert.deepEqual(angles, prior);
  assert.deepEqual(matrix, [...view.matrix]);
  push(200, settings, false, view);
  assert.ok(angles[1]>prior[1]);
});

test('rotation integrates speed and preserves pose when stopped or changing axis', () => {
  const spin = createCloudRotation();
  const settings = { enabled: true, axis: 'y', speed: 30 };
  spin.sample(0, settings);
  let angles;
  for (let now = 50; now <= 1000; now += 50) angles = spin.sample(now, settings);
  assert.ok(Math.abs(angles[1] - Math.PI / 6) < 1e-10);
  const stopped = spin.sample(1050, { ...settings, enabled: false });
  assert.deepEqual(stopped, angles);
  assert.deepEqual(spin.sample(1100, settings, true), angles);
  const newAxis = spin.sample(1150, { ...settings, axis: 'x', speed: 60 });
  assert.equal(newAxis[1], angles[1]);
  assert.ok(Math.abs(newAxis[0] - Math.PI / 60) < 1e-10);
  const returned = spin.sample(9000, { ...settings, axis: 'x', speed: 60 });
  assert.ok(returned[0] - newAxis[0] <= Math.PI / 30 + 1e-10);
});

test('rotation settings survive preset round trip and old files use defaults', () => {
  const validate = { schemas: { test: { defaults: { speed: 1 }, controls: [{ id: 'speed', min: 0, max: 10 }], presets: [] } },
    isColor: value => /^#[0-9a-f]{6}$/.test(value) };
  const rotation = { enabled: true, axis: 'all', speed: 42 };
  const json = serializePreset({ type: 'test', settings: { speed: 3 }, palette: Array(4).fill('#778899'), baseColor: '#778899', rotation });
  assert.deepEqual(parsePreset(json, validate).rotation, rotation);
  const legacy = JSON.parse(json);
  delete legacy.rotation;
  assert.deepEqual(parsePreset(JSON.stringify(legacy), validate).rotation, defaultRotation);
  for (const value of [null, [], 'y', { ...rotation, enabled: 'true' }, { ...rotation, axis: 'q' },
    ...[-1, 61, NaN, Infinity, '18', null].map(speed => ({ ...rotation, speed }))]) {
    assert.throws(() => parseRotation(value));
  }
  assert.deepEqual(parseRotation(undefined), defaultRotation);
  legacy.rotation = { ...rotation, speed: 100 };
  assert.throws(() => parsePreset(JSON.stringify(legacy), validate));
});


test('default spin is enabled at four degrees and all-axis speed does not triple',()=>{
  assert.equal(defaultRotation.enabled,true);assert.equal(defaultRotation.speed,4);
  const spin=createCloudRotation(),settings={enabled:true,axis:'all',speed:4};
  spin.sample(0,settings);let angles;
  for(let now=50;now<=1000;now+=50)angles=spin.sample(now,settings);
  assert.ok(angles.every(v=>v>0));assert.ok(Math.abs(Math.hypot(...angles)-4*Math.PI/180)<1e-10);
  const stopped=spin.sample(1050,{...settings,enabled:false});assert.deepEqual(stopped,angles);
  assert.deepEqual(spin.sample(1100,settings,true),angles);
  assert.deepEqual(parseRotation(settings),settings);
});
