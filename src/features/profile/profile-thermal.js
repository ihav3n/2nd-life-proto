import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import Orb from '../../entity/Orb.tsx';
import preset from '../../entity/presets/color-drop-2.json';

function dropSettings(scores) {
  return {
    ...preset.settings,
    size: '100%',
    className: 'portrait-drop',
    duration: 32,
    wobble: 3.2,
    softness: .22,
    chroma: 1.05,
    iridescence: .12,
    aberration: 0,
    rotation: { ...preset.rotation, speed: 2 },
    colors: ['#203ea2', '#ff7863', '#ffcc46', '#00167e'],
    // At 1 the shader switches to a static field. Keep the volume in motion
    // while the six values bend its outline and place the warm regions.
    portrait: { amount: .48, scores, hasData: true },
  };
}

function paintFallback(canvas, points) {
  if (!canvas) return;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = 'screen';
  function cloud(x, y, radius, color) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'transparent');
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  cloud(166, 166, 132, '#183c90');
  for (const { x, y, color } of points) {
    cloud(166 + (x - 152) * .72, 166 + (y - 152) * .72, 72, color);
  }
}

export function mountDrop(host, points) {
  const settings = dropSettings(Float32Array.from(points, point => point.score / 100));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let root;
  let visible = false;
  let fallback = false;

  function sync() {
    if (!visible || document.hidden || getComputedStyle(host).visibility !== 'visible') {
      root?.unmount();
      root = undefined;
      return;
    }
    root ??= createRoot(host);
    if (fallback) {
      root.render(createElement('canvas', {
        width: 332, height: 332, className: 'portrait-static', 'aria-hidden': true,
        style: { display: 'block', width: '100%' },
        ref: canvas => paintFallback(canvas, points),
      }));
    } else {
      root.render(createElement(Orb, { ...settings, paused: reduced.matches }));
    }
  }

  function showFallback() {
    fallback = true;
    sync();
  }

  // Orb removes its canvas if WebGL2 or shader compilation is unavailable.
  const support = new MutationObserver(() => {
    if (root && !fallback && !host.firstElementChild) showFallback();
  });
  support.observe(host, { childList: true });
  host.addEventListener('webglcontextlost', showFallback, true);
  const viewport = new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting;
    sync();
  });
  viewport.observe(host.parentElement);
  const scene = new MutationObserver(sync);
  const shell = host.closest('.space-shell');
  if (shell) scene.observe(shell, { attributes: true, attributeFilter: ['data-live-portrait'] });
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);

  return () => {
    viewport.disconnect();
    scene.disconnect();
    support.disconnect();
    host.removeEventListener('webglcontextlost', showFallback, true);
    reduced.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    root?.unmount();
  };
}
