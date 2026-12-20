import { useRef } from 'react';

export function useSheetDrag({ start, track, finish }) {
  const active = useRef(null);

  function begin(event) {
    if (active.current || event.button !== 0 || !event.isPrimary || event.target.closest('button')) return;
    const header = event.currentTarget;
    const state = start(header);
    if (!state) return;
    state.panel.setAttribute('data-dragging', '');
    header.setPointerCapture(event.pointerId);
    active.current = {
      state, id: event.pointerId, startY: event.clientY,
      y: event.clientY, time: event.timeStamp, velocity: 0,
    };
    track(state, 0);
  }

  function move(event) {
    const drag = active.current;
    if (!drag || drag.id !== event.pointerId || !drag.state.panel.hasAttribute('data-dragging')) return;
    track(drag.state, event.clientY - drag.startY);
    drag.velocity = (event.clientY - drag.y) / Math.max(1, event.timeStamp - drag.time);
    drag.y = event.clientY;
    drag.time = event.timeStamp;
  }

  function end(event) {
    const drag = active.current;
    if (!drag || drag.id !== event.pointerId) return;
    active.current = null;
    if (!drag.state.panel.hasAttribute('data-dragging')) return;
    const released = event.type === 'pointerup';
    const velocity = released && event.timeStamp - drag.time < 80 ? drag.velocity : 0;
    const closing = released && drag.y - drag.startY + velocity * 155 > drag.state.panel.offsetHeight * .28;
    finish(drag.state, closing, velocity);
  }

  return {
    onPointerDown: begin, onPointerMove: move, onPointerUp: end,
    onPointerCancel: end, onLostPointerCapture: end,
  };
}
