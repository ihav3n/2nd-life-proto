import { NavIcon } from '../../shared/NavIcon.jsx';
import { ProfileMetrics } from './ProfileMetrics.jsx';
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
            <NavIcon name="back" />
          </button>
          <button
            className="icon-button quiz-close"
            type="button"
            data-quiz-skip=""
            aria-label="Пропустить опрос"
          >
            <NavIcon name="close" />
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
            <NavIcon name="back" />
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
            <NavIcon name="close" />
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
        {/* Keep the wave's snapshot black. The live portrait fades in behind it. */}
        <div className="quiz-result-body" data-dw-skip="">
          <header>
            <h1 id="quiz-result-title" tabIndex="-1">
              Ваш портрет общения
            </h1>
            <p id="quiz-result-summary"></p>
          </header>
          <div className="quiz-result-portrait">
            <div className="quiz-chart" id="quiz-result-chart" aria-hidden="true"></div>
            <ProfileMetrics id="quiz-result-metrics" />
          </div>
        </div>
        <footer className="intro-footer" data-dw-skip="">
          <span className="quiz-result-fade" aria-hidden="true" />
          <span className="quiz-result-fade" aria-hidden="true" />
          <button className="primary-button" id="quiz-done" type="button">
            Понятно
          </button>
        </footer>
      </section>
    </section>
  );
}
