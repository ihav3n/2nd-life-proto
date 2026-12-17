import { cameraEasing, motionTime } from '../preview/preview-tuning.js';

export function revealSpaceElements(elements, { delay = 0, duration = 320, stagger = 55, distance = 8 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return [];
  return [...elements].filter((element) => element?.getClientRects().length).map((element, index) => (
    element.animate([
      { opacity: 0, translate: `0 ${distance}px` },
      { opacity: getComputedStyle(element).opacity, translate: 'none' },
    ], { delay: delay + index * stagger, duration, easing: 'cubic-bezier(.22,.85,.25,1)', fill: 'backwards' })
  ));
}

export function createArtworkStage(layer, material) {
  const bridge = document.createElement('span');
  bridge.className = 'mode-portrait-bridge';
  layer.append(bridge);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let motion;
  let flightTarget;
  let anchor;
  let showingOrb = false;
  material.hidden = true;

  function capture(artwork) {
    const from = artwork || (!material.hidden ? material : null);
    if (!from) return null;
    const rect = from.getBoundingClientRect();
    return rect.width ? { rect, opacity: Number(getComputedStyle(from).opacity) } : null;
  }

  let geometry;
  function pose(rect) {
    geometry ??= { frame: layer.getBoundingClientRect(), baseWidth: material.offsetWidth };
    const { frame, baseWidth } = geometry;
    const x = rect.left - frame.left + (rect.width - baseWidth) / 2;
    const y = rect.top - frame.top + (rect.height - baseWidth) / 2;
    return `translate3d(${x}px, ${y}px, 0) scale(${rect.width / baseWidth})`;
  }

  function stop() {
    motion?.();
    motion = undefined;
  }

  function anchorOpacity() {
    return Number(getComputedStyle(anchor).opacity);
  }

  function sync(animate = false, resizedAnchor) {
    if (!showingOrb || !anchor?.offsetWidth || (motion && resizedAnchor !== anchor)) return;
    const rect = anchor.getBoundingClientRect();
    const transform = pose(rect);
    // The keyboard can change the destination before the opening flight lands.
    // Start the remaining movement at the current rendered position.
    if (motion) {
      if (transform !== flightTarget) show(anchor, { duration: motionTime('modes', 260) });
      return;
    }
    const opacity = String(anchorOpacity());
    if (animate && (transform !== material.style.transform || opacity !== material.style.opacity)) {
      show(anchor, { duration: motionTime('modes', 280) });
    } else {
      material.style.transform = transform;
      material.style.opacity = opacity;
    }
  }

  new ResizeObserver(() => {
    geometry = null;
    sync();
  }).observe(layer);

  function show(nextAnchor, { from, sourceArtwork, grid, immersion = false, landing = false, animate = true, duration = motionTime('modes', immersion ? 700 : 610) } = {}) {
    const starting = from ?? capture();
    stop();
    anchor = nextAnchor;
    showingOrb = Boolean(anchor);
    const rect = anchor?.getBoundingClientRect();
    const destinationOpacity = showingOrb ? anchorOpacity() : 0;
    material.style.opacity = String(destinationOpacity);
    if (!rect?.width) {
      if (starting?.opacity && animate && !reducedMotion.matches) {
        const fade = material.animate([{ opacity: starting.opacity }, { opacity: 0 }], { duration: 180 });
        const cancel = () => fade.cancel();
        motion = cancel;
        fade.finished.then(() => {
          if (motion !== cancel) return;
          material.hidden = true;
          motion = undefined;
        }, () => {});
      } else {
        material.hidden = true;
      }
      return;
    }

    material.hidden = false;
    const finalPose = pose(rect);
    flightTarget = finalPose;
    material.style.transform = finalPose;
    if (!animate || reducedMotion.matches) {
      material.hidden = !showingOrb;
      return;
    }

    const easing = cameraEasing(immersion ? 'cubic-bezier(.16,.76,.32,1)'
      : getComputedStyle(layer).getPropertyValue('--drop-flight-ease').trim());
    const initialPose = starting ? pose(starting.rect) : finalPose + (landing ? ' scale(.55)' : ' scale(.88)');
    const frames = [{ transform: initialPose }];
    if (landing) frames.push({ transform: finalPose + ' scale(1.055)', offset: .74 });
    frames.push({ transform: finalPose });
    const move = material.animate(frames, { duration, easing, fill: 'both' });
    const sceneFade = sourceArtwork ? null : material.animate([
      { opacity: starting?.opacity ?? 0 }, { opacity: destinationOpacity },
    ], { duration, easing, fill: 'both' });
    const animations = sceneFade ? [move, sceneFade] : [move];

    let restoreSource;
    if (sourceArtwork) {
      const holder = sourceArtwork.parentElement;
      bridge.append(sourceArtwork);
      const blend = { duration: landing ? duration * .72 : duration, easing, fill: 'both' };
      animations.push(
        bridge.animate(frames, { duration, easing, fill: 'both' }),
        bridge.animate([{ opacity: 1 }, { opacity: 0 }], blend),
        material.animate([{ opacity: 0 }, { opacity: destinationOpacity }], blend),
      );
      const axes = sourceArtwork.querySelector('svg');
      if (landing && axes) {
        animations.push(axes.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: duration * .32, easing: 'ease-out', fill: 'both',
        }));
      }
      restoreSource = () => holder?.append(sourceArtwork);
    }
    if (grid && starting) {
      const x = starting.rect.left - rect.left + (starting.rect.width - rect.width) / 2;
      const y = starting.rect.top - rect.top + (starting.rect.height - rect.height) / 2;
      animations.push(grid.animate([
        { transform: `translate(${x}px, ${y}px) scale(${starting.rect.width / rect.width})` },
        { transform: 'none' },
      ], { duration, easing, fill: 'both' }));
    }

    const cancel = () => {
      animations.forEach((animation) => animation.cancel());
      restoreSource?.();
    };
    motion = cancel;
    move.finished.then(() => {
      if (motion !== cancel) return;
      motion = undefined;
      cancel();
      material.hidden = !showingOrb;
      sync();
    }, () => {});
  }

  function follow(rect, opacity = 1) {
    if (!rect?.width) return;
    stop();
    anchor = null;
    showingOrb = true;
    material.hidden = false;
    material.style.transform = pose(rect);
    material.style.opacity = String(opacity);
  }

  return {
    capture, show, sync, follow,
    isFlying: () => Boolean(motion),
    isOrbVisible: () => !material.hidden && Number(getComputedStyle(material).opacity) > .05,
  };
}
