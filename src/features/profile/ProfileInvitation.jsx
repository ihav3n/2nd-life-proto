import { interfaceCopy } from '../../shared/interface-copy.js';
import { mountPreview } from './volume/preview.js';

export function ProfileInvitation({ id }) {
  return (
    <div className="quiz-offer-card" id={id + '-card'}>
      <div className="quiz-chart" aria-hidden="true">
        <canvas className="portrait-preview" ref={mountPreview} />
      </div>
      <div className="onboarding-card-copy">
        <h1 id={id + '-title'} tabIndex="-1">
          {interfaceCopy('Составьте свой профиль')}
        </h1>
        <p>{interfaceCopy('Ответьте на вопросы о пяти ситуациях и получите свой портрет общения')}</p>
      </div>
    </div>
  );
}
