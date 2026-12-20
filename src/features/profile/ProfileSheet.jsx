import { useSheetDrag } from '../../shared/use-sheet-drag.js';
import { NavButton } from '../../shared/NavButton.jsx';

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
  const drag = useSheetDrag({
    start(header) {
      const dialog = header.closest('dialog');
      const shell = dialog.closest('.space-shell');
      const pose = measure(dialog);
      stopSlide(dialog);
      dialog.removeAttribute('data-closing');
      shell.style.setProperty('--sheet-motion', '0ms');
      return { panel: dialog, dialog, shell, ...pose };
    },
    track,
    finish({ dialog }, closing, velocity) {
      if (closing) closeSheet(dialog, undefined, velocity);
      else settle(dialog, false, velocity);
    },
  });

  return (
    <dialog id={id} ref={sheetRef} className="profile-sheet" aria-labelledby={id + '-title'}
      onClose={onClose}
      onCancel={event => { event.preventDefault(); closeSheet(event.currentTarget); }}
      onClick={event => { if (event.target === event.currentTarget) closeSheet(event.currentTarget); }}>
      <div className="sheet-panel" onMouseDown={event => {
        // Keep the preview keyboard from moving the button before its click.
        if (keyboard && event.target.closest('button')) event.preventDefault();
      }}>
        <header className="sheet-header" {...drag}>
          <h2 tabIndex="-1" id={id + '-title'}>{title}</h2>
          <NavButton icon="close" aria-label={closeLabel}
            onClick={event => closeSheet(event.currentTarget.closest('dialog'))} />
        </header>
        <div className="sheet-body">{children}</div>
        {action && <footer>{action}</footer>}
      </div>
      {keyboard}
    </dialog>
  );
}
