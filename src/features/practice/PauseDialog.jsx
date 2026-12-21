import { ActionButton } from '../../shared/ActionButton.jsx';

export function PauseDialog() {
  return (
    <dialog className="pause-dialog" id="pause-dialog" aria-labelledby="pause-title">
      <div className="pause-content">
        <h1 id="pause-title">Выйти из разговора?</h1>
        <ActionButton id="pause-home-button">
          Выйти
        </ActionButton>
        <ActionButton variant="outline" className="pause-resume-button" id="resume-button">
          Продолжить разговор
        </ActionButton>
        <button className="text-button" id="reset-button" type="button">
          Начать заново
        </button>
      </div>
    </dialog>
  );
}
