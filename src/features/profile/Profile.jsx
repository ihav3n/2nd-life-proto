import { AccountHeader } from '../account/AccountHeader.jsx';
import { ProfileMetrics } from './ProfileMetrics.jsx';
import { ProfileInvitation } from './ProfileInvitation.jsx';

export function Profile({ navigate }) {
  return (
    <section
      className="profile-screen space-view"
      id="profile-screen"
      data-scene-panel="profile"
      aria-label="Профиль"
      hidden
    >
      <AccountHeader navigate={navigate} />
      <div className="profile-chart" id="profile-chart" aria-hidden="true"></div>
      <p className="profile-scale" id="profile-scale" hidden>
        Теплее и дальше от центра — выше показатель
      </p>
      <ProfileMetrics id="profile-metrics" hidden />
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
