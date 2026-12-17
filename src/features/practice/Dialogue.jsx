import { NavIcon } from '../../shared/NavIcon.jsx';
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
        <button className="icon-button talk-exit" id="exit-practice" aria-label="Выйти" type="button" aria-haspopup="dialog">
          <NavIcon name="close" />
        </button>
        <div className="talk-identity">
          <h1 id="call-speaker">Практика</h1>
          <p id="turn-status" role="status" aria-live="polite">
            Говорит
          </p>
        </div>
        <button className="icon-button hint-button" id="hint-button" type="button" aria-label="Подсказка">
          <NavIcon name="hint" />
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
