export function Review() {
  return (
    <section
      className="review space-view"
      id="review"
      data-scene-panel="review"
      hidden
      aria-labelledby="review-title"
    >
      <div className="review-art" id="review-art" aria-hidden="true"></div>
      <p className="eyebrow">Разговор завершён</p>
      <div className="review-content">
        <h1 id="review-title" tabIndex="-1"></h1>
        <div className="review-summary" id="review-summary"></div>
        <div className="review-insight">
          <h2 id="review-insight-title">Что помогло</h2>
          <p id="review-takeaway"></p>
        </div>
      </div>
      <div className="review-actions">
        <button className="primary-button" id="restart-button" type="button">
          Попробовать ещё раз
        </button>
        <button className="text-button" id="reflect-review-button" type="button">
          Разобрать в рефлексии
        </button>
        <button className="text-button" id="back-to-home-button" type="button">
          Выйти из практики
        </button>
      </div>
    </section>
  );
}
