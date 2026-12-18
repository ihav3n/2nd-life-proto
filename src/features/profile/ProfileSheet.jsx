import { useRef } from 'react';
import { NavIcon } from '../../shared/NavIcon.jsx';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const offscreen = 'translateY(calc(100% + 8px))';

function slide(dialog, target, duration, from = getComputedStyle(dialog).transform) {
  for (const animation of dialog.getAnimations()) {
    if (animation.id === 'sheet-slide') animation.cancel();
  }
  dialog.style.transform = target;
  if (!duration || reduced() || from === target) return;
  const easing = from === offscreen ? 'cubic-bezier(.24, .72, .22, 1)'
    : getComputedStyle(dialog).getPropertyValue('--dialogue-ease').trim();
  return dialog.animate([{ transform: from }, { transform: target }], {
    id: 'sheet-slide', duration, easing,
  });
}

export function openSheet(dialog) {
  dialog.showModal();
  dialog.querySelector('h2').focus({ preventScroll: true });
  dialog.querySelector('.sheet-body').scrollTop = 0;
  slide(dialog, 'none', 520, offscreen);
}

export async function closeSheet(dialog, afterClose) {
  if (!dialog.open || dialog.hasAttribute('data-closing')) return;
  dialog.toggleAttribute('data-closing', true);
  const animation = slide(dialog, offscreen, 260);
  if (animation) await animation.finished.catch(() => {});
  dialog.close();
  dialog.removeAttribute('data-closing');
  dialog.style.removeProperty('transform');
  afterClose?.();
}

export function ProfileSheet({ id, title, closeLabel, sheetRef, children, action, keyboard, onClose }) {
  const drag = useRef(null);

  function begin(event) {
    if (event.button !== 0 || !event.isPrimary || event.target.closest('button')) return;
    const header = event.currentTarget;
    const dialog = header.closest('dialog');
    if (dialog.hasAttribute('data-closing')) return;
    const transform = getComputedStyle(dialog).transform;
    const offset = transform === 'none' ? 0 : new DOMMatrix(transform).m42;
    slide(dialog, 'translateY(' + offset + 'px)', 0);
    header.setPointerCapture(event.pointerId);
    drag.current = { dialog, id: event.pointerId, start: event.clientY, offset,
      y: event.clientY, time: event.timeStamp, velocity: 0 };
  }

  function move(event) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const delta = d.offset + event.clientY - d.start;
    d.dialog.style.transform = 'translateY(' + Math.max(0, delta) + 'px)';
    d.velocity = (event.clientY - d.y) / Math.max(1, event.timeStamp - d.time);
    d.y = event.clientY;
    d.time = event.timeStamp;
  }

  function end(event) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    const velocity = event.timeStamp - d.time < 80 ? d.velocity : 0;
    if (event.type === 'pointerup' && d.y - d.start + velocity * 155 > d.dialog.offsetHeight * .28) {
      closeSheet(d.dialog);
    } else {
      slide(d.dialog, 'none', 320);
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
