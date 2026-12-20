import { useSheetDrag } from '../../shared/use-sheet-drag.js';
import { SheetHeader } from '../../shared/SheetHeader.jsx';

export function HintDialog() {
  const drag = useSheetDrag({
    start(header) {
      const panel = header.closest('.sheet-panel');
      const dialog = panel.closest('dialog');
      const style = getComputedStyle(panel);
      if (!dialog.classList.contains('is-active') || style.opacity !== '1') return;
      const offset = parseFloat(style.translate.split(' ')[1]) || 0;
      const travel = panel.offsetHeight + parseFloat(style.bottom);
      return { panel, offset, travel };
    },
    track({ panel, offset, travel }, delta) {
      const y = Math.max(0, Math.min(travel, offset + delta));
      panel.style.translate = `0 ${y}px`;
    },
    finish({ panel, travel }, closing) {
      // Commit the last tracked position before starting the release transition.
      void panel.getBoundingClientRect();
      panel.removeAttribute('data-dragging');
      if (closing) {
        panel.style.translate = `0 ${travel}px`;
        panel.querySelector('#close-hint-button').click();
      } else {
        panel.style.removeProperty('translate');
      }
    },
  });

  return (
    <dialog
      className="hint-dialog"
      id="hint-dialog"
      aria-labelledby="hint-heading"
      aria-describedby="hint-pause-status"
    >
      <div className="dialog-layout sheet-panel">
        <SheetHeader
          title="Помощник"
          titleId="hint-heading"
          titleTag="h1"
          status="Разговор на паузе"
          statusId="hint-pause-status"
          closeId="close-hint-button"
          closeLabel="Закрыть подсказку"
          {...drag}
        />
        <div className="hint-content" tabIndex="0" role="region" aria-label="История и подсказки">
          <section className="conversation-review" aria-labelledby="history-heading">
            <h2 id="history-heading">Ход разговора</h2>
            <p className="history-empty" id="history-empty" hidden>
              Разговор только начинается. Здесь появятся ваши реплики и отметки к ним.
            </p>
            <ol className="history-list" id="history-list"></ol>
          </section>
          <section className="hint-direction" aria-labelledby="direction-heading">
            <h2 id="direction-heading"></h2>
            <p className="hint-intro" id="hint-intro"></p>
            <ul id="hint-directions"></ul>
            <ul id="hint-replies" className="hint-replies" hidden />
            <p className="hint-note" id="hint-note"></p>
          </section>
        </div>
        <footer className="dialog-footer">
          <button className="primary-button" id="continue-button" type="button">
            Вернуться к разговору
          </button>
        </footer>
      </div>
    </dialog>
  );
}
