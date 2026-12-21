import { brandName } from '../shared/interface-copy.js';
import { IconTemplates } from '../shared/NavIcon.jsx';
import { Registration } from '../features/account/Registration.jsx';
import { Onboarding } from '../features/onboarding/Onboarding.jsx';
import { Dialogue } from '../features/practice/Dialogue.jsx';
import { HintDialog } from '../features/practice/HintDialog.jsx';
import { PauseDialog } from '../features/practice/PauseDialog.jsx';
import { Practice, CaseLevels } from '../features/practice/Practice.jsx';
import { Review } from '../features/practice/Review.jsx';
import { Profile } from '../features/profile/Profile.jsx';
import { ProfileEditor } from '../features/profile/ProfileEditor.jsx';
import { ProfileQuiz } from '../features/profile/ProfileQuiz.jsx';
import { Reflection } from '../features/reflection/Reflection.jsx';

export function App({ onMount, navigate }) {
  return (
    <main ref={onMount} className="space-shell" id="space-shell" aria-label={brandName} hidden>
      <IconTemplates />
      <div className="hint-atmosphere" aria-hidden="true" />
      <div className="scene-art" id="scene-art" aria-hidden="true"></div>
      <Onboarding />
      <ProfileQuiz />
      <Practice />
      <CaseLevels />
      <Profile navigate={navigate} />
      <Registration navigate={navigate} />
      <ProfileEditor navigate={navigate} />
      <Reflection />
      <nav className="space-tabs" id="space-tabs" aria-label="Разделы">
        <button type="button" data-space="profile">
          <span>Профиль</span>
        </button>
        <button type="button" data-space="practice">
          <span>Практика</span>
        </button>
        <button type="button" data-space="reflection">
          <span>Рефлексия</span>
        </button>
      </nav>
      <div className="mode-device-indicator" aria-hidden="true"></div>
      <Dialogue />
      <Review />
      <HintDialog />
      <PauseDialog />
    </main>
  );
}
