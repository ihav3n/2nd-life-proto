import { ActionButton } from '../../shared/ActionButton.jsx';
import { NavButton } from '../../shared/NavButton.jsx';

export function Review() {
  return (
    <section className="review space-view" id="review" data-scene-panel="review" hidden aria-labelledby="review-title">
      <div id="review-art" aria-hidden="true" />
      <header className="talk-header">
        <NavButton icon="close" className="talk-exit" id="back-to-home-button" aria-label="К практике" />
        <div className="talk-identity">
          <h1 id="review-title" tabIndex="-1"></h1>
        </div>
        <NavButton icon="replay" id="restart-button" aria-label="Повторить разговор" title="Повторить разговор" />
      </header>
      <div className="review-scroll">
        <div className="review-phrase">
          <p id="review-caption">Можно сказать так</p>
          <div className="review-wording" aria-live="polite" aria-atomic="true">
            <blockquote id="review-takeaway"></blockquote>
            <p id="review-note"></p>
          </div>
          <NavButton id="review-next">Другой вариант</NavButton>
        </div>
      </div>
      <footer className="review-actions">
        <ActionButton id="reflect-review-button">
          Обсудить в рефлексии
        </ActionButton>
        <ActionButton variant="quiet" id="review-cases">К другим кейсам</ActionButton>
      </footer>
    </section>
  );
}
