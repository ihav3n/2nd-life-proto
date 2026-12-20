import { isTestFrame } from '../../preview/preview-environment.js';

export function DemoReply({ placeholder }) {
  if (!isTestFrame()) {
    return (
      <form className="talk-native">
        <label className="talk-answer">
          <textarea rows={1} aria-label="Ваш ответ" placeholder={placeholder} autoComplete="off" />
        </label>
        <button className="talk-send" type="submit">
          Отправить
        </button>
      </form>
    );
  }

  return (
    <>
      <button className="text-button talk-reply" type="button">
        Ответить
      </button>
      <div className="talk-keyboard-panel" data-placeholder={placeholder} hidden>
        <div className="talk-keyboard-toolbar">
          <button className="talk-send" type="button">
            Вставить пример
          </button>
        </div>
        <button className="talk-keyboard" type="button" aria-label="Вставить пример ответа">
          <img src="/assets/keyboard.png" alt="" width="1206" height="996" draggable="false" />
        </button>
      </div>
    </>
  );
}
