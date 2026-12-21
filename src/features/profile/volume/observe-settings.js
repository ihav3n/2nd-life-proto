// Retain the last illuminated frame behind the frosted settings panel.
export function observeProfileSettings(portrait, update) {
  const editor = portrait.closest('#profile-screen')?.parentElement.querySelector('#profile-editor');
  if (!editor) return () => {};
  const observer = new MutationObserver(() => update(editor.open));
  observer.observe(editor, { attributeFilter: ['open'] });
  update(editor.open);
  return () => observer.disconnect();
}
