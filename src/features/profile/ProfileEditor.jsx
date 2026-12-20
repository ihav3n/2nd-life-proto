import { brandName } from '../../shared/interface-copy.js';
import { useRef, useState, useSyncExternalStore } from 'react';
import { NavIcon } from '../../shared/NavIcon.jsx';
import { PreviewKeyboard } from '../account/PreviewKeyboard.jsx';
import { getIdentity, saveIdentity, subscribeIdentity } from '../account/identity.js';
import { PronounPicker } from './PronounPicker.jsx';
import { ProfileSheet, closeSheet } from './ProfileSheet.jsx';

export function ProfileEditor({ navigate }) {
  const account = useSyncExternalStore(subscribeIdentity, getIdentity);
  const sheet = useRef(null);
  const name = useRef(null);
  const [editing, setEditing] = useState(false);
  const [changed, setChanged] = useState(false);

  function accountAction() {
    closeSheet(sheet.current, () => {
      if (!account.provider) return navigate('signup');
      saveIdentity({});
      document.getElementById('profile-screen').focus({ preventScroll: true });
    });
  }

  return (
    <ProfileSheet id="profile-editor" sheetRef={sheet} title="Настройки" closeLabel="Закрыть настройки"
      onClose={() => {
        setEditing(false);
        setChanged(false);
      }}
      action={changed ? (
        <button className="primary-button" form="profile-editor-form" type="submit">Сохранить</button>
      ) : (
        <button type="button" className={account.provider ? 'text-button settings-account' : 'primary-button'} onClick={accountAction}>
          {account.provider ? 'Выйти из аккаунта' : 'Войти в аккаунт'}
        </button>
      )}
      keyboard={editing && <PreviewKeyboard step="name" inputRef={name} />}>
      <form id="profile-editor-form" className="profile-editor-form" onChange={() => setChanged(true)}>
        <div className="settings-identity">
          <label className="settings-name">
            <span className="sr-only">Имя</span>
            <input type="text" name="name" id="profile-name-input" ref={name}
              onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
              placeholder="Добавить имя" maxLength="48" autoComplete="nickname" enterKeyHint="done" required />
          </label>
          {account.email && <p>{account.email}</p>}
        </div>
        <PronounPicker />
        <button className="settings-row" id="profile-retake" type="button">
          <NavIcon name="portrait" />
          <span id="profile-retake-label" />
          <NavIcon name="next" size={17} />
        </button>
        <button className="settings-row" type="button" onClick={() => closeSheet(sheet.current, () => navigate('intro'))}>
          <NavIcon name="cards" />
          Знакомство с {brandName}
          <NavIcon name="next" size={17} />
        </button>
      </form>
    </ProfileSheet>
  );
}
