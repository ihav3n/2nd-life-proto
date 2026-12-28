import { getProgressItem, setProgressItem } from '../../preview/preview-environment.js';

const seenKey = 'uptou-practice-hint-seen';
const introDelay = 600;
const idleDelay = 20000;

export function mountHintCue(call) {
  const events = new AbortController();
  const { signal } = events;
  const header = call.querySelector('.call-header');
  const input = call.querySelector('#practice-composer textarea');
  const example = call.querySelector('#practice-draft .talk-line');
  let seen = false;
  try { seen = getProgressItem(seenKey) === '1'; } catch { /* Use page memory only. */ }

  let turn;
  let waiting = false;
  let reminded = false;
  let intro, idle, hide;

  function remember() {
    if (seen) return;
    seen = true;
    try { setProgressItem(seenKey, '1'); } catch { /* Storage can be unavailable. */ }
  }

  function clear() {
    clearTimeout(intro);
    clearTimeout(idle);
    clearTimeout(hide);
    delete header.dataset.hintCue;
  }

  function available() {
    return waiting && !document.hidden && !call.hidden && !call.inert &&
      !(input ? input.value : example.textContent).trim();
  }

  function show(kind) {
    if (!available()) return;
    if (kind === 'intro') remember();
    else reminded = true;
    header.dataset.hintCue = kind;
    hide = setTimeout(() => { delete header.dataset.hintCue; }, kind === 'intro' ? 5000 : 3000);
  }

  function schedule(allowIntro) {
    clear();
    if (!available() || reminded) return;
    if (allowIntro && !seen && call.querySelector('#show-phrases').hidden) {
      intro = setTimeout(() => show('intro'), introDelay);
    }
    idle = setTimeout(() => show('idle'), idleDelay);
  }

  function activity(event) {
    // The label forwards its tap to the existing hint button.
    if (event.target.closest('#hint-cue, #hint-button')) return;
    schedule(false);
  }

  window.addEventListener('dialogue:state', ({ detail }) => {
    const key = detail.session + '/' + detail.turn;
    if (key !== turn) {
      turn = key;
      reminded = false;
    }
    if (call.dataset.assistance === 'true') {
      remember();
      reminded = true;
    }
    waiting = detail.phase === 'user' && !detail.paused;
    schedule(true);
  }, { signal });
  document.addEventListener('visibilitychange', () => schedule(true), { signal });
  for (const type of ['pointerdown', 'keydown', 'input', 'compositionstart', 'wheel']) {
    call.addEventListener(type, activity, { signal, passive: true });
  }
  return () => {
    events.abort();
    clear();
  };
}
