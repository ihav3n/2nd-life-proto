import { ActionButton } from '../../shared/ActionButton.jsx';
import { AccountHeader } from '../account/AccountHeader.jsx';
import { VolumePortrait } from './volume/VolumePortrait.jsx';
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
      <VolumePortrait id="profile-chart" showTitle={false} withProgress />
      <section className="profile-empty" id="profile-empty" aria-labelledby="profile-empty-title" hidden>
        <div className="quiz-offer-stage">
          <ProfileInvitation id="profile-empty" />
        </div>
        <ActionButton id="profile-start-quiz">
          Начать тест
        </ActionButton>
      </section>
    </section>
  );
}
