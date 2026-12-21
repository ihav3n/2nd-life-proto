import { levels } from './case-session.js';
import { BottomSheet } from '../../shared/BottomSheet.jsx';
import { NavIcon } from '../../shared/NavIcon.jsx';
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
          <button className="text-button compact mode-resume-intro" id="mode-resume-intro" type="button" hidden>
            <span data-resume="">Продолжить знакомство</span>
            <span data-replay="">Знакомство с {brandName}</span>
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
    </section>
  );
}

export function CaseLevels() {
  return (
    <BottomSheet id="case-levels" title="Уровень сложности" closeLabel="Закрыть выбор сложности">
      <div className="case-level-options">
        {levels.map((level, index) => (
          <button className="settings-row" type="button" key={level.id} data-level={level.id}>
            <svg width="20" height="24" viewBox="0 0 20 24" aria-hidden="true"
              stroke="currentColor" strokeWidth="2.25" strokeLinecap="round">
              {[15, 9, 4].map((top, i) => (
                <path key={top} d={`M${4 + 6 * i} 20 V${top}`} opacity={i <= index ? 1 : .24} />
              ))}
            </svg>
            <span className="level-copy">
              <span>{level.title} <span className="level-count">· {level.total} ответа</span></span>
              <span className="level-detail">{interfaceCopy(level.detail)}</span>
              <span className="level-progress" hidden />
            </span>
            <NavIcon name="check" size={18} />
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}
