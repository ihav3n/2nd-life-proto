import { useSyncExternalStore } from 'react';
import { NavButton } from '../../shared/NavButton.jsx';
import { getIdentity, subscribeIdentity } from './identity.js';

export function AccountHeader({ navigate }) {
  const account = useSyncExternalStore(subscribeIdentity, getIdentity);
  return (
    <header className="profile-heading">
      <NavButton icon="settings" className="profile-settings" id="profile-edit-button"
        aria-haspopup="dialog" aria-controls="profile-editor">
        Настройки
      </NavButton>
      {!account.provider && (
        <NavButton className="profile-login" onClick={() => navigate('signup')}>Войти</NavButton>
      )}
    </header>
  );
}
