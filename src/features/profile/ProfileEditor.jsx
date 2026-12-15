export function ProfileEditor() {
  return (
    <section
      className="profile-editor space-view"
      id="profile-editor"
      data-scene-panel="profile-edit"
      aria-labelledby="profile-editor-title"
      hidden
    >
      <header className="space-conversation-header">
        <button className="space-back" id="profile-editor-back" type="button" aria-label="Назад в профиль">
          <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
            <path
              d="M18 8H3m5-5L3 8l5 5"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <h1 id="profile-editor-title" tabIndex="-1">
          Данные профиля
        </h1>
      </header>
      <form id="profile-editor-form" className="profile-editor-form">
        <label htmlFor="profile-name-input">Имя</label>
        <input
          type="text"
          name="name"
          id="profile-name-input"
          maxLength="48"
          autoComplete="nickname"
          enterKeyHint="done"
          required
        />
        <fieldset>
          <legend>Местоимения</legend>
          <label>
            <input type="radio" name="pronouns" value="он/его" />
            он/его
          </label>
          <label>
            <input type="radio" name="pronouns" value="она/её" />
            она/её
          </label>
          <label>
            <input type="radio" name="pronouns" value="они/их" />
            они/их
          </label>
          <label>
            <input type="radio" name="pronouns" value="" defaultChecked />
            Не указывать
          </label>
        </fieldset>
        <button className="text-button profile-retake" id="profile-retake" type="button">
          Пройти тест заново
        </button>
        <button className="primary-button" type="submit">
          Сохранить
        </button>
      </form>
    </section>
  );
}
