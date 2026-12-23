import { makeNavIcon } from '../../../shared/NavIcon.jsx';
import { observePortraitGuides, portraitGuides } from '../../../preview/preview-tuning.js';
import { interfaceCopy } from '../../../shared/interface-copy.js';
import { drawRelief } from './relief.js';
import { observeProfileSettings } from './observe-settings.js';
import { profileAxes as axesData } from '../profile-axes.js';
import { prepareWave, sweepDuration } from '../portrait-wave.js';
import { createTerrain, axis, step } from './terrain.js';
import { mountMetricProgress } from './metric-progress.js';

const descriptions = [
  'Прямо говорить о том, что вам подходит, даже когда близкие ждут другого ответа.',
  'Замечать свои и чужие чувства и уточнять, верно ли вы поняли собеседника.',
  'Менять планы, сохраняя то, что для вас важно в разговоре.',
  'Взглянуть на ситуацию с другой стороны и предложить неожиданный выход.',
  'Понимать, о чём хочется договориться, и вести разговор к этой цели.',
  'Говорить о том, что вы действительно чувствуете, даже когда это непросто.',
];
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flightStart = sweepDuration - 570;
const landing = flightStart + 2130;

export async function presentPortrait(stage, question, portrait, metrics, origin) {
  const wave = lowMotion.matches ? null : await prepareWave(stage, question, portrait, origin);
  const view = mountPortrait(portrait, metrics, { question, wave });
  await view.finished;
  return view;
}

export function mountPortrait(portrait, metrics, { question, wave, previousMetrics, onDetailChange } = {}) {
  const $ = selector => portrait.querySelector(selector);
  const scene = $('.volume-scene'), canvas = $('canvas'), ctx = canvas.getContext('2d');
  const detail = $('.volume-detail'), back = $('.back'), axes = $('.axes');
  const profileAxes = axesData.map(([key,name]) => [key,name,metrics[key]]);
  const title = $('header'), hint = $('.volume-hint'), footer = $('footer');
  let arriving = Boolean(question), elapsed = 0;
  let terrain;
  const events = new AbortController();
  const { signal } = events;
  const listen = (target, type, handler, capture = false) =>
    target.addEventListener(type, handler, { signal, capture });
  let finish;
  const finished = new Promise(resolve => { finish = resolve; });
  if (!arriving) finish();
  function ramp(start,end) {
    const t = clamp((elapsed-start)/(end-start),0,1);
    return t*t*(3-2*t);
  }
  function finishWave() {
    if (!question || question.hidden) return;
    wave?.destroy();
    question.hidden = true;
    question.inert = false;
    question.removeAttribute('aria-hidden');
    for (const key of ['opacity','pointerEvents','maskImage']) question.style[key] = '';
  }

  function reveal() {
    const reduced = lowMotion.matches || !wave;
    const end = reduced ? 220 : landing + 210;
    if (!question.hidden) {
      if (elapsed >= (reduced ? end : sweepDuration)) {
        finishWave();
      } else if (reduced) {
        question.style.opacity = 1-ramp(0,end);
      } else {
        wave.draw(elapsed);
      }
    }
    title.style.opacity = reduced ? '' : ramp(landing-990,landing-220);
    hint.style.opacity = reduced ? '' : ramp(landing-470,end);
    footer.style.opacity = reduced ? '' : ramp(landing-620,landing+140);
    if (elapsed >= end) {
      arriving = false;
      for (const node of [title,hint,footer]) node.style.opacity = '';
      portrait.inert = false;
      finish();
    }
  }
  const mod = n => (n%6 + 6)%6;
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const mix = (a,b,t) => a+(b-a)*t;
  // Keep the same space for every explanation so the camera and arrows stay
  // anchored while one quality fades into the next.
  const readouts = profileAxes.map(([, name, score], i) => {
    const panel = document.createElement('div');
    panel.className = 'readout';
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = '<div class="score"></div><h2></h2><p class="meaning"></p>';
    panel.querySelector('.score').textContent = score;
    panel.querySelector('h2').textContent = name === 'EQ' ? 'Эмоциональный интеллект' : name;
    panel.querySelector('p').textContent = interfaceCopy(descriptions[i]);
    $('.readouts').append(panel);
    return panel;
  });

  const buttons = profileAxes.map(([,name,score], i) => {
    const button = document.createElement('button');
    button.className = 'axis';
    button.innerHTML = '<span>' + name + '</span><strong>' + score + '</strong>';
    button.setAttribute('aria-label',name + ', ' + score + ', подробнее');
    button.setAttribute('aria-controls',detail.id);
    const pin = document.createElement('button');
    pin.className = 'pin';
    const marker = document.createElement('i');
    marker.append(makeNavIcon('plus'));
    pin.append(marker);
    pin.tabIndex = -1;
    pin.setAttribute('aria-hidden','true');
    const select = () => open(i);
    listen(button, 'click', select);
    listen(pin, 'click', select);
    axes.append(button,pin);
    return {button,pin};
  });

  let w,h,midY,radius,bottomReach,markerRadius,guideLimit;
  let settingsOpen = false;
  let active = null, saved = 0, savedPitch = .73;
  let drag, blockClick = false, raf = 0, last = 0, phase = 0, drawTime = 0;
  function spring(value) {return {value, goal:value, velocity:0};}
  const angle = spring(0), pitch = spring(savedPitch), zoom = spring(0);
  const relief = spring(1), controls = spring(1);
  let centerY;
  const focus = [spring(0),spring(0),spring(0)];
  const springs = [angle,pitch,zoom,...focus,relief,controls];
  const scroll = $('.metric-scroll');
  const liftPeak = spring(0);
  const retreat = spring(0);
  const progress = scroll && mountMetricProgress(scroll, {
    signal, previousMetrics,
    onScroll(offset, fraction, peakSpace) {
      liftPeak.goal = offset / 2;
      retreat.goal = lowMotion.matches ? 0 : fraction;
      if (active !== null) {
        // Track the finger directly. On Back, hand both offsets to the zoom springs.
        liftPeak.value = liftPeak.goal;
        retreat.value = retreat.goal;
        liftPeak.velocity = retreat.velocity = 0;
        scene.style.setProperty('--peak-space', peakSpace + 'px');
      }
      drawTime = -Infinity;
      schedule();
    },
  });
  if (progress) springs.push(liftPeak, retreat);
  let travelTime = 1;
  function turnTo(target) {
    const turn = 2 * Math.PI;
    angle.goal = target + Math.round((angle.value-target) / turn) * turn;
    // Fix the duration multiplier at takeoff. Short swipes keep their usual pace.
    const steps = Math.abs(angle.goal - angle.value) / step;
    travelTime = 1 + .32 * Math.max(0, steps - 1);
  }
  function advance(a, dt) {
    // Exact critically damped spring, carrying velocity across reversals.
    // Synchronize the focus and the zoom on the longer turns.
    const freeRotation = a === angle && active === null && zoom.value < .01;
    const frequency = a === relief || a === controls ? 15
      : freeRotation ? 10 : (a === zoom ? 7.5 : 8.5) / travelTime;
    const delta = a.value-a.goal, c = a.velocity + frequency*delta;
    const decay = Math.exp(-frequency*dt);
    a.value = a.goal + (delta + c*dt)*decay;
    a.velocity = (a.velocity - c*frequency*dt)*decay;
    if (lowMotion.matches || Math.abs(a.goal-a.value)+Math.abs(a.velocity)<.0005) {
      a.value = a.goal;
      a.velocity = 0;
    }
  }

  function measure() {
    if (signal.aborted) return;
    w=scene.clientWidth;
    h=scene.clientHeight;
    if (!w || !h) {
      cancelAnimationFrame(raf);
      raf = last = 0;
      terrain = undefined;
      return;
    }
    terrain ??= createTerrain(profileAxes, { transparent: portrait.id === 'profile-chart' });
    const titleBottom = title ? title.offsetTop + title.offsetHeight : 0;
    // Lift the map with the hint, keeping its radius and pin positions in sync.
    const actionTop = footer.offsetTop;
    const lift = actionTop - (hint.offsetTop + hint.offsetHeight);
    midY = title ? (titleBottom + actionTop) / 2 - lift : h / 2;
    // Reserve the hint below the labels without shifting the model when it fades.
    const room = hint.offsetTop - midY;
    radius = Math.max(60, Math.min(w * .391, (room - 36) / 1.32));
    bottomReach = Math.min(room - 32, radius * 1.34);
    guideLimit = Math.min(room - 32, midY - titleBottom - 32);
    markerRadius = $('.pin i').offsetWidth / 2;
    for(const b of buttons) {
      b.half=b.button.offsetWidth/2;
      b.offset=b.button.offsetHeight*.5+4;
    }
    centerY = Math.max(98,detail.offsetTop*.5);
    if (title) {
      // Every axis occupies the same height when rotated into the top slot.
      const topReach = Math.min(bottomReach, radius * Math.sin(savedPitch) + 71);
      const labelTop = midY - topReach - buttons[0].button.offsetHeight / 2;
      title.style.setProperty('--label-top', labelTop + 'px');
    }
    const d = Math.min(2,devicePixelRatio);
    if (canvas.width!==Math.round(w*d)) canvas.width=Math.round(w*d);
    if (canvas.height!==Math.round(h*d)) canvas.height=Math.round(h*d);
    ctx.setTransform(d,0,0,d,0,0);
    // A resize clears the backing buffer. Redraw before the next paint, even
    // when reduced motion leaves the frame loop asleep.
    render();
    drawTime = performance.now();
    schedule();
  }

  // Split each row into three non-overlapping caption areas. The longest
  // names can end up next to each other as the user turns the portrait.
  function captionBounds(slot, vertical) {
    const center = mod((vertical < 0 ? 0 : 3) - slot);
    const middle = buttons[center].half;
    const left = buttons[mod(center + vertical)].half * 2;
    const right = buttons[mod(center - vertical)].half * 2;
    const spare = Math.max(0, w - left - right - 2 * middle);
    const margin = Math.min(w * .045, spare / 4);
    const gap = Math.min(7, spare / 4);
    const leftLimit = margin + left;
    const rightLimit = w - margin - right;
    return {
      margin,
      left: Math.max(leftLimit, w / 2 - middle - gap - w * .05),
      right: Math.min(rightLimit, w / 2 + middle + gap + w * .05),
      gap,
    };
  }

  function render() {
    const formation = relief.value;
    // Pull out of a detail with its controls, preserving the selected peak on return.
    const z = clamp(zoom.value,0,1) * controls.value;
    if (arriving) reveal();
    // Back away from the same surface the user can rotate. The detail zoom
    // stays independent so the flight never dims unselected peaks.
    const flying = arriving && wave && !lowMotion.matches;
    const near = flying ? 1-ramp(flightStart,landing) : 0;
    const grid = flying ? ramp(landing-1150,landing-330) : formation;
    const labels = flying ? ramp(landing-690,landing+70) : controls.value;
    const yaw = angle.value - near*.34 - (1 - formation)*.35;
    const elevation = mix(mix(1.12, pitch.value, formation), 1.46, near);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const tilt = Math.sin(elevation), lift = Math.cos(elevation);
    const scale = radius*(1+z*(1.14 - retreat.value * .46)) * (.8*Math.hypot(w,h)/radius)**near;
    const fx=focus[0].value, fy=focus[1].value, fz=focus[2].value;
    const cx = w/2 - z*(fx*c-fy*s)*scale;
    const cy = mix(mix(midY,centerY - liftPeak.value,z),h/2,near) - z*((fx*s+fy*c)*tilt-fz*lift)*scale;
    const { project, corner, glow } = drawRelief(ctx, terrain, {
      c, s, tilt, lift, cx, cy, scale, w, h, zoom: z, near,
    }, phase, grid);
    function ring(x,y,r,opacity,fill=false) {
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.setLineDash([]);
      ctx.lineWidth=1;
      ctx.fillStyle=ctx.strokeStyle='rgba(255,255,255,'+opacity+')';
      if (fill) ctx.fill(); else ctx.stroke();
    }
    const slot = Math.round(angle.value/step);
    // Don't flash labels for intermediate axes on a long camera turn.
    const distance = Math.abs(angle.value - angle.goal) / step;
    const settled = clamp(1 - distance * 3.2, 0, 1);
    const alpha = drag?.rotating ? 0 : labels * settled * clamp(1 - z * 3, 0, 1);
    axes.toggleAttribute('data-moving', alpha < .25);
    axes.style.opacity = alpha;
    axes.style.transitionDuration = arriving || lowMotion.matches || controls.value < 1 ? '0s' : alpha < .5 ? '75ms' : '180ms';
    const topReach = Math.min(bottomReach, radius * tilt + 71);
    const guides = portraitGuides();
    const lengthScale = (guides.length ?? 100) / 100;
    const manualAngle = guides.angle !== undefined;
    const incline = (guides.angle ?? 0) * Math.PI / 180;
    const editing = manualAngle || lengthScale !== 1;
    const upper = editing && captionBounds(slot, -1);
    const lower = editing && captionBounds(slot, 1);
    const markers = alpha > 0 ? new Path2D() : null;
    for (let i=0;i<6;i++) {
      const {button,pin} = buttons[i];
      const [x,y] = corner(i,1,0);
      const [dx,dy] = axis(mod(i+slot));
      const half = buttons[i].half;
      const anchor = w/2 + dx * radius;
      const side = Math.abs(dy) < .9;
      const px = side ? clamp(anchor + Math.sign(dx)*6, half + w*.045, w - half - w*.045) : w/2;
      // Lower captions clear the projected base, including the inward corner
      // of a long caption when the chart is turned to a different side.
      const inset = half - (px-anchor)*Math.sign(dx);
      const base = radius*.36*lift + inset*tilt/Math.sqrt(3);
      const offset = buttons[i].offset;
      const clearance = dy > 0 ? Math.max(base, radius * .36 * lift + 25) + offset : 65;
      const sideReach = radius * tilt / 2 + clearance;
      const reach = dy < 0 ? topReach : bottomReach;
      const vertical = Math.sign(dy);
      const horizontal = side ? Math.sign(dx) : vertical;
      const labelReach = side ? sideReach : reach;
      const [edgeX, edgeY] = dy > 0 ? corner(i, 1, -.36) : [x, y];
      const pinRadius = dy > 0 ? 0 : markerRadius;

      // Aim at the caption's centre. The stand can move that anchor,
      // subject to the room available beside the other captions.
      const span = labelReach - (edgeY - midY) * vertical - offset;
      const run = px - edgeX;
      const angle = manualAngle ? horizontal * incline : Math.atan2(run, Math.max(0, span));
      const vx = Math.sin(angle);
      const natural = Math.hypot(run, span);
      let extent = pinRadius + Math.max(0, natural - pinRadius) * lengthScale;
      let labelX = px;
      let adjustedReach = labelReach;
      if (editing) {
        // Reserve room for the label on compact screens and at steep tilts.
        const edgeReach = (edgeY - midY) * vertical;
        const maxY = (guideLimit - edgeReach - offset) / Math.cos(angle);
        const maxX = vx === 0 ? Infinity : (vx > 0 ? w - edgeX - 8 : edgeX - 8) / Math.abs(vx);
        extent = Math.max(pinRadius, Math.min(extent, maxX, maxY));
        const bounds = vertical < 0 ? upper : lower;
        const desiredX = edgeX + extent * vx;
        if (!side) labelX = clamp(desiredX, bounds.left + bounds.gap + half, bounds.right - bounds.gap - half);
        else if (dx < 0) labelX = clamp(desiredX, bounds.margin + half, bounds.left - half);
        else labelX = clamp(desiredX, bounds.right + half, w - bounds.margin - half);
        const insetChange = (px - labelX) * horizontal;
        const minGap = side && dy > 0 ? (inset + insetChange) * tilt / Math.sqrt(3) : pinRadius;
        adjustedReach = edgeReach + offset + Math.max(minGap, extent * Math.cos(angle));
      }
      const py = midY + vertical * adjustedReach;
      button.style.transform='translate3d('+labelX+'px,'+py+'px,0)';
      pin.style.transform='translate3d('+x+'px,'+y+'px,0)';

      const endX = labelX;
      const endY = py - vertical * offset;
      const guideX = endX - edgeX;
      const guideY = endY - edgeY;
      const distanceToLabel = Math.hypot(guideX, guideY);
      const length = distanceToLabel - pinRadius;
      if (alpha > 0 && length > 4 && guideY * vertical > 0 && extent > pinRadius) {
        const startX = edgeX + pinRadius * guideX / distanceToLabel;
        const startY = edgeY + pinRadius * guideY / distanceToLabel;
        const opacity = alpha * clamp((length - 4) / 10, 0, 1);
        const stroke = ctx.createLinearGradient(startX, startY, endX, endY);
        stroke.addColorStop(0, 'rgba(212,224,248,' + .36 * opacity + ')');
        stroke.addColorStop(1, 'rgba(212,224,248,' + .12 * opacity + ')');
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = .85;
        ctx.setLineDash([]);
        ctx.stroke();
      }
      if (markers) {
        markers.moveTo(x+markerRadius,y);
        markers.arc(x,y,markerRadius,0,2*Math.PI);
      }
      // During free rotation the plus signs give way to the original points.
      ring(x,y,3.6,labels*(1-alpha)*(1-z),true);
    }
    // WebKit can leave the canvas sharp behind transformed buttons.
    // Use the existing blurred field as their shared backdrop.
    if (markers) {
      ctx.save();
      ctx.clip(markers);
      ctx.globalAlpha = alpha;
      ctx.drawImage(glow,0,0,w,h);
      ctx.restore();
    }
    if (z>.02) {
      const [x,y] = project(fx,fy,fz);
      ctx.shadowColor='black';
      ctx.shadowBlur=4;
      ring(x,y,16,z*.96);
      ring(x,y,4,z,true);
      ring(x,y,22,z*.42);
      ctx.shadowBlur=0;
    }
  }

  function schedule() {
    if (w && h && !raf && !settingsOpen && !signal.aborted && !document.hidden) raf=requestAnimationFrame(frame);
  }
  function frame(now) {
    raf=0;
    if (arriving && last) elapsed += now - last;
    const dt = last ? Math.min(.05,(now-last)/1000) : 0;
    last=now;
    if (!lowMotion.matches) phase+=dt*.85;
    const moving=springs.some(a=>a.value!==a.goal || a.velocity!==0);
    for (const a of springs) {
      // Let the relief find its angle before revealing both the canvas lines
      // and their DOM labels, even if a flick covered the whole tab in one frame.
      if (a === controls && relief.value < .84 && !lowMotion.matches) continue;
      advance(a,dt);
    }
    if (arriving || moving || drag || lowMotion.matches || now-drawTime>=32) {
      render();
      drawTime=now;
    }
    if (arriving || !lowMotion.matches || moving) schedule();
  }
  function open(index) {
    const entering = active===null;
    if (entering) {
      saved = Math.round(angle.goal/step)*step;
      savedPitch = pitch.goal;
    }
    active = mod(index);
    readouts.forEach((panel,i) => panel.setAttribute('aria-hidden', String(i !== active)));
    detail.inert=false;
    back.hidden=false;
    portrait.classList.add('detail');
    progress?.show(axesData[active][0], profileAxes[active][2]);
    if (entering) onDetailChange?.();
    axes.inert=true;
    if(entering) back.focus({preventScroll:true});
    turnTo((3-active)*step);
    hint.classList.add('used');
    pitch.goal=.63;
    zoom.goal=1;
    focus.forEach((a,i) => {
      a.goal=terrain.peak[active][i];
      if (entering && zoom.value<.01) {
        a.value = i < 2 ? axis(active)[i] : 0;
        a.velocity = 0;
      }
    });
    schedule();
  }
  function overview() {
    if(active===null) return;
    const previous=active;
    active=null;
    turnTo(saved);
    pitch.goal=savedPitch;
    zoom.goal=0;
    detail.inert=back.hidden=true;
    readouts[previous].setAttribute('aria-hidden','true');
    portrait.classList.remove('detail');
    progress?.close();
    onDetailChange?.();
    axes.inert=false;
    buttons[previous].button.focus({preventScroll:true});
    schedule();
  }
  listen(back, 'click', overview);
  function browse(direction) {
    // At the front vertex, clockwise order runs from right to left.
    if (active !== null) open(active - direction);
  }
  listen($('.switch button:first-child'), 'click', () => browse(-1));
  listen($('.switch button:last-child'), 'click', () => browse(1));
  listen(portrait, 'keydown', e=>{
    if (arriving || e.defaultPrevented) return;
    if(e.key==='Escape') return overview();
    if (progress && active !== null && ['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)) {
      e.preventDefault();
      progress.moveTo(['ArrowDown','PageDown','End'].includes(e.key));
      return;
    }
    const dir = {ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
    if (!dir) return;
    e.preventDefault();
    if (active !== null) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') browse(dir);
      else open(active + dir);
      return;
    }
    const i = buttons.findIndex(({button})=>button===document.activeElement);
    buttons[mod(i===-1 ? 0 : i+dir)].button.focus({preventScroll:true});
  });

  listen(portrait, 'pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    if (!scene.contains(e.target) && !(scroll?.contains(e.target) && !e.target.closest('button'))) return;
    blockClick=false;
    const control = e.target.closest('button');
    drag={id:e.pointerId,control,x:e.clientX,y:e.clientY,start:angle.value,destination:angle.goal,pitch:pitch.value,
      previous:e.clientX,time:e.timeStamp,speed:0,moved:false};
    (control ?? (active !== null && scroll ? scroll : scene)).setPointerCapture(e.pointerId);
    if (active===null) {
      angle.goal=angle.value;
      angle.velocity=0;
    }
  });
  listen(portrait, 'pointermove',e=>{
    if (!drag || e.pointerId!==drag.id) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<8) return;
    if (progress && active !== null && !drag.moved && Math.abs(dy) > Math.abs(dx)) {
      drag = null;
      return;
    }
    if (!drag.moved) {
      // A previous swipe can still be settling while the finger rests on the map.
      drag.start = angle.value;
      if (active === null) travelTime = 1;
    }
    drag.moved=true;
    blockClick=true;
    const elapsed=e.timeStamp-drag.time;
    if(elapsed>0) drag.speed=mix(drag.speed,(e.clientX-drag.previous)/elapsed,.58);
    drag.time=e.timeStamp;
    drag.previous=e.clientX;
    if(active!==null) {
      if (!lowMotion.matches) {
        angle.velocity=0;
        angle.value=angle.goal=drag.start - clamp(dx/radius,-1,1)*.55;
      }
      return;
    }
    if (Math.abs(dx)>16) drag.rotating=true;
    angle.value=angle.goal=drag.start-dx/radius;
    pitch.value=pitch.goal=clamp(drag.pitch-dy/radius*.65,.43,1.27);
    pitch.velocity=0;
    schedule();
  });
  function release(e) {
    if (!drag || drag.id!==e.pointerId) return;
    const cancelled = e.type!=='pointerup';
    const d=drag;
    drag=null;
    // WebKit can retarget the click to the canvas after a touch on a projected
    // marker. Commit a tap on release, then ignore only the native follow-up.
    const tap = !cancelled && !d.moved && Math.hypot(e.clientX-d.x,e.clientY-d.y)<8;
    if (e.pointerType === 'touch') {
      blockClick=true;
      if (tap && d.control && active===null) {
        angle.goal=d.destination;
        d.control.click();
        return;
      }
    }
    if (active!==null) {
      if (!cancelled && d.moved && Math.abs(e.clientX-d.x)>36) {
        browse(Math.sign(d.x-e.clientX));
      } else {
        angle.goal=d.destination;
        schedule();
      }
      return;
    }
    const speed = !cancelled && e.timeStamp-d.time<80 && !lowMotion.matches ? clamp(-d.speed/radius*1000,-6,6) : 0;
    angle.velocity=speed;
    angle.goal=Math.round((angle.value+speed*.16)/step)*step;
    pitch.goal=clamp(pitch.value,.57,1);
    schedule();
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) listen(portrait, type,release);
  listen(scene, 'click', e=>{if(blockClick && e.detail) e.stopPropagation();},true);
  const observer = new ResizeObserver(measure);
  observer.observe(scene);
  document.fonts.ready.then(measure);
  observePortraitGuides(schedule, signal);
  listen(lowMotion, 'change', schedule);
  listen(document, 'visibilitychange', () => {
    last = 0;
    schedule();
  });
  listen(scene, 'wheel', event => event.stopPropagation());
  const stopWatchingSettings = observeProfileSettings(portrait, open => {
    settingsOpen = open;
    last = 0;
    if (open) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else schedule();
  });
  portrait.inert = arriving;
  measure();

  function destroy() {
    events.abort();
    observer.disconnect();
    stopWatchingSettings();
    cancelAnimationFrame(raf);
    finishWave();
    finish();
    axes.replaceChildren();
    $('.readouts').replaceChildren();
    portrait.classList.remove('detail');
    onDetailChange?.();
    hint.classList.remove('used');
    axes.inert = false;
    detail.inert = back.hidden = true;
    canvas.width = canvas.height = 0;
  }
  return {
    finished, destroy,
    setFormation(value, opacity, immediate = false) {
      // Keep the gesture as an upper bound so a reversal hides the pins immediately.
      function target(a, goal) {
        a.goal = goal;
        if (immediate || lowMotion.matches || goal <= a.value) {
          a.value = goal;
          a.velocity = 0;
        }
      }
      target(relief,value);
      target(controls,opacity);
      drawTime = -Infinity;
      schedule();
    },
  };
}
