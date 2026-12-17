import { makeProfileChart } from './profile-chart.js';

export function ProfileInvitation({ id, empty = false }) {
  function chartRef(node) {
    if (node) node.replaceChildren(makeProfileChart(empty ? null : undefined));
  }
  return (
    <div className="quiz-offer-card" id={id + '-card'}>
      <div className="quiz-chart" aria-hidden="true" ref={chartRef} />
      <div className="onboarding-card-copy">
        <h1 id={id + '-title'} tabIndex="-1">
          Составьте свой профиль
        </h1>
        <p>Ответьте на вопросы о пяти ситуациях и получите свой портрет общения.</p>
      </div>
    </div>
  );
}
