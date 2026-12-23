import { interfaceCopy } from '../../../shared/interface-copy.js';
import { mountVerticalPager } from '../../../shared/vertical-pager.js';
import { fadeIn } from '../../../shared/visual-fade.js';
import { metricGuidance } from '../metric-guidance.js';
import { heatColor } from './heat-field.js';

const forms = new Intl.PluralRules('ru');
const points = { one: 'балл', few: 'балла', many: 'баллов' };

function changeLabel(delta) {
  if (!delta) return 'Без изменений';
  const sign = delta > 0 ? '+' : '−';
  return sign + Math.abs(delta) + ' ' + points[forms.select(delta)];
}

export function mountMetricProgress(scroll, { signal, previousMetrics, onScroll }) {
  const detail = scroll.querySelector('.volume-detail');
  const cue = scroll.querySelector('.metric-cue');
  const progress = scroll.querySelector('.metric-progress');
  const change = progress.querySelector('.metric-change');
  const earlier = progress.querySelector('.metric-previous');
  const current = progress.querySelector('.metric-current');
  const guidance = progress.querySelector('.metric-guidance');
  const ruler = progress.querySelector('.metric-ruler');
  const before = ruler.querySelector('.metric-before');
  let extent = 0;
  let detailTop = 0;
  let paintedTop;
  let expanded = false;
  const settle = mountVerticalPager(scroll, scroll, () => extent, paint, { signal });

  function paint(top = scroll.scrollTop) {
    paintedTop = top;
    const offset = Math.max(0, Math.min(top, extent));
    const fraction = extent ? offset / extent : 0;
    if (fraction === 0 || fraction === 1) expanded = fraction === 1;
    scroll.style.setProperty('--reveal', fraction);
    cue.inert = fraction > .2;
    onScroll(offset, fraction, Math.max(0, detailTop - offset));
  }

  function measure() {
    if (scroll.inert) return;
    detailTop = detail.offsetTop;
    extent = scroll.scrollHeight - scroll.clientHeight;
    // Focusing an arrow can center it in the scrollport. Keep the last settled
    // page when the metric changes, without interrupting a drag in progress.
    if (!scroll.hasAttribute('data-paging')) scroll.scrollTop = expanded ? extent : 0;
    paint();
  }

  function show(key, score) {
    const previous = previousMetrics?.[key];
    const first = previous == null;
    const wasOpen = !scroll.inert;
    scroll.inert = false;
    change.textContent = first ? 'Первый результат' : changeLabel(score - previous);
    earlier.textContent = first ? interfaceCopy('Пройдите тест ещё раз в настройках, чтобы сравнить результаты.')
      : 'Прошлый тест · ' + previous;
    current.hidden = first;
    current.textContent = 'Сейчас · ' + score;
    guidance.textContent = interfaceCopy(metricGuidance[key]);
    before.hidden = first || previous === score;
    if (!first) before.style.left = previous + '%';
    ruler.style.setProperty('--score', score + '%');
    ruler.style.setProperty('--heat', 'rgb(' + heatColor(score / 100).join(' ') + ')');
    if (!wasOpen) scroll.scrollTop = 0;
    else if (scroll.scrollTop > 0) fadeIn(progress, 320);
    measure();
  }

  function close() {
    settle(0, true);
    scroll.inert = true;
    extent = 0;
    paint();
  }

  function moveTo(end) {
    settle(Number(end));
  }

  cue.addEventListener('click', () => {
    progress.focus({ preventScroll: true });
    moveTo(true);
  }, { signal });
  scroll.addEventListener('scroll', () => {
    if (scroll.scrollTop !== paintedTop) paint();
  }, { signal, passive: true });
  const observer = new ResizeObserver(measure);
  observer.observe(scroll);
  observer.observe(detail);
  observer.observe(progress);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    close();
  }, { once: true });
  return { show, close, moveTo };
}
