export function mountReview(panel) {
  const scroll = panel.querySelector('.review-scroll');
  const wording = panel.querySelector('.review-wording');
  const phrase = panel.querySelector('#review-takeaway');
  const note = panel.querySelector('#review-note');
  let options = [];
  let index = 0;
  let transition;

  function showPhrase(animate = false) {
    const entry = options[index];
    phrase.textContent = entry.phrase;
    note.textContent = entry.note;
    scroll.scrollTop = 0;
    transition?.cancel();
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      transition = wording.animate([{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: 'none' }],
        { duration: 220, easing: 'cubic-bezier(.22,.85,.25,1)' });
    }
  }

  panel.querySelector('#review-next').addEventListener('click', event => {
    index = (index + 1) % options.length;
    showPhrase(event.detail > 0);
  });

  return {
    show(dialogue) {
      panel.querySelector('#review-title').textContent = dialogue.label;
      options = dialogue.review;
      index = 0;
      showPhrase();
    },
    hide() {
      options = [];
      transition?.cancel();
      phrase.textContent = '';
    },
  };
}
