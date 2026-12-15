export function HintDialog() {
  return (
    <dialog
      className="hint-dialog"
      id="hint-dialog"
      aria-labelledby="hint-heading"
      aria-describedby="helper-intro"
    >
      <div className="dialog-layout">
        <header className="dialog-header">
          <button className="icon-button" id="close-hint-button" type="button" aria-label="Закрыть подсказку">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="m14 6-6 6 6 6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <div className="helper-identity">
            <p>Помощник</p>
            <span>Вне роли · разговор на паузе</span>
          </div>
          <span className="header-spacer" aria-hidden="true"></span>
        </header>
        <div className="hint-content">
          <div className="helper-introduction">
            <h1 id="hint-heading">Разбор разговора</h1>
            <p id="helper-intro">
              Вы вышли из роли. Я помогу разобрать уже сказанное и найти направление для следующей реплики.
            </p>
          </div>
          <section className="conversation-review" aria-labelledby="history-heading">
            <h2 id="history-heading">Ход разговора</h2>
            <p className="history-empty" id="history-empty" hidden>
              Разговор только начинается. Здесь появятся ваши реплики и отметки к ним.
            </p>
            <ol className="history-list" id="history-list"></ol>
          </section>
          <section className="hint-direction" aria-labelledby="direction-heading">
            <p className="section-label">Куда двигаться дальше</p>
            <h2 id="direction-heading"></h2>
            <p className="hint-intro" id="hint-intro"></p>
            <ul id="hint-directions"></ul>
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
