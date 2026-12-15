export function DemoReply() {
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
