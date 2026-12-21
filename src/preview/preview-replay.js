import { isTestFrame } from './preview-environment.js';
import { standReplays } from './preview-tuning.js';

export function selectedReplay() {
  if (!isTestFrame()) return '';
  const id = new URLSearchParams(location.search).get('replay');
  return standReplays.some(item => item.id === id) ? id : '';
}

const nextPaint = () => new Promise(resolve => requestAnimationFrame(resolve));

async function waitFor(test, signal) {
  const finish = performance.now() + 24000;
  while (!signal.aborted && performance.now() < finish) {
    if (test()) return true;
    await nextPaint();
  }
  return false;
}

export async function playStandReplay(replay, spaces) {
  const shell = document.getElementById('space-shell');
  const query = selector => shell.querySelector(selector);
  const control = new AbortController();
  const { signal } = control;
  const interrupt = event => { if (event.isTrusted) control.abort(); };
  shell.addEventListener('pointerdown', interrupt, { signal });
  shell.addEventListener('keydown', interrupt, { signal });
  shell.dataset.standReplay = 'preparing';
  let completed = false;
  const play = action => {
    shell.dataset.standReplay = 'playing';
    action();
  };
  try {
    await nextPaint();
    await nextPaint();
    if (signal.aborted) return;
    if (replay === 'retreat') {
      spaces.prepareReflection();
      await nextPaint();
      await nextPaint();
    }

    let settled;
    if (replay === 'to-catalog' || replay === 'from-catalog') {
      const scroll = query('#practice-scroll');
      if (!scroll) return;
      const toCatalog = replay === 'to-catalog';
      const target = () => toCatalog ? scroll.scrollHeight - scroll.clientHeight : 0;
      const action = query(toCatalog ? '#mode-open' : '#space-tabs [data-space="practice"]');
      if (!action) return;
      play(() => action.click());
      settled = () => !scroll.closest('.mode-selection').hasAttribute('data-paging') &&
        Math.abs(scroll.scrollTop - target()) < 1;
    } else if (replay === 'cases') {
      const carousel = query('#case-carousel');
      if (!await waitFor(() => carousel && !carousel.inert, signal)) return;
      const current = carousel.querySelector('.case-card:not([inert])');
      play(() => carousel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
      settled = () => current !== carousel.querySelector('.case-card:not([inert])');
    } else if (replay === 'send') {
      query('#practice-composer .talk-keyboard')?.click();
      if (!await waitFor(() => query('#practice-draft .talk-line')?.textContent &&
        !query('#practice-draft .talk-line[aria-busy="true"]'), signal)) return;
      play(() => query('#practice-composer .talk-send').click());
      settled = () => Boolean(query('#call[data-phase="speaking"]'));
    } else {
      const selectors = {
        'to-profile': '#space-tabs [data-space="profile"]',
        'to-practice': '#space-tabs [data-space="practice"]',
        modes: '#space-tabs [data-space="reflection"]',
        dive: '#reflection-start',
        retreat: '#space-tabs [data-space="reflection"]',
        intro: '#onboarding-next',
      };
      const button = query(selectors[replay]);
      if (signal.aborted || !button) return;
      const introPosition = query('#onboarding-position')?.getAttribute('aria-valuenow');
      play(() => button.click());
      const results = {
        'to-profile': () => shell.dataset.view === 'profile',
        'to-practice': () => shell.dataset.view === 'chooser',
        modes: () => shell.dataset.view === 'reflection' &&
          !query('.mode-material')?.getAnimations().some(animation => animation.playState === 'running'),
        dive: () => Boolean(query('#reflection-screen[data-state="chat"]')),
        retreat: () => Boolean(query('#reflection-screen[data-state="welcome"]')),
        intro: () => query('#onboarding-position')?.getAttribute('aria-valuenow') !== introPosition,
      };
      settled = results[replay];
    }
    completed = await waitFor(settled, signal);
  } finally {
    shell.dataset.standReplay = signal.aborted ? 'stopped' : completed ? 'done' : 'unavailable';
    control.abort();
  }
}
