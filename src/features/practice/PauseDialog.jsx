export function PauseDialog() {
  return (
    <dialog className="pause-dialog" id="pause-dialog" aria-labelledby="pause-title">
      <div className="pause-content">
        <h1 id="pause-title">Выйти из разговора?</h1>
        <button className="primary-button" id="pause-home-button" type="button">
          Выйти
        </button>
        <button className="pause-resume-button" id="resume-button" type="button">
          Продолжить разговор
        </button>
        <button className="text-button" id="reset-button" type="button">
          Начать заново
        </button>
      </div>
    </dialog>
  );
}
