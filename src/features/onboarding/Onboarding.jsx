import { ONBOARDING_CARDS } from './onboarding-data.js';

export function Onboarding() {
  return (
    <section
      className="onboarding space-view"
      id="onboarding"
      data-scene-panel="intro"
      data-view="focus"
      aria-label="Знакомство с э́мси"
      hidden
    >
      <div
        className="onboarding-position"
        id="onboarding-position"
        role="progressbar"
        aria-label="Знакомство"
        aria-valuemin="1"
        aria-valuemax={ONBOARDING_CARDS.length}
        aria-valuenow="1"
      >
        <span className="progress-track" aria-hidden="true">
          {ONBOARDING_CARDS.map(card => <span key={card.motif} />)}
        </span>
      </div>
      <div className="onboarding-stage">
        <div
          className="onboarding-track"
          id="onboarding-track"
          role="region"
          aria-label="Карточки знакомства"
          aria-live="polite"
          tabIndex="0"
        ></div>
      </div>

      <footer className="intro-footer onboarding-footer">
        <button className="primary-button" id="onboarding-next" type="button">
          Дальше
        </button>
      </footer>
    </section>
  );
}
