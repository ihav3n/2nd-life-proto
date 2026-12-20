import { NavButton } from '../../shared/NavButton.jsx';

export function HintDialog() {
  return (
    <dialog
      className="hint-dialog"
      id="hint-dialog"
      aria-labelledby="hint-heading"
      aria-describedby="hint-pause-status"
    >
      <div className="dialog-layout sheet-panel">
        <header className="sheet-header">
          <div className="helper-identity">
            <h1 id="hint-heading">Помощник</h1>
            <p id="hint-pause-status">Разговор на паузе</p>
          </div>
          <NavButton icon="close" id="close-hint-button" aria-label="Закрыть подсказку" />
        </header>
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
