import { isTestFrame } from '../../preview/preview-environment.js';

export function DemoReply() {
  if (!isTestFrame()) {
    return (
      <form className="talk-native">
        <input type="text" aria-label="Ваш ответ" placeholder="Ваш ответ" enterKeyHint="send" autoComplete="off" />
        <button className="talk-send" type="submit" aria-label="Отправить" disabled>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 20V4m-7 7 7-7 7 7" />
          </svg>
        </button>
      </form>
    );
  }

  return (
    <>
      <button className="text-button talk-reply" type="button">
        Написать
      </button>
      <div className="talk-keyboard-panel" hidden>
        <div className="talk-keyboard-toolbar">
          <button className="text-button talk-cancel" type="button">
            Отмена
          </button>
          <button className="talk-send" type="button" disabled>
            Отправить
          </button>
        </div>
        <button className="talk-keyboard" type="button" aria-label="Напечатать ответ">
          <img src="/assets/keyboard.png" alt="" width="1206" height="996" draggable="false" />
        </button>
      </div>
    </>
  );
}
