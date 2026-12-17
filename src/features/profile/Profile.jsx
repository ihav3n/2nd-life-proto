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
      tabIndex="-1"
      hidden
    >
      <AccountHeader navigate={navigate} />
      <div className="profile-chart" id="profile-chart" aria-hidden="true"></div>
      <ProfileMetrics id="profile-metrics" hidden />
      <section className="profile-empty" id="profile-empty" aria-labelledby="profile-empty-title" hidden>
        <div className="quiz-offer-stage">
          <ProfileInvitation id="profile-empty" empty />
        </div>
        <button className="primary-button" id="profile-start-quiz" type="button">
          Начать тест
        </button>
      </section>
    </section>
  );
}
