import { NavIcon } from '../../shared/NavIcon.jsx';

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
      <output className="onboarding-position" id="onboarding-position" aria-hidden="true"></output>
      <button className="icon-button onboarding-skip" id="onboarding-skip" type="button" aria-label="Пропустить" title="Пропустить знакомство">
        <NavIcon name="close" />
      </button>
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
