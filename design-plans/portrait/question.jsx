import { createRoot } from 'react-dom/client';
import { makeCaseMotif } from '/src/shared/case-motifs.js';
import { NavIcon } from '/src/shared/NavIcon.jsx';
import { QUIZ_SCENES } from '/src/features/profile/profile-quiz-data.js';

// A short path to the final tap.
export function lastQuestion(container) {
  const scene = QUIZ_SCENES.at(-1);
  const steps = QUIZ_SCENES.length + 1;
  const root = createRoot(container);
  return new Promise(resolve => {
    function choose(button, index) {
      if (container.inert) return;
      container.inert = true;
      button.dataset.chosen = '';
      const box = button.getBoundingClientRect();
      const origin = (box.top + box.height/2 - container.getBoundingClientRect().top) / container.clientHeight;
      resolve({ index, origin, dispose: () => root.unmount() });
    }
    root.render(
      <section className="profile-quiz space-view" data-panel="questions">
        <div className="quiz-questions">
          <header className="quiz-header">
            <span />
            <div className="progress-track" role="progressbar" aria-label="Прогресс теста"
              aria-valuenow={steps} aria-valuemax={steps}>
              {Array.from({length:steps}, (_,i) => <span key={i} data-reached="" />)}
            </div>
            <button className="icon-button" aria-label="Закрыть тест" onClick={() => location.assign('./volume.html')}>
              <NavIcon name="close" />
            </button>
          </header>
          <div className="quiz-question-body">
            <div className="quiz-prompt">
              <div className="quiz-motif" ref={node => { node?.replaceChildren(makeCaseMotif('hourglass')); }} />
              <h1>{scene.title}</h1>
              <p>{scene.context}</p>
            </div>
            <div className="quiz-answers">
              {scene.answers.map(([text], i) =>
                <button key={text} className="quiz-option" onClick={event => choose(event.currentTarget,i)}>{text}</button>)}
            </div>
          </div>
        </div>
      </section>
    );
  });
}
