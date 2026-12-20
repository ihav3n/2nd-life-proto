import { interfaceCopy } from '../../../shared/interface-copy.js';
import { NavIcon } from '../../../shared/NavIcon.jsx';

export function VolumePortrait({ id, children, titleId, showTitle = true }) {
  return (
    <div id={id} className="volume-portrait">
      {showTitle && <header data-dw-skip="">
        <h1 tabIndex="-1" id={titleId}>Ваш портрет общения</h1>
      </header>}
      <button type="button" className="back icon-button" aria-label="Вернуться к портрету" hidden>
        <NavIcon name="back" />
      </button>
      <section className="volume-scene" aria-label="Объёмная карта качеств" aria-describedby={id + '-hint'}>
        <canvas data-dw-live="" aria-hidden="true" />
        <div className="axes" data-dw-skip="" />
      </section>
      <p className="volume-hint" id={id + '-hint'} data-dw-skip="">{interfaceCopy('Вращайте карту или нажмите на плюс')}</p>
      <section className="volume-detail" id={id + '-detail'} inert aria-label="Объяснение показателя">
        <div className="readouts" aria-live="polite" aria-atomic="true" />
        <div className="switch">
          <button type="button" aria-label="Предыдущее качество"><NavIcon name="back" size={24} /></button>
          <button type="button" aria-label="Следующее качество"><NavIcon name="next" size={24} /></button>
        </div>
      </section>
      <footer data-dw-skip="">{children}</footer>
    </div>
  );
}
