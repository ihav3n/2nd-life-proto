import { profileAxes } from './profile-chart.js';

export function ProfileMetrics({ id, hidden = false }) {
  return (
    <dl className={id} id={id} hidden={hidden}>
      {profileAxes.map(([key, label]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd data-metric={key}></dd>
        </div>
      ))}
    </dl>
  );
}
