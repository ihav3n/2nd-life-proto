import { NavIcon } from '../../shared/NavIcon.jsx';
import { DemoReply } from '../../shared/conversation/DemoReply.jsx';

export function Reflection() {
  return (
    <section
      className="reflection-screen talk-screen space-view"
      id="reflection-screen"
      data-scene-panel="reflection"
      aria-label="Рефлексия"
      tabIndex="-1"
      hidden
    >
      <div className="reflection-entity" id="reflection-entity" aria-hidden="true"></div>
      <div className="reflection-interior" id="reflection-interior" aria-hidden="true"></div>
      <div className="reflection-welcome" id="reflection-welcome">
        <div className="reflection-welcome-copy" id="reflection-welcome-copy"></div>
        <button className="text-button talk-reply reflection-start" id="reflection-start" type="button">
          Поговорить
        </button>
      </div>
      <div className="reflection-stream" id="reflection-stream" tabIndex="-1" hidden>
        <section className="reflection-archive" id="reflection-archive" aria-label="История рефлексии" hidden>
          <ol />
          <button className="text-button reflection-history-link" id="reflection-archive-back"
            type="button" aria-controls="reflection-transcript">
            <NavIcon name="down" size={12} />К разговору
          </button>
        </section>
        <div className="reflection-turn">
          <button className="text-button reflection-history-link" id="reflection-archive-open"
            type="button" aria-controls="reflection-archive" hidden>
            <NavIcon name="up" size={12} />История
          </button>
          <div
            className="reflection-transcript talk-scroll"
            id="reflection-transcript"
            role="region"
            aria-label="Текущая реплика"
            hidden
          >
            <div className="talk-exchange">
              <div className="talk-live" aria-live="polite" aria-atomic="true">
                <div className="talk-message talk-draft" id="reflection-draft" hidden>
                  <p className="talk-line" aria-live="polite"></p>
                </div>
              </div>
            </div>
          </div>
          <footer className="reflection-footer talk-dock" hidden>
            <div className="talk-composer" id="reflection-composer">
              <DemoReply placeholder="Ваш ответ" />
            </div>
          </footer>
        </div>
      </div>
    </section>
  );
}
