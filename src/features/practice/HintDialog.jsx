import { useSheetDrag } from '../../shared/use-sheet-drag.js';
import { ActionButton } from '../../shared/ActionButton.jsx';
import { NavIcon } from '../../shared/NavIcon.jsx';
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
    finish({ panel }, closing) {
      // Commit the last tracked position before starting the release transition.
      void panel.getBoundingClientRect();
      panel.removeAttribute('data-dragging');
      panel.style.removeProperty('translate');
      if (closing) panel.querySelector('#close-hint-button').click();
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
          title="Подсказка"
          titleId="hint-heading"
          titleTag="h1"
          status="Разговор на паузе"
          statusId="hint-pause-status"
          closeId="close-hint-button"
          closeLabel="Закрыть подсказку"
          {...drag}
        />
        <div className="hint-content" tabIndex="0" role="region" aria-label="Совет">
          <p id="hint-advice"></p>
          <section id="hint-replies" aria-labelledby="hint-starters-heading" hidden>
            <h2 id="hint-starters-heading">Можно начать так</h2>
            {[0, 1].map(index => (
              <button className="hint-reply" type="button" key={index}>
                <span></span>
                <NavIcon name="next" size={16} />
              </button>
            ))}
          </section>
        </div>
        <footer className="dialog-footer">
          <ActionButton id="continue-button">
            Вернуться к разговору
          </ActionButton>
        </footer>
      </div>
    </dialog>
  );
}
