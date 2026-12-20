import { useRef } from 'react';
import { NavIcon } from '../../shared/NavIcon.jsx';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const offscreen = 'translateY(calc(100% + var(--sheet-inset) + var(--sheet-lift)))';
const entrance = { duration: 620, easing: 'cubic-bezier(.24, .72, .22, 1)' };

function measure(dialog) {
  const { transform, marginBottom } = getComputedStyle(dialog);
  return {
    offset: transform === 'none' ? 0 : new DOMMatrix(transform).m42,
    travel: dialog.getBoundingClientRect().height + parseFloat(marginBottom),
  };
}

function stopSlide(dialog) {
  for (const animation of dialog.getAnimations()) {
    if (animation.id === 'sheet-slide') animation.cancel();
  }
}

function setMotion(dialog, { duration, easing }) {
  const shell = dialog.closest('.space-shell');
  shell.style.setProperty('--sheet-motion', duration + 'ms ' + easing);
  shell.style.removeProperty('--sheet-depth');
}

function slide(dialog, from, target, timing) {
  stopSlide(dialog);
  dialog.style.transform = target;
  if (!timing.duration || reduced()) return;
  return dialog.animate([{ transform: from }, { transform: target }], { id: 'sheet-slide', ...timing });
}

function settle(dialog, closing, velocity = 0) {
  const { offset, travel } = measure(dialog);
  const distance = (closing ? travel : 0) - offset;
  const duration = (closing ? 500 : 440) * Math.sqrt(Math.min(1, Math.abs(distance) / travel));
  // The initial slope of a cubic Bézier is y1 / x1. Carry the swipe into
  // the remaining travel without overshooting the bottom on a fast flick.
  const slope = distance ? velocity * duration / distance : 0;
  const y1 = Math.max(-.35, Math.min(1, .35 * slope));
  const timing = { duration, easing: 'cubic-bezier(.35, ' + y1 + ', .45, 1)' };
  setMotion(dialog, timing);
  dialog.removeAttribute('data-dragging');
  dialog.toggleAttribute('data-closing', closing);
  return slide(dialog, 'translateY(' + offset + 'px)', closing ? offscreen : 'none', timing);
}

export function openSheet(dialog) {
  setMotion(dialog, entrance);
  dialog.showModal();
  dialog.querySelector('h2').focus({ preventScroll: true });
  dialog.querySelector('.sheet-body').scrollTop = 0;
  slide(dialog, offscreen, 'none', entrance);
}

export async function closeSheet(dialog, afterClose, velocity) {
  if (!dialog.open || dialog.hasAttribute('data-closing')) return;
  const animation = settle(dialog, true, velocity);
  if (animation) {
    try { await animation.finished; }
    catch { return; } // The handle was grabbed again.
  }
  dialog.close();
  dialog.removeAttribute('data-closing');
  dialog.style.removeProperty('transform');
  dialog.closest('.space-shell').style.removeProperty('--sheet-motion');
  afterClose?.();
}

function track(d, delta) {
  const offset = Math.max(0, Math.min(d.travel, d.offset + delta));
  d.dialog.style.transform = 'translateY(' + offset + 'px)';
  d.shell.style.setProperty('--sheet-depth', 1 - offset / d.travel);
}

export function ProfileSheet({ id, title, closeLabel, sheetRef, children, action, keyboard, onClose }) {
  const drag = useRef(null);

  function begin(event) {
    if (drag.current || event.button !== 0 || !event.isPrimary || event.target.closest('button')) return;
    const header = event.currentTarget;
    const dialog = header.closest('dialog');
    const shell = dialog.closest('.space-shell');
    const { offset, travel } = measure(dialog);
    stopSlide(dialog);
    dialog.removeAttribute('data-closing');
    dialog.toggleAttribute('data-dragging', true);
    shell.style.setProperty('--sheet-motion', '0ms');
    header.setPointerCapture(event.pointerId);
    drag.current = { dialog, shell, id: event.pointerId, start: event.clientY, offset, travel,
      y: event.clientY, time: event.timeStamp, velocity: 0 };
    track(drag.current, 0);
  }

  function move(event) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId || !d.dialog.hasAttribute('data-dragging')) return;
    track(d, event.clientY - d.start);
    d.velocity = (event.clientY - d.y) / Math.max(1, event.timeStamp - d.time);
    d.y = event.clientY;
    d.time = event.timeStamp;
  }

  function end(event) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (!d.dialog.hasAttribute('data-dragging')) return;
    const velocity = event.type === 'pointerup' && event.timeStamp - d.time < 80 ? d.velocity : 0;
    if (event.type === 'pointerup' && d.y - d.start + velocity * 155 > d.dialog.offsetHeight * .28) {
      closeSheet(d.dialog, undefined, velocity);
    } else {
      settle(d.dialog, false, velocity);
    }
  }

  return (
    <dialog id={id} ref={sheetRef} className="profile-sheet" aria-labelledby={id + '-title'}
      onClose={onClose}
      onCancel={event => { event.preventDefault(); closeSheet(event.currentTarget); }}
      onClick={event => { if (event.target === event.currentTarget) closeSheet(event.currentTarget); }}>
      <div className="sheet-panel" onMouseDown={event => {
        // Keep the preview keyboard from moving the button before its click.
        if (keyboard && event.target.closest('button')) event.preventDefault();
      }}>
        <header className="sheet-header" onPointerDown={begin} onPointerMove={move}
          onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
          <h2 tabIndex="-1" id={id + '-title'}>{title}</h2>
          <button className="icon-button" aria-label={closeLabel} type="button"
            onClick={event => closeSheet(event.currentTarget.closest('dialog'))}>
            <NavIcon name="close" />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
        {action && <footer>{action}</footer>}
      </div>
      {keyboard}
    </dialog>
  );
}
