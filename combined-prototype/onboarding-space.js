import { toCameraSpace } from './onboarding-camera.js';
import { createOnboardingLight } from './onboarding-light.js';

const palette = [
  { dust: '#898b94', light: [232, 231, 230] },
  { dust: '#a291ce', light: [181, 164, 246] },
  { dust: '#71b3c9', light: [126, 212, 233] },
  { dust: '#cb9c87', light: [248, 177, 134] },
];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function makeRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function buildField(width, height, perspective) {
  const random = makeRandom(28117);
  return Array.from({ length: 2200 }, () => {
    const angle = random() * Math.PI * 2;
    const radius = random() ** (random() < .37 ? .88 : .5);
    const distance = random();
    const light = random();
    return {
      x: Math.cos(angle) * width * 3.05 * radius,
      y: Math.sin(angle) * height * 2.55 * radius,
      z: (3.6 - distance * 10.8) * perspective,
      drift: 18 + random() * 44,
      wander: random() * 7,
      size: .85 + random() ** 2 * 3.3,
      light,
      tint: random() < .87 ? 0 : 1 + Math.floor(random() * 3),
      glint: light > .91 && distance < .76,
      facet: light > .976 && distance < .34,
    };
  });
}

function makeTrail(tint) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 36;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  const image = context.createImageData(canvas.width, canvas.height);
  for (let x = 0; x < canvas.width; x += 1) {
    const length = x / (canvas.width - 1);
    const head = length ** 1.85 * Math.min(1, (1 - length) * 9);
    const taper = .22 + length * .65;
    for (let y = 0; y < canvas.height; y += 1) {
      const cross = (y / (canvas.height - 1) * 2 - 1) / taper;
      const core = Math.exp(-((cross / .19) ** 2));
      const glow = Math.exp(-((cross / .57) ** 2));
      const i = (y * canvas.width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        image.data[i + channel] = tint[channel] + (255 - tint[channel]) * core * .65;
      }
      const alpha = core * .68 + glow * .32;
      image.data[i + 3] = alpha * head * 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function makeFacet(tint) {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  const color = tint.join(' ');
  const halo = context.createRadialGradient(24, 24, 2, 24, 24, 24);
  halo.addColorStop(0, `rgb(${color} / .38)`);
  halo.addColorStop(1, 'transparent');
  context.fillStyle = halo;
  context.fillRect(0, 0, 48, 48);

  const glass = context.createLinearGradient(12, 33, 36, 15);
  glass.addColorStop(0, 'transparent');
  glass.addColorStop(.46, `rgb(${color} / .55)`);
  glass.addColorStop(.70, 'rgb(235 244 255 / .96)');
  glass.addColorStop(1, `rgb(${color} / .25)`);
  context.fillStyle = glass;
  context.beginPath();
  context.moveTo(10, 31);
  context.lineTo(26, 11);
  context.lineTo(39, 21);
  context.lineTo(22, 35);
  context.closePath();
  context.fill();
  return canvas;
}

function makeSoftGlint() {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  const blur = context.createRadialGradient(24, 24, 0, 24, 24, 24);
  blur.addColorStop(0, 'rgb(236 225 255 / .8)');
  blur.addColorStop(.28, 'rgb(199 175 245 / .32)');
  blur.addColorStop(1, 'rgb(166 142 239 / 0)');
  context.fillStyle = blur;
  context.fillRect(0, 0, 48, 48);
  return canvas;
}

function createLayer(mark) {
  const canvas = document.createElement('canvas');
  canvas.className = `onboarding-space onboarding-space--${mark}`;
  canvas.setAttribute('aria-hidden', 'true');
  return { canvas, context: canvas.getContext('2d') };
}

function drawTrail(context, texture, x, y, dx, dy, length, spread, light) {
  const extension = clamp(length, 2, 17);
  context.save();
  context.translate(x, y);
  context.rotate(Math.atan2(dy, dx));
  context.globalAlpha = light;
  context.drawImage(texture, -extension, -spread / 2, extension * 1.1, spread);
  context.restore();
}

function drawFacet(context, texture, x, y, size, angle, light) {
  if (light < .015) return;
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.globalAlpha = light;
  context.drawImage(texture, -size / 2, -size / 2, size, size);
  context.restore();
}

export function mountOnboardingSpace(screen, stage, reduceMotion) {
  const far = createLayer('far');
  const near = createLayer('near');
  screen.prepend(far.canvas);
  stage.after(near.canvas);
  let geometry;
  let field;
  let textures;
  let facetTextures;
  let softGlint;
  let drawLight;
  let view;
  let shutter;
  let frame = 0;
  let lastFrame = 0;
  let started = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
    shutter = undefined;
    if (!geometry) return;
    for (const { context } of [far, near]) context?.clearRect(0, 0, geometry.width, geometry.height);
  }

  function resize({ width, height, originY, perspective }) {
    stop();
    const resolution = Math.min(1.4, window.devicePixelRatio || 1);
    for (const { canvas, context } of [far, near]) {
      canvas.width = Math.round(width * resolution);
      canvas.height = Math.round(height * resolution);
      context?.setTransform(resolution, 0, 0, resolution, 0, 0);
    }
    geometry = { width, height, originY, perspective };
    field = buildField(width, height, perspective);
  }

  function draw(now) {
    frame = 0;
    if (screen.hidden || reduceMotion.matches) return stop();
    const { camera, amount, verticalShift } = view;
    const { width, height, originY, perspective } = geometry;
    if (!started) started = now;
    if (!shutter) shutter = { ...camera, verticalShift };
    const motion = clamp(
      Math.hypot(camera.x - shutter.x, camera.y - shutter.y, camera.z - shutter.z) / perspective * 2.15
      + Math.abs(camera.yaw - shutter.yaw) * 1.5, 0, 1,
    );
    const elapsed = lastFrame ? now - lastFrame : 16;
    if (motion < .02 && elapsed < 31 && lastFrame) {
      frame = requestAnimationFrame(draw);
      return;
    }
    lastFrame = now;
    if (!textures) {
      textures = palette.map(({ light }) => makeTrail(light));
      drawLight = createOnboardingLight();
      facetTextures = palette.map(({ light }) => makeFacet(light));
      softGlint = makeSoftGlint();
    }

    const headTime = (now - started) / 1000;
    const exposure = .10 + motion * .045;
    const originX = width / 2;
    const clip = perspective * .19;
    const cycle = perspective * 10.8;
    const farEdge = perspective * -7.2;
    const dust = palette.map(() => [new Path2D(), new Path2D()]);
    far.context.clearRect(0, 0, width, height);
    near.context.clearRect(0, 0, width, height);
    far.context.globalCompositeOperation = 'lighter';
    near.context.globalCompositeOperation = 'lighter';

    drawLight?.(far.context, near.context, geometry, camera, verticalShift, headTime, amount ** .76);

    for (const particle of field) {
      const phase = (particle.z - farEdge + headTime * particle.drift) % cycle;
      const seamFade = Math.min(1, phase / (perspective * .42), (cycle - phase) / (perspective * .42));
      const sway = Math.sin(headTime * .35 + particle.wander) * 24;
      const point = { x: particle.x + sway, y: particle.y, z: farEdge + phase };
      const head = toCameraSpace(point, camera);
      if (head.depth < clip) continue;
      const scale = perspective / head.depth;
      const x = originX + head.x * scale;
      const y = originY + (head.y + verticalShift) * scale;
      if (x < -25 || x > width + 25 || y < -25 || y > height + 25) continue;

      const presence = clamp((head.depth - clip) / (perspective * .34), 0, 1) * seamFade;
      if (presence < .05) continue;

      const tail = toCameraSpace({ ...point, z: point.z - particle.drift * exposure }, shutter);
      const tailScale = perspective / Math.max(clip, tail.depth);
      const dx = x - originX - tail.x * tailScale;
      const dy = y - originY - (tail.y + shutter.verticalShift) * tailScale;
      const length = Math.hypot(dx, dy);
      const size = clamp(particle.size * scale, .68, 3);
      const color = particle.tint;

      if (particle.facet) {
        const closer = clamp((view.targetDepth - head.depth - perspective * .16) / (perspective * .62), 0, 1);
        const layer = closer * motion;
        const angle = particle.wander + headTime * .22 + camera.yaw;
        const scaleUp = particle.light > .956 ? 1 + closer * .74 : 1;
        const width = clamp(size * 4.9 * scaleUp, 3.3, 23.5);
        const shine = (.06 + amount * .25 + motion * .24) * presence;
        drawFacet(far.context, facetTextures[color], x, y, width, angle, shine * (1 - layer * .67));
        if (layer > .025) drawFacet(near.context, softGlint, x, y, width * (1.32 + closer * .43), 0, shine * layer * .66);
      }

      if (particle.glint && length > 2.1) {
        const nearMix = clamp((view.targetDepth - head.depth - perspective * .24) / (perspective * .59), 0, 1);
        const strength = (.14 + amount * .29 + motion * .26) * presence;
        const layer = nearMix * motion * (.38 + amount * .62);
        const spread = clamp(size * (4.2 + motion * 2.4), 4, 18);
        const streak = length * .55;
        drawTrail(far.context, textures[color], x, y, dx, dy, streak, spread, strength * (1 - layer * .66));
        if (layer > .025) drawTrail(near.context, textures[color], x, y, dx, dy, streak * 1.1, spread * 1.15, strength * layer * .72);
      } else {
        const path = dust[color][particle.light * presence > .49 ? 1 : 0];
        if (length > 1.3) {
          const fraction = Math.min(.20, 6 / length) * presence;
          path.moveTo(x - dx * fraction, y - dy * fraction);
          path.lineTo(x, y);
        } else {
          const half = size * presence / 2;
          path.moveTo(x - half, y);
          path.lineTo(x + half, y);
        }
      }
    }

    far.context.lineCap = 'round';
    far.context.lineWidth = .67 + motion * .22;
    dust.forEach((paths, index) => {
      far.context.strokeStyle = palette[index].dust;
      paths.forEach((path, level) => {
        far.context.globalAlpha = (.19 + amount * .22 + motion * .09) * (level ? .64 : .31);
        far.context.stroke(path);
      });
    });

    // The earlier camera pose models a short exposure, including turns as well as forward motion.
    const catchUp = 1 - Math.exp(-Math.min(elapsed, 48) / 112);
    for (const key of ['x', 'y', 'z', 'yaw']) shutter[key] += (camera[key] - shutter[key]) * catchUp;
    shutter.verticalShift += (verticalShift - shutter.verticalShift) * catchUp;
    shutter.sin = Math.sin(shutter.yaw);
    shutter.cos = Math.cos(shutter.yaw);
    frame = requestAnimationFrame(draw);
  }

  function paint(camera, amount, verticalShift, targetDepth) {
    if (!far.context || !near.context || !geometry || reduceMotion.matches) return;
    view = { camera, amount, verticalShift, targetDepth };
    if (!frame) frame = requestAnimationFrame(draw);
  }

  return { resize, paint };
}
