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
      <div
        className="reflection-transcript talk-scroll"
        id="reflection-transcript"
        tabIndex="0"
        role="region"
        aria-label="История разговора"
        hidden
      >
        <div className="talk-exchange">
          <div className="talk-archive" aria-label="Предыдущие сообщения"></div>
          <div className="talk-live" role="log" aria-label="Текущие реплики">
            <div className="talk-message talk-draft" id="reflection-draft" hidden>
              <p className="talk-author">Вы</p>
              <p className="talk-line" aria-live="polite"></p>
            </div>
          </div>
        </div>
      </div>
      <footer className="reflection-footer talk-dock" hidden>
        <div className="talk-composer" id="reflection-composer">
          <DemoReply />
        </div>
      </footer>
    </section>
  );
}
