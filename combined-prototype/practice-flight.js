const duration = 1350;
const bendStart = 2.35;
const bendRadius = 3.65;
const bendAngle = .94;
const bendEnd = bendStart + bendRadius * bendAngle;
const landing = 7.55;
const subjectDistance = 3.45;
const halfWidth = 1.4;
const ceiling = 2.65;
const eyeHeight = 1.2;
const near = .12;

function smooth(start, end, value) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function route(distance) {
  if (distance <= bendStart) return { x: 0, z: distance, angle: 0 };
  const angle = Math.min(bendAngle, (distance - bendStart) / bendRadius);
  const tail = Math.max(0, distance - bendEnd);
  return {
    x: bendRadius * (1 - Math.cos(angle)) + tail * Math.sin(angle),
    z: bendStart + bendRadius * Math.sin(angle) + tail * Math.cos(angle),
    angle,
  };
}

function point(distance, side, y) {
  const { x, z, angle } = route(distance);
  return [x + side * Math.cos(angle), y, z - side * Math.sin(angle)];
}

function makePassage() {
  const faces = [];
  const face = (corners, light, seam = 0) => faces.push({ corners, light, seam });
  const slab = (a, b, left, right, y, light, seam) => face([
    point(a, left, y), point(a, right, y), point(b, right, y), point(b, left, y),
  ], light, seam);
  for (let i = 0; i < 15; i += 1) {
    const a = -.7 + i * .51;
    const b = a + .51;
    slab(a, b, -halfWidth, halfWidth, 0, 8);
    slab(a, b, -halfWidth, halfWidth, ceiling, 5);
    for (const side of [-1, 1]) {
      const edge = side * halfWidth;
      face([
        point(a, edge, 0), point(b, edge, 0), point(b, edge, ceiling), point(a, edge, ceiling),
      ], side < 0 ? 12 : 17);
      slab(a, b, edge - .045, edge + .045, .004, side < 0 ? 23 : 34);
    }
  }

  // Recessed thresholds give the eye fixed foreground edges as the camera turns.
  for (const distance of [1.8, 4.45, 6.8]) {
    for (const side of [-1, 1]) {
      face([
        point(distance, side * halfWidth, 0), point(distance, side * 1.23, 0),
        point(distance, side * 1.23, ceiling), point(distance, side * halfWidth, ceiling),
      ], side < 0 ? 23 : 32, 38);
    }
    face([
      point(distance, -halfWidth, 2.44), point(distance, halfWidth, 2.44),
      point(distance, halfWidth, ceiling), point(distance, -halfWidth, ceiling),
    ], 15, 25);
  }
  return faces;
}

function clipNear(corners) {
  const visible = [];
  for (let i = 0; i < corners.length; i += 1) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const aInFront = a[2] >= near;
    if (aInFront) visible.push(a);
    if (aInFront !== (b[2] >= near)) {
      const t = (near - a[2]) / (b[2] - a[2]);
      visible.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]);
    }
  }
  return visible;
}

export function playPracticeFlight(presence, onLand) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context || !presence) return null;

  const faces = makePassage();
  const originalTransform = presence.style.transform;
  const originalOpacity = presence.style.opacity;
  canvas.className = 'practice-flight';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);

  let width = 0;
  let height = 0;
  let focal, horizon, destination, subject;
  let frame = 0;
  const cleanup = () => {
    cancelAnimationFrame(frame);
    canvas.remove();
    presence.style.transform = originalTransform;
    presence.style.opacity = originalOpacity;
  };

  function measure() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const resolution = Math.min(devicePixelRatio || 1, 1.4);
    canvas.width = Math.round(width * resolution);
    canvas.height = Math.round(height * resolution);
    context.setTransform(resolution, 0, 0, resolution, 0, 0);
    focal = Math.max(height * .54, width * .47);
    horizon = height * .47;
    presence.style.transform = originalTransform;
    const rect = presence.getBoundingClientRect();
    destination = [rect.left + rect.width / 2, rect.top + rect.height / 2];
    const horizontal = (destination[0] - width / 2) * subjectDistance / focal;
    const vertical = eyeHeight - (destination[1] - horizon) * subjectDistance / focal;
    subject = point(landing + subjectDistance, horizontal, vertical);
  }

  function render(time) {
    if (width !== canvas.clientWidth || height !== canvas.clientHeight) measure();
    const distance = landing * smooth(0, 1, time);
    const { x, z } = route(distance);
    const look = route(distance + .35);
    const yaw = Math.atan2(look.x - x, look.z - z);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const cameraSpace = ([wx, wy, wz]) => [
      (wx - x) * cos - (wz - z) * sin,
      wy - eyeHeight,
      (wx - x) * sin + (wz - z) * cos,
    ];
    const project = ([px, py, pz]) => [width / 2 + px * focal / pz, horizon - py * focal / pz];
    context.clearRect(0, 0, width, height);

    const ambient = smooth(.02, .23, time);
    const roomOpens = 1 - smooth(.72, .95, time);
    context.globalAlpha = roomOpens;
    const visible = faces.map(({ corners, light, seam }) => {
      const clipped = clipNear(corners.map(cameraSpace));
      const depth = clipped.reduce((sum, vertex) => sum + vertex[2], 0) / (clipped.length || 1);
      return { points: clipped.map(project), depth, light, seam };
    }).filter(({ points }) => points.length >= 3).sort((a, b) => b.depth - a.depth);

    for (const { points, depth, light, seam } of visible) {
      const illumination = ambient * (.26 + .74 * (1 - smooth(1.1, 8, depth)));
      const gray = (level) => Math.round(level * illumination);
      context.beginPath();
      context.moveTo(...points[0]);
      for (let i = 1; i < points.length; i += 1) context.lineTo(...points[i]);
      context.closePath();
      context.fillStyle = `rgb(${gray(light)} ${gray(light)} ${gray(light)})`;
      context.fill();
      if (seam) {
        context.lineWidth = 1;
        context.strokeStyle = `rgb(${gray(seam)} ${gray(seam)} ${gray(seam)})`;
        context.stroke();
      }
    }

    const target = cameraSpace(subject);
    const [left, top] = project(target);
    presence.style.opacity = smooth(.27, .7, time).toFixed(3);
    presence.style.transform = `translate(-50%, -50%) translate(${left - destination[0]}px, ${top - destination[1]}px) scale(${subjectDistance / target[2]})`;
  }

  try {
    measure();
    render(0);
  } catch {
    cleanup();
    return null;
  }
  const start = performance.now();
  const tick = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    try { render(progress); } catch { onLand(); return; }
    if (progress < 1) frame = requestAnimationFrame(tick);
    else onLand();
  };
  frame = requestAnimationFrame(tick);
  return { cleanup, duration };
}
