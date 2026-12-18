import { useSyncExternalStore } from 'react';
import { NavIcon } from '../../shared/NavIcon.jsx';
import { getIdentity, subscribeIdentity } from './identity.js';

export function AccountHeader({ navigate }) {
  const account = useSyncExternalStore(subscribeIdentity, getIdentity);
  return (
    <header className="profile-heading">
      <button className="profile-settings" id="profile-edit-button" aria-haspopup="dialog"
        aria-controls="profile-editor" type="button">
        <NavIcon name="settings" size={18} />
        Настройки
      </button>
      {!account.provider && (
        <button type="button" className="profile-login" onClick={() => navigate('signup')}>Войти</button>
      )}
    </header>
  );
}
