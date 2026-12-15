import { ProfileInvitation } from './ProfileInvitation.jsx';

export function ProfileQuiz() {
  return (
    <section
      className="profile-quiz space-view"
      id="profile-quiz"
      data-scene-panel="quiz"
      aria-label="Тест для профиля общения"
      hidden
    >
      <section className="quiz-offer" id="quiz-offer" aria-labelledby="quiz-offer-title">
        <header className="quiz-offer-nav">
          <button
            className="icon-button"
            id="quiz-offer-back"
            type="button"
            aria-label="Назад к карточкам"
            hidden
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M18 12H6m5-5-5 5 5 5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <button
            className="icon-button quiz-close"
            type="button"
            data-quiz-skip=""
            aria-label="Пропустить опрос"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m7 7 10 10M17 7 7 17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className="quiz-offer-stage">
          <ProfileInvitation id="quiz-offer" />
        </div>
        <footer className="intro-footer">
          <button className="primary-button" id="quiz-start" type="button">
            Начать тест
          </button>
        </footer>
      </section>
      <section className="quiz-questions" id="quiz-questions" aria-labelledby="quiz-title" hidden>
        <header className="quiz-header">
          <button className="icon-button" id="quiz-back" type="button" aria-label="Назад">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M18 12H6m5-5-5 5 5 5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <div className="quiz-progress" id="quiz-progress" role="progressbar" aria-label="Прогресс опроса">
            <span className="quiz-progress-track" id="quiz-progress-track" aria-hidden="true"></span>
          </div>
          <button
            className="icon-button quiz-skip"
            type="button"
            data-quiz-skip=""
            aria-label="Пропустить опрос"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m7 7 10 10M17 7 7 17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className="quiz-question-body">
          <div className="quiz-prompt">
            <div className="quiz-motif" id="quiz-motif" aria-hidden="true"></div>
            <h1 id="quiz-title" tabIndex="-1"></h1>
            <p id="quiz-context"></p>
          </div>
          <div className="quiz-answers" id="quiz-answers"></div>
        </div>
      </section>
      <section className="quiz-result" id="quiz-result" aria-labelledby="quiz-result-title" hidden>
        <div className="quiz-result-body">
          <header>
            <h1 id="quiz-result-title" tabIndex="-1">
              Ваш портрет общения
            </h1>
            <p id="quiz-result-summary"></p>
          </header>
          <div className="quiz-result-portrait">
            <div className="quiz-chart" id="quiz-result-chart" aria-hidden="true"></div>
            <dl className="quiz-result-metrics" id="quiz-result-metrics"></dl>
          </div>
        </div>
        <footer className="intro-footer">
          <button className="primary-button" id="quiz-done" type="button">
            Понятно
          </button>
        </footer>
      </section>
    </section>
  );
}
