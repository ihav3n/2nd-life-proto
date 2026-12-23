import { interfaceCopy } from '../../../shared/interface-copy.js';
import { NavButton } from '../../../shared/NavButton.jsx';
import { NavIcon } from '../../../shared/NavIcon.jsx';

function MetricScroll({ children }) {
  return (
    <div className="metric-scroll" inert>
      <div className="metric-intro">
        {children}
        <button type="button" className="text-button metric-cue" aria-controls="metric-progress">
          Ваш прогресс
          <NavIcon name="down" size={18} />
        </button>
      </div>
      <section className="metric-progress" id="metric-progress" aria-label="Ваш прогресс" tabIndex="-1">
        <h3 className="metric-change" />
        <div className="metric-ruler" aria-hidden="true">
          <i className="metric-before" />
          <i className="metric-now" />
        </div>
        <div className="metric-comparison">
          <span className="metric-previous" />
          <span className="metric-current" />
        </div>
        <h3 className="metric-next">Что попробовать</h3>
        <p className="metric-guidance" />
      </section>
    </div>
  );
}

export function VolumePortrait({ id, children, titleId, showTitle = true, withProgress = false }) {
  const detail = (
    <section className="volume-detail" id={id + '-detail'} inert aria-label="Объяснение показателя">
      <div className="readouts" aria-live="polite" aria-atomic="true" />
      <div className="switch">
        <NavButton icon="back" aria-label="Предыдущее качество" />
        <NavButton icon="next" aria-label="Следующее качество" />
      </div>
    </section>
  );
  return (
    <div id={id} className="volume-portrait">
      {showTitle && <header data-dw-skip="">
        <h1 tabIndex="-1" id={titleId}>Ваш портрет общения</h1>
      </header>}
      <NavButton icon="back" className="back" aria-label="Вернуться к портрету" hidden />
      <section className="volume-scene" aria-label="Объёмная карта качеств" aria-describedby={id + '-hint'}>
        <canvas data-dw-live="" aria-hidden="true" />
        <div className="axes" data-dw-skip="" />
      </section>
      <p className="volume-hint" id={id + '-hint'} data-dw-skip="">{interfaceCopy('Вращайте карту или нажмите на плюс')}</p>
      {withProgress ? <MetricScroll>{detail}</MetricScroll> : detail}
      <footer data-dw-skip="">{children}</footer>
    </div>
  );
}
