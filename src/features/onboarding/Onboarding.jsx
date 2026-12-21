import { ActionButton } from '../../shared/ActionButton.jsx';
import { brandName, interfaceCopy } from '../../shared/interface-copy.js';
import { ONBOARDING_CARDS } from './onboarding-data.js';

export function Onboarding() {
  return (
    <section
      className="onboarding space-view"
      id="onboarding"
      data-scene-panel="intro"
      data-view="focus"
      aria-label={`Знакомство с ${brandName}`}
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
          {ONBOARDING_CARDS.map(card => <span key={card.title} />)}
        </span>
      </div>
      <div className="onboarding-stage">
        <div
          className="onboarding-track"
          id="onboarding-track"
          role="region"
          aria-label="Этапы знакомства"
          aria-live="polite"
          tabIndex="0"
        >
          <div className="onboarding-visual" aria-hidden="true" />
          <div className="onboarding-story">
            {ONBOARDING_CARDS.map(({ title, description }, index) => (
              <article
                className="onboarding-card onboarding-card-copy"
                key={interfaceCopy(title)}
                aria-label={`${index + 1} из ${ONBOARDING_CARDS.length}`}
                aria-hidden="true"
              >
                <h1>{interfaceCopy(title)}</h1>
                <p>{interfaceCopy(description)}</p>
              </article>
            ))}
          </div>
        </div>
      </div>

      <footer className="intro-footer onboarding-footer">
        <ActionButton id="onboarding-next">
          Дальше
        </ActionButton>
      </footer>
    </section>
  );
}
