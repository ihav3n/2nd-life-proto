import { ProfileInvitation } from './ProfileInvitation.jsx';

export function Profile() {
  return (
    <section
      className="profile-screen space-view"
      id="profile-screen"
      data-scene-panel="profile"
      aria-label="Профиль"
      hidden
    >
      <header className="profile-heading">
        <h1 id="profile-title" tabIndex="-1">
          Саша
        </h1>
        <p id="profile-pronouns" hidden></p>
        <button className="text-button profile-edit-button" id="profile-edit-button" type="button">
          Редактировать
        </button>
      </header>
      <div className="profile-chart" id="profile-chart" aria-hidden="true"></div>
      <p className="profile-scale" id="profile-scale" hidden>
        Теплее и дальше от центра — выше показатель
      </p>
      <dl className="profile-metrics" id="profile-metrics" hidden>
        <div>
          <dt>Уверенность</dt>
          <dd data-metric="u"></dd>
        </div>
        <div>
          <dt>EQ</dt>
          <dd data-metric="eq"></dd>
        </div>
        <div>
          <dt>Гибкость</dt>
          <dd data-metric="sg"></dd>
        </div>
        <div>
          <dt>Креативность</dt>
          <dd data-metric="tp"></dd>
        </div>
        <div>
          <dt>Стратегия</dt>
          <dd data-metric="sm"></dd>
        </div>
        <div>
          <dt>Аутентичность</dt>
          <dd data-metric="au"></dd>
        </div>
      </dl>
      <section className="profile-empty" id="profile-empty" aria-labelledby="profile-empty-title" hidden>
        <div className="quiz-offer-stage">
          <ProfileInvitation id="profile-empty" empty />
        </div>
        <button className="primary-button" id="profile-start-quiz" type="button">
          Начать тест
        </button>
      </section>
      <button className="profile-last" id="profile-last" type="button" hidden>
        <span className="profile-last-caption">Последняя практика</span>
        <strong id="profile-last-title"></strong>
        <svg width="23" height="20" viewBox="0 0 23 20" fill="none" aria-hidden="true">
          <path
            d="M2 10h17m-6-6 6 6-6 6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </section>
  );
}
