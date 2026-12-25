import { ActionButton } from '../../shared/ActionButton.jsx';
import { NavButton } from '../../shared/NavButton.jsx';
import { DemoReply } from '../../shared/conversation/DemoReply.jsx';
import { mountHintCue } from './hint-cue.js';

export function Dialogue() {
  return (
    <section
      ref={mountHintCue}
      className="call talk-screen space-view"
      id="call"
      data-scene-panel="case"
      data-phase="idle"
      data-paused="true"
      aria-labelledby="call-speaker"
      hidden
    >
      <header className="call-header talk-header">
        <NavButton icon="close" className="talk-exit" id="exit-practice"
          aria-label="Выйти из разговора" aria-haspopup="dialog" />
        <div className="talk-identity">
          <h1 id="call-speaker">Практика</h1>
          <p id="turn-status" role="status" aria-live="polite">
            Говорит
          </p>
          <button type="button" className="text-button compact" id="show-phrases" hidden>К подсказкам</button>
        </div>
        <NavButton icon="hint" className="hint-button" id="hint-button" aria-label="Подсказка"
          aria-describedby="hint-cue" aria-haspopup="dialog" />
        <label id="hint-cue" htmlFor="hint-button">Здесь подскажем,<br />как начать ответ</label>
      </header>
      <div className="hint-backdrop" aria-hidden="true" />
      <div id="presence" className="presence" aria-hidden="true"></div>
      <div
        className="conversation talk-scroll"
        id="conversation"
        role="region"
        aria-label="Текущая реплика"
      >
        <div className="talk-exchange">
          <div className="talk-live">
            <div className="talk-message utterance" id="utterance">
              <h2 className="talk-author" id="practice-partner">
                Собеседник
              </h2>
              <p className="talk-line" id="mother-line" aria-live="polite" aria-atomic="true"></p>
            </div>
            <div className="talk-message talk-draft" id="practice-draft" hidden>
              <p className="talk-line" aria-live="polite"></p>
            </div>
          </div>
        </div>
      </div>
      <footer className="call-footer talk-dock">
        <div id="practice-suggestions" role="group" aria-label="Варианты ответа" hidden>
          <div className="practice-phrases">
            <button type="button" className="choice-button case-phrase" />
            <button type="button" className="choice-button case-phrase" />
            <button type="button" id="custom-reply" className="choice-button outline-button">Написать свой ответ</button>
          </div>
        </div>
        <div className="talk-composer" id="practice-composer" hidden>
          <DemoReply />
        </div>
        <ActionButton id="review-button" hidden>
          К разбору
        </ActionButton>
      </footer>
    </section>
  );
}
