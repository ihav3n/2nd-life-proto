import assert from 'node:assert/strict';
import test from 'node:test';
import { createHeatField, heatColor, step } from '../src/features/profile/volume/heat-field.js';

const fieldFor = scores => createHeatField(scores.map((score,i) => [i, '', score]));
const close = (actual,expected) => assert.ok(Math.abs(actual-expected)<1e-8, `${actual} ≠ ${expected}`);

test('Каждая вершина показывает свой балл, независимо от остальных пяти', () => {
  for (const scores of [[90,10,90,10,90,10], [10,90,10,90,10,90], [70,71,72,70,90,70]]) {
    const { peak, sample, summit } = fieldFor(scores);
    peak.forEach(([x,y,z], i) => {
      close(sample(x,y),scores[i]/100);
      close(z,summit(scores[i]/100));
    });
  }
});

test('При сдвиге оценок по кругу поле поворачивается на тот же угол', () => {
  const scores = [83,74,69,58,71,87];
  const before = fieldFor(scores);
  const after = fieldFor([scores.at(-1),...scores.slice(0,-1)]);
  const c = Math.cos(step), s = Math.sin(step);
  for (let x=-1; x<=1; x+=.05) {
    for (let y=-1; y<=1; y+=.05) {
      const heat = before.sample(x,y);
      assert.ok(heat>=0 && heat<=.87);
      close(heat,after.sample(c*x-s*y,s*x+c*y));
    }
  }
});

test('При увеличении балла растут высота и яркость цвета', () => {
  const { summit } = fieldFor([10,10,10,10,10,10]);
  function brightness(t) {
    const [r,g,b] = heatColor(t);
    return .2126*r+.7152*g+.0722*b;
  }
  for (let i=1; i<=100; i++) {
    assert.ok(summit(i/100)>summit((i-1)/100));
    assert.ok(brightness(i/100)>brightness((i-1)/100));
  }
});

test('Холодные, средние и горячие участки различаются по оттенку', () => {
  const [lowR,lowG,lowB] = heatColor(.15);
  const [midR,midG,midB] = heatColor(.5);
  const [highR,highG,highB] = heatColor(.85);
  assert.ok(lowB > lowR && lowB > lowG);
  assert.ok(midR > midG && midG > midB);
  assert.ok(highR > highB && highG > midG && highR-highG < midR-midG);
});
