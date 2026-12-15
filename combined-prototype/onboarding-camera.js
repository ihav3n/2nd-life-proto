const arcStep = .23;
const mix = (start, end, amount) => start + (end - start) * amount;
export const CAMERA_GLIDE_DURATION = 1680;

export function toCameraSpace(point, camera) {
  const x = point.x - camera.x;
  const z = point.z - camera.z;
  return {
    x: x * camera.cos - z * camera.sin,
    y: point.y - camera.y,
    depth: -(x * camera.sin + z * camera.cos),
  };
}

export function createOnboardingScene({
  count, viewportWidth, cardWidth, cardHeight, perspective, overviewCenterY,
  closeDepth = perspective * .9,
}) {
  const middle = (count - 1) / 2;
  const radius = cardWidth * 1.08 / arcStep;

  function locate(position) {
    const offset = position - middle;
    const angle = offset * arcStep;
    const arch = Math.min(1, Math.abs(offset / middle));
    return {
      x: radius * Math.sin(angle),
      y: cardHeight * (.63 * arch ** 1.3 - .27),
      z: radius * (1 - Math.cos(angle)),
      yaw: -angle,
    };
  }

  const cards = Array.from({ length: count }, (_, index) => locate(index));
  const edge = cards.at(-1);
  const overviewDepth = edge.z + perspective * (edge.x * 2 + cardWidth * 1.16) / (viewportWidth - 28);
  const panoramaCorners = cards.flatMap(({ y, z, yaw }) => [-1, 1].map((side) => ({
    y,
    scale: perspective / (overviewDepth - z + Math.sin(yaw) * side * cardWidth / 2),
  })));

  // Align the projected outline of all cards, including the nearer lower edges of the arch.
  let low = -2 * cardHeight;
  let high = 2 * cardHeight;
  for (let pass = 0; pass < 16; pass += 1) {
    const center = (low + high) / 2;
    const top = Math.min(...panoramaCorners.map(({ y, scale }) => (y - center - cardHeight / 2) * scale));
    const bottom = Math.max(...panoramaCorners.map(({ y, scale }) => (y - center + cardHeight / 2) * scale));
    if ((top + bottom) / 2 > overviewCenterY) low = center;
    else high = center;
  }
  const overviewY = (low + high) / 2;

  return {
    camera(position, overview, withdrawal) {
      const focus = locate(position);
      const phase = position - Math.floor(position);
      // A full step is a single retreat and approach. The spring and the finger share this path.
      const retreat = withdrawal ?? Math.sin(Math.PI * phase) ** 2;
      const focusDepth = closeDepth + perspective * .94 * retreat;
      const approach = 1 - overview;
      const fromZ = overviewDepth - focus.z;
      const startAngle = Math.atan2(-focus.x, fromZ);
      const orbitOffset = Math.sign(focus.yaw) * .16 * Math.sin(Math.PI * approach) ** 2;
      const orbitAngle = mix(startAngle, focus.yaw, approach) + orbitOffset;
      const depth = mix(Math.hypot(focus.x, fromZ), focusDepth, approach);
      const yaw = orbitAngle * (1 - overview ** 3);
      return {
        x: focus.x + Math.sin(orbitAngle) * depth,
        y: mix(overviewY, focus.y, approach),
        z: focus.z + Math.cos(orbitAngle) * depth,
        depth,
        sharedSpace: mix(retreat, 1, overview),
        sin: Math.sin(yaw),
        cos: Math.cos(yaw),
        yaw,
      };
    },
    project(index, camera) {
      const card = cards[index] ?? locate(index);
      const { x, y, depth } = toCameraSpace(card, camera);
      return {
        x,
        y,
        z: perspective - Math.max(depth, perspective * .3),
        yaw: (card.yaw - camera.yaw) * 180 / Math.PI,
        depth,
      };
    },
  };
}
