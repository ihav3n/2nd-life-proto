import { useRef, useSyncExternalStore } from 'react';
import { NavIcon } from '../../shared/NavIcon.jsx';
import { getIdentity, saveIdentity, subscribeIdentity } from './identity.js';

export function AccountHeader({ navigate }) {
  const account = useSyncExternalStore(subscribeIdentity, getIdentity);
  const settings = useRef(null);

  function leaveSettings(destination) {
    settings.current.close();
    navigate(destination);
  }

  return (
    <>
      <header className="profile-heading" data-anonymous={!account.name || undefined}>
        <button className="icon-button" id="profile-edit-button" type="button" aria-label="Редактировать профиль">
          <NavIcon name="edit" size={19} />
        </button>
        <div>
          <h1 id="profile-title" title={account.name} tabIndex="-1">{account.name || 'Профиль'}</h1>
          <p id="profile-pronouns" hidden></p>
        </div>
        {account.provider ? (
          <button className="icon-button" type="button" aria-label="Настройки" aria-haspopup="dialog"
            onClick={event => {
              event.currentTarget.focus({ preventScroll: true });
              settings.current.showModal();
            }}>
            <NavIcon name="settings" />
          </button>
        ) : (
          <button type="button" className="profile-login" onClick={() => navigate('signup')}>Войти</button>
        )}
      </header>
      <dialog className="account-settings" ref={settings} aria-labelledby="settings-title"
        onClick={event => { if (event.target === event.currentTarget) settings.current.close(); }}>
        <div className="settings-sheet">
          <header>
            <h2 id="settings-title">Настройки</h2>
            <button className="icon-button" type="button" aria-label="Закрыть настройки" onClick={() => settings.current.close()}>
              <NavIcon name="close" />
            </button>
          </header>
          <h3>Аккаунт</h3>
          <button type="button" className="settings-row" onClick={() => leaveSettings('profile-edit')}>
            <span>{account.name}<small>{account.email}</small></span>
            <NavIcon name="edit" size={18} />
          </button>
          <h3>Приложение</h3>
          <button type="button" className="settings-row" onClick={() => leaveSettings('quiz')}>
            Тест для профиля <NavIcon name="next" size={17} />
          </button>
          <button type="button" className="settings-row" onClick={() => leaveSettings('intro')}>
            Знакомство с э́мси <NavIcon name="next" size={17} />
          </button>
          <button type="button" className="text-button settings-signout" onClick={() => {
            settings.current.close();
            saveIdentity({});
            document.getElementById('profile-title').focus({ preventScroll: true });
          }}>Выйти из аккаунта</button>
        </div>
      </dialog>
    </>
  );
}
