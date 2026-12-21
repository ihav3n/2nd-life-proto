import { brandName } from '../../shared/interface-copy.js';
import { useRef, useState, useSyncExternalStore } from 'react';
import { ActionButton } from '../../shared/ActionButton.jsx';
import { NavIcon } from '../../shared/NavIcon.jsx';
import { PreviewKeyboard } from '../account/PreviewKeyboard.jsx';
import { getIdentity, saveIdentity, subscribeIdentity } from '../account/identity.js';
import { PronounPicker } from './PronounPicker.jsx';
import { BottomSheet, closeSheet } from '../../shared/BottomSheet.jsx';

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
    <BottomSheet id="profile-editor" sheetRef={sheet} title="Настройки" closeLabel="Закрыть настройки"
      onClose={() => {
        setEditing(false);
        setChanged(false);
      }}
      action={changed ? (
        <ActionButton form="profile-editor-form" type="submit">Сохранить</ActionButton>
      ) : account.provider ? (
        <ActionButton variant="quiet" onClick={accountAction}>Выйти из аккаунта</ActionButton>
      ) : (
        <ActionButton onClick={accountAction}>Войти в аккаунт</ActionButton>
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
    </BottomSheet>
  );
}
