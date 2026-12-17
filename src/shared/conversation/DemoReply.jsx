import { isTestFrame } from '../../preview/preview-environment.js';

export function DemoReply() {
  if (!isTestFrame()) {
    return (
      <form className="talk-native">
        <label className="talk-answer">
          <span className="talk-author">Вы</span>
          <textarea className="talk-line" rows={1} aria-label="Ваш ответ" placeholder="Ваш ответ" autoComplete="off" />
        </label>
        <button className="talk-send" type="submit" disabled>
          Отправить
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
