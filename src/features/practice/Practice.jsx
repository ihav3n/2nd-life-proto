import { levels } from './case-session.js';
import { NavButton } from '../../shared/NavButton.jsx';
import { brandName, interfaceCopy } from '../../shared/interface-copy.js';

export function Practice() {
  return (
    <section
      className="mode-selection space-view"
      id="mode-selection"
      data-scene-panel="chooser"
      aria-label="Выбор режима"
      hidden
    >
      <div
        className="practice-scroll"
        id="practice-scroll"
        tabIndex="0"
        aria-label="Практика и каталог кейсов"
      >
        <div
          className="mode-stage"
          id="mode-stage"
          role="region"
          aria-roledescription="карусель"
          aria-label="Выбор режима. Свайпните вверх, чтобы выбрать кейс"
        >
          <div className="mode-slides" id="mode-slides"></div>
          <button className="mode-open" id="mode-open" type="button" aria-label="Выбрать кейс"></button>
          <button className="text-button mode-resume-intro" id="mode-resume-intro" type="button" hidden>
            <span data-resume="">Продолжить знакомство</span>
            <span data-replay="">Знакомство с <span className="brand-name">{brandName}</span></span>
          </button>
        </div>
        <span className="sr-only" id="mode-announcement" aria-live="polite"></span>
        <section className="home-screen" id="home-screen" aria-label="Каталог практики">
          <div className="practice-glow" id="practice-glow" aria-hidden="true"></div>
          <div
            className="case-carousel"
            id="case-carousel"
            role="region"
            aria-roledescription="карусель"
            aria-label="Кейсы. Листайте в стороны"
            tabIndex="0"
          ></div>
          <span className="sr-only" id="case-pagination" aria-live="polite"></span>
        </section>
      </div>
      <header className="mode-copy" id="practice-heading">
        <h1>Практика</h1>
        <div className="mode-copy-options">
          <p id="practice-hint">{interfaceCopy('Свайпните для выбора кейса')}</p>
          <nav className="home-categories" id="practice-categories" aria-label="Категория практики" inert>
            <button
              className="home-category"
              type="button"
              data-case-category="relationships"
              aria-pressed="true"
            >
              Личная
            </button>
            <button
              className="home-category"
              type="button"
              data-case-category="business"
              aria-pressed="false"
            >
              Деловая
            </button>
          </nav>
        </div>
      </header>
      <dialog id="case-levels" aria-labelledby="case-levels-title">
        <header>
          <h2 id="case-levels-title">Уровень сложности</h2>
          <NavButton icon="close" aria-label="Закрыть" />
        </header>
        {levels.map(level => (
          <button type="button" key={level.id} data-level={level.id}>
            <span>{level.title}</span>
            <small>{level.total} ответа · {interfaceCopy(level.detail)}</small>
            <small className="level-progress" hidden />
          </button>
        ))}
      </dialog>
    </section>
  );
}
