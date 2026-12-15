import test from 'node:test';
import assert from 'node:assert/strict';
import {deriveFeelingAppearance} from '../src/entity/emotion-appearance.js';
import {emotionCatalog} from '../src/entity/emotion-map.js';
const appearance=id=>{const e=emotionCatalog.find(item=>item.id===id);return deriveFeelingAppearance(e.core,e.extra,e.nuance);};

test('joy, sadness and irritation carry distinct pigments and opposing 3D postures',()=>{
  const joy=appearance('Joyful'),sad=appearance('Sad'),angry=appearance('Irritated');
  assert.ok(joy.high[1]>.1&&joy.shape[0]<0&&joy.shape[1]>0);
  assert.ok(sad.low[1]<-.1&&sad.high[1]<0&&sad.shape[0]>0&&sad.shape[1]<0&&sad.form[0]>0);
  assert.ok(angry.low[0]>.15&&angry.high[0]>.15&&angry.shape[1]>0&&angry.shape[2]<0&&angry.edge[0]>.08);
  for(const [a,b] of [[joy,sad],[joy,angry],[sad,angry]]){
    const distance=Math.hypot(a.low[0]-b.low[0],a.low[1]-b.low[1],a.high[0]-b.high[0],a.high[1]-b.high[1]);
    assert.ok(distance>.15,'distinct optical pigments at the same base palette');
  }
});

test('all nuanced materials remain bounded, retain reciprocal volume and span multiple layer colors',()=>{
  const pigments=new Set();
  for(const e of emotionCatalog){
    const p=deriveFeelingAppearance(e.core,e.extra,e.nuance);
    assert.ok(Object.values(p).flat().every(Number.isFinite));
    assert.ok(p.shape.slice(0,3).every(v=>Math.abs(v)<.31));
    for(const gain of [0,1,2]){
      const stretch=p.shape.slice(0,3).map(v=>Math.exp(v*1.5*(1-Math.exp(-gain))));
      assert.ok(Math.abs(stretch.reduce((a,b)=>a*b,1)-1)<1e-12);
    }
    if(e.nuance)pigments.add([...p.low.slice(0,2),...p.high.slice(0,2)].map(v=>v.toFixed(3)).join(','));
  }
  assert.equal(pigments.size,9);
  const conflicted=appearance('Conflicted');
  assert.ok(conflicted.low[0]<0&&conflicted.high[0]>0,'cool and warm layers coexist in one material');
  assert.equal(appearance('Neutral').shape[3],0);
});
