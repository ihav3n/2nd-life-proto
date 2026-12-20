import { NavButton } from '../../shared/NavButton.jsx';
import { VolumePortrait } from './volume/VolumePortrait.jsx';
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
          <NavButton icon="back" id="quiz-offer-back" aria-label="Назад к знакомству" hidden />
          <NavButton icon="close" className="quiz-close" data-quiz-skip="" aria-label="Пропустить тест" />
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
          <NavButton icon="back" id="quiz-back" aria-label="Назад" />
          <div className="quiz-progress" id="quiz-progress" role="progressbar" aria-label="Прогресс теста">
            <span className="progress-track" id="quiz-progress-track" aria-hidden="true"></span>
          </div>
          <NavButton icon="close" className="quiz-skip" data-quiz-skip="" aria-label="Закрыть тест" />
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
        <VolumePortrait id="quiz-result-chart" titleId="quiz-result-title">
          <button className="primary-button" id="quiz-done" type="button" />
        </VolumePortrait>
      </section>
    </section>
  );
}
