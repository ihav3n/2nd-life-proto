import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { VolumePortrait } from '/src/features/profile/volume/VolumePortrait.jsx';
import { mountPortrait, presentPortrait } from '/src/features/profile/volume/volume.js';
import { scoreProfile } from '/src/features/profile/profile-quiz-data.js';

const params = new URLSearchParams(location.search);
const stage = document.getElementById('stage');
const question = document.getElementById('question');
const answer = params.has('quiz') ? await (await import('./question.jsx')).lastQuestion(question) : null;
const { metrics } = scoreProfile([2, 0, 2, 0, answer?.index ?? 2], '');
const root = createRoot(document.getElementById('demo-root'));
const action = createElement('button', {
  type: 'button',
  className: 'primary-button',
  onClick: () => location.assign('/?plain=1&preview=home'),
}, 'К практике');
flushSync(() => root.render(createElement(VolumePortrait, { id: 'portrait' }, action)));

const portrait = document.getElementById('portrait');
if (answer || params.has('replay')) {
  stage.inert = true;
  await presentPortrait(stage, question, portrait, metrics, answer?.origin ?? .68);
  answer?.dispose();
  stage.inert = false;
  portrait.querySelector('h1').focus({ preventScroll: true });
} else {
  question.hidden = true;
  mountPortrait(portrait, metrics);
}
