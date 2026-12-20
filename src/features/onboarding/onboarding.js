import { cubicBezier } from '../../shared/cubic-bezier.js';
import { createCardCarousel } from '../../shared/card-carousel.js';
import { inspectDrop, motionTime } from '../../preview/preview-tuning.js';
import { clamp, ease, mix } from './motion/math.js';
import { exchangeDuration } from './motion/duet.js';
import { createIntroRenderer } from './motion/renderer.js';

const commitDistance = .22;
const durations = [710, 720, 940, 1360];
const curve = [.30, .06, .23, 1];
const editorialEase = cubicBezier(...curve);
const editorialEasing = `cubic-bezier(${curve.join(',')})`;
const ambientFrameMs = 1000 / 30;

export function mountOnboarding({ onComplete }) {
  const screen = document.getElementById('onboarding');
  const stage = screen.querySelector('.onboarding-stage');
  const track = document.getElementById('onboarding-track');
  const visual = screen.querySelector('.onboarding-visual');
  const story = track.querySelector('.onboarding-story');
  const cards = [...track.querySelectorAll('.onboarding-card')];
  const last = cards.length - 1;
  const nextButton = document.getElementById('onboarding-next');
  const progress = document.getElementById('onboarding-position');
  const segments = progress.querySelectorAll('.progress-track span');
  const quizOffer = document.getElementById('quiz-offer');
  const quizCard = document.getElementById('quiz-offer-card');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;
  let palettes;
  inspectDrop(settings => {
    palettes = settings.palettes;
    renderer?.setPalettes(palettes);
    if (renderer) requestDraw();
  });
  let position = 0;
  let fullScale = 1;
  let frame = 0;
  let previous = 0;
  let lastDraw = 0;
  let lastPosition;
  let clock = 0;
  let duetTime = 0;
  let bubbleTime = 0;
  let offerProgress = 0;
  let swipeStart;

  function select(index) {
    screen.dataset.step = String(index);
    nextButton.textContent = index === last ? 'Составить профиль' : 'Дальше';
    progress.setAttribute('aria-valuenow', String(index + 1));
    cards.forEach((card, order) => {
      segments[order].toggleAttribute('data-reached', order <= index);
      card.classList.toggle('is-current', order === index);
      card.setAttribute('aria-hidden', String(order !== index));
    });
  }

  function requestDraw() {
    if (renderer && !frame && !document.hidden && !screen.hidden) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    if (!renderer || screen.hidden || document.hidden) return;
    const reduced = reduceMotion.matches;
    const dt = previous && !reduced ? Math.min(80, now - previous) / 1000 : 0;
    previous = now;
    clock += dt;
    bubbleTime = position > 1 && position < 3 ? bubbleTime + dt : 0;
    // Start each exchange after the swipe has settled.
    if (position <= 2) duetTime = 0;
    if (position === 3 && !track.classList.contains('is-dragging')) duetTime += dt;

    // Keep swipes responsive while limiting the background shader to 30 fps.
    if (!reduced && position === lastPosition && now - lastDraw < ambientFrameMs - dt * 500) {
      requestDraw();
      return;
    }
    lastDraw = now;
    lastPosition = position;
    const scene = renderer.draw(position, reduced ? exchangeDuration : duetTime,
      reduced ? 0 : clock, reduced ? 0 : bubbleTime, fullScale);
    const intro = reduced ? 1 : editorialEase(clamp(clock / .86));
    const exit = position - last;
    if (intro < 1 || story.style.opacity !== '1') story.style.opacity = String(ease(.12, .85, intro));
    // Match the opening drop to the scale of the Practice hero. Blend to
    // full size as the artwork transforms into the next illustration.
    const heroScale = .78 + .22 * ease(0, 1, position);
    const scale = scene.scale * heroScale * (.84 + .16 * intro - .17 * ease(.24, 1, exit));
    const betweenCards = !reduced && position < 3 ? position % 1 : 0;
    const turn = Math.sin(2 * Math.PI * betweenCards);
    const retreat = Math.sin(Math.PI * betweenCards);
    renderer.canvas.style.transform = `perspective(760px) rotateY(${7 * turn}deg) scale(${scale * (1 - .07 * retreat)})`;
    renderer.canvas.style.opacity = String(ease(0, .76, intro) * (1 - ease(.28, .92, exit)));
    screen.toggleAttribute('data-inside', scene.depth > .51);
    if (!reduced) requestDraw();
  }

  function measure() {
    if (!renderer || screen.hidden) return;
    const box = visual.getBoundingClientRect();
    if (!box.width) return;
    const outer = screen.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    // Zoom from the actual artwork center, including safe-area offsets.
    fullScale = 2.55 * Math.max(x - outer.left, outer.right - x, y - outer.top, outer.bottom - y) / box.width;
    renderer.resize();
    requestDraw();
  }

  const observer = new ResizeObserver(measure);
  function resume() {
    if (!renderer) {
      const canvas = document.createElement('canvas');
      canvas.id = 'onboarding-entity';
      visual.append(canvas);
      renderer = createIntroRenderer(canvas, palettes);
      observer.observe(stage);
      observer.observe(visual);
    }
    previous = lastDraw = 0;
    lastPosition = undefined;
    measure();
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    observer.disconnect();
    if (renderer) {
      renderer.destroy();
      renderer.canvas.remove();
      renderer = undefined;
    }
  }

  function paint(index, phase) {
    position = clamp(index + phase + offerProgress, 0, last + 1);
    const exit = position - last;
    cards.forEach((card, order) => {
      const opacity = order === last
        ? ease(last - .4, last - .04, position) * (1 - ease(.04, .32, exit))
        : 1 - ease(.04, .55, Math.abs(position - order));
      card.style.opacity = String(opacity);
      card.style.visibility = opacity > .001 ? 'visible' : 'hidden';
      const offset = reduceMotion.matches ? 0 : clamp(order - position, -1, 1);
      card.style.transform = offset ? `translate3d(${offset * 36}px, ${Math.abs(offset) * 8}px, 0)` : '';
      segments[order].style.setProperty('--progress', clamp(position + 1 - order));
    });
    progress.style.opacity = String(1 - ease(0, .5, exit));
    nextButton.style.opacity = String(1 - ease(.2, .61, exit));
    if (screen.dataset.view === 'quiz-travel') {
      quizCard.style.opacity = String(ease(.26, .84, exit));
      quizOffer.style.setProperty('--offer-controls-opacity', ease(.58, 1, exit));
    }
    requestDraw();
  }

  const stride = () => stage.clientWidth * .88;
  const carousel = createCardCarousel({
    stage,
    keyboardTarget: track,
    glideEasing: () => editorialEase,
    glideDuration: (from, to) => motionTime('intro', durations[Math.min(from, to)] ?? 830),
    getCount: () => cards.length,
    getWidth: stride,
    paint,
    onChange: select,
    onMovingChange: moving => track.classList.toggle('is-dragging', moving),
    onTap() {
      if (position === 3 && duetTime >= exchangeDuration) duetTime = 0;
    },
    commitDistance,
    lockAxis: true,
    wheel: true,
  });

  // Carry the last edge drag into the real quiz before the carousel springs back.
  stage.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0 && carousel.getIndex() === last) {
      swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  });
  stage.addEventListener('pointerup', event => {
    if (swipeStart?.id !== event.pointerId || !stage.hasPointerCapture(event.pointerId)) return;
    const dx = swipeStart.x - event.clientX;
    const dy = swipeStart.y - event.clientY;
    swipeStart = null;
    if (dx < stride() * commitDistance || dx <= Math.abs(dy)) return;
    offerProgress = Math.max(0, position - last);
    carousel.cancel();
    onComplete();
  }, true);
  stage.addEventListener('lostpointercapture', () => { swipeStart = null; });

  nextButton.addEventListener('click', () => {
    if (screen.hidden || stage.inert) return;
    if (carousel.getIndex() < last) carousel.moveBy(1, { deliberate: true });
    else if (!track.classList.contains('is-dragging')) onComplete();
  });
  document.addEventListener('visibilitychange', () => {
    previous = 0;
    requestDraw();
  });
  reduceMotion.addEventListener('change', requestDraw);

  function revealOffer(travel) {
    const reveal = (element, delay, distance, scale = 1) => element.animate([
      { opacity: 0, transform: `translateY(${distance}px) scale(${scale})` },
      { opacity: 1, transform: 'none' },
    ], { delay, duration: motionTime('intro', 820), easing: editorialEasing, fill: 'backwards' });
    return [
      reveal(quizCard.querySelector('.quiz-chart'), travel * .32, 0, .81),
      reveal(quizCard.querySelector('h1'), travel * .48, 14),
      reveal(quizCard.querySelector('p'), travel * .56, 12),
      reveal(quizOffer.querySelector('.intro-footer'), travel * .64, 12),
    ];
  }

  async function slideOffer(to) {
    const from = offerProgress;
    screen.dataset.view = 'quiz-travel';
    carousel.cancel();
    if (!reduceMotion.matches) {
      const start = performance.now();
      const duration = motionTime('intro', 1340) * Math.abs(to - from);
      const reveal = to ? revealOffer(duration) : [];
      await new Promise(resolve => {
        function tick(now) {
          const t = duration ? clamp((now - start) / duration) : 1;
          offerProgress = mix(from, to, editorialEase(t));
          carousel.repaint();
          if (t < 1) requestAnimationFrame(tick);
          else resolve();
        }
        requestAnimationFrame(tick);
      });
      await Promise.allSettled(reveal.map(animation => animation.finished));
    }
    offerProgress = to;
    carousel.repaint();
    screen.dataset.view = to ? 'quiz' : 'focus';
    quizCard.style.removeProperty('opacity');
    quizOffer.style.removeProperty('--offer-controls-opacity');
  }

  return {
    async turnToOffer() {
      stage.inert = nextButton.inert = true;
      await slideOffer(1);
      stop();
    },
    async returnFromOffer() {
      resume();
      await slideOffer(0);
      stage.inert = nextButton.inert = false;
      nextButton.focus({ preventScroll: true });
    },
    reset() {
      stop();
      offerProgress = 0;
      stage.inert = nextButton.inert = false;
      carousel.cancel();
    },
    show(step = 0) {
      screen.dataset.view = 'focus';
      offerProgress = clock = duetTime = bubbleTime = 0;
      stage.inert = nextButton.inert = false;
      story.style.opacity = reduceMotion.matches ? '1' : '0';
      resume();
      carousel.reset(step);
      select(step);
    },
  };
}
