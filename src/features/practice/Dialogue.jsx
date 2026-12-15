import { DemoReply } from '../../shared/conversation/DemoReply.jsx';

export function Dialogue() {
  return (
    <section
      className="call talk-screen space-view"
      id="call"
      data-scene-panel="case"
      data-phase="idle"
      data-paused="true"
      aria-labelledby="call-speaker"
      hidden
    >
      <header className="call-header talk-header">
        <button className="text-button talk-exit" id="exit-practice" type="button" aria-haspopup="dialog">
          Выйти
        </button>
        <div className="talk-identity">
          <h1 id="call-speaker">Практика</h1>
          <p id="turn-status" role="status" aria-live="polite">
            Говорит
          </p>
        </div>
        <button className="space-back hint-button" id="hint-button" type="button" aria-label="Подсказка">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M9 18h6m-5 3h4m1-3c0-1.5.6-2.4 1.5-3.3A6 6 0 1 0 7.5 14.7C8.4 15.6 9 16.5 9 18"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M12 2v1.5M4.9 4.9 6 6M2 12h1.5m17 0H22M18 6l1.1-1.1"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>
      <div id="presence" className="presence" aria-hidden="true"></div>
      <div
        className="conversation talk-scroll"
        id="conversation"
        tabIndex="0"
        role="region"
        aria-label="История разговора"
      >
        <div className="talk-exchange">
          <div className="talk-archive" id="practice-history" aria-label="Предыдущие сообщения"></div>
          <div className="talk-live">
            <div className="talk-message utterance" id="utterance">
              <h2 className="talk-author" id="practice-partner">
                Собеседник
              </h2>
              <p className="talk-line" id="mother-line" aria-live="polite" aria-atomic="true"></p>
            </div>
            <div className="talk-message talk-draft" id="practice-draft" hidden>
              <p className="talk-author">Вы</p>
              <p className="talk-line" aria-live="polite"></p>
            </div>
          </div>
        </div>
      </div>
      <footer className="call-footer talk-dock">
        <div className="talk-composer" id="practice-composer" hidden>
          <DemoReply />
        </div>
        <button className="primary-button" id="review-button" type="button" hidden>
          К разбору
        </button>
      </footer>
    </section>
  );
}
