import { brandName } from '../../shared/interface-copy.js';
import { useId, useRef } from 'react';
import { ActionButton } from '../../shared/ActionButton.jsx';
import { NavButton } from '../../shared/NavButton.jsx';
import { NavIcon } from '../../shared/NavIcon.jsx';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#4285f4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z" />
      <path fill="#34a853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#fbbc05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88Z" />
      <path fill="#ea4335" d="M12 5.37c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.54 10.54 0 0 0 12 1a11 11 0 0 0-9.85 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true">
      <path d="M16.5 1c.1 1.4-.5 2.8-1.3 3.7-.9 1-2.1 1.7-3.5 1.6-.1-1.3.5-2.7 1.4-3.6A5.3 5.3 0 0 1 16.5 1ZM20.8 8.3c-3.6 2.1-3.3 7 .6 8.6-.4 1.2-1 2.3-1.8 3.4-1 1.4-2 2.7-3.6 2.7-1.4 0-2-1-4-1s-2.7 1-4 1c-1.5 0-2.6-1.5-3.6-3C1.5 15.7 1 10.3 4 7.7a5.3 5.3 0 0 1 3.8-1.6c1.5 0 3.1 1.1 4.1 1.1 1 0 2.7-1.2 4.6-1.2 1.5 0 3.2.6 4.3 2.3Z" />
    </svg>
  );
}

function Disclosure({ label, title, children }) {
  const dialog = useRef(null);
  const titleId = useId();
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={event => {
        event.currentTarget.focus({ preventScroll: true });
        dialog.current.showModal();
      }}>{label}</button>
      <dialog className="account-settings" ref={dialog} aria-labelledby={titleId}
        onClick={event => { if (event.target === event.currentTarget) dialog.current.close(); }}>
        <div className="settings-sheet">
          <header>
            <h2 id={titleId}>{title}</h2>
            <NavButton icon="close" aria-label="Закрыть" onClick={() => dialog.current.close()} />
          </header>
          {children}
        </div>
      </dialog>
    </>
  );
}

export function Providers({ choose }) {
  return (
    <div className="signup-providers">
      <ActionButton onClick={() => choose('google')}><GoogleMark />Войти через Google</ActionButton>
      <ActionButton variant="secondary" onClick={() => choose('apple')}><AppleMark />Войти через Apple</ActionButton>
      <ActionButton variant="secondary" onClick={() => choose('email')}><NavIcon name="email" />Войти по почте</ActionButton>
      <div className="signup-consent">
        Продолжая, вы соглашаетесь с{' '}
        <Disclosure label="условиями" title="Условия использования">
          <p>Вы пробуете прототип {brandName}. Вход через Google и Apple работает на примере вымышленного адреса.</p>
          <p>Для входа по почте укажите тестовый адрес и введите любые 6 цифр. Письмо мы не отправляем.</p>
        </Disclosure>{' и '}
        <Disclosure label="политикой конфиденциальности" title="Политика конфиденциальности">
          <p>Прототип хранит имя, возраст, адрес почты и способ входа только в этом браузере. На стенде данные доступны до закрытия вкладки.</p>
          <p>Чтобы удалить данные регистрации, выйдите из аккаунта в настройках профиля. Результаты опроса сохранятся.</p>
        </Disclosure>
      </div>
    </div>
  );
}
