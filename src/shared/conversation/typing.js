// Delays before each grapheme: a steady pace within a word, then a short breath.
// Randomness changes the rhythm without changing or correcting the actual text.
export function createTypingCadence(characters, role = 'user', random = Math.random) {
  if (!characters.length) return [];
  const speaker = role === 'speaker';
  const between = (min, max) => min + random() * (max - min);
  const base = speaker ? 46 : 64;
  let wordPace = between(.84, 1.12);
  let fluctuation = 1;
  let lettersInWord = 0;
  let wordsSinceBreath = 0;

  return characters.map((character, index) => {
    if (index === 0) return Math.round(speaker ? between(120, 220) : between(170, 290));
    const previous = characters[index - 1];
    const afterSpace = /\s/u.test(previous);
    const afterPunctuation = /[,;:.!?…—–]/u.test(previous);
    if (afterSpace) {
      wordPace = between(.84, 1.12);
      lettersInWord = 0;
      wordsSinceBreath += 1;
    } else lettersInWord += 1;

    // Adjacent keystrokes share a pace, instead of jittering independently.
    fluctuation = fluctuation * .58 + between(.72, 1.28) * .42;
    const burst = lettersInWord >= 2 ? .82 : 1;
    let delay = base * wordPace * fluctuation * burst;
    if (character.toLowerCase() === previous.toLowerCase()) delay *= .75;

    if (/[.!?…]/u.test(previous)) {
      delay += speaker ? between(250, 380) : between(320, 480);
      wordsSinceBreath = 0;
    } else if (afterPunctuation) {
      delay += speaker ? between(140, 230) : between(190, 310);
      wordsSinceBreath = 0;
    } else if (afterSpace && !/[,;:.!?…—–]/u.test(characters[index - 2] || '')) {
      delay += speaker ? between(35, 75) : between(55, 110);
      if (wordsSinceBreath >= 3 && random() < .12) {
        delay += between(120, 220);
        wordsSinceBreath = 0;
      }
    }
    return Math.round(Math.max(22, Math.min(650, delay)));
  });
}

export function prepareTypedLine(line, text) {
  const characters = typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter('ru', { granularity: 'grapheme' }).segment(text)].map(part => part.segment)
    : Array.from(text);
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');
  // Use a layout-only copy via CSS so partial lines can centre as they type
  // without moving the message frame or doubling its announced text.
  const measure = document.createElement('span');
  measure.className = 'stream-measure';
  measure.dataset.text = text;
  measure.setAttribute('aria-hidden', 'true');
  const letters = characters.map((character) => {
    const letter = document.createElement('span');
    letter.className = 'stream-character';
    letter.textContent = character;
    visual.append(letter);
    return letter;
  });
  line.setAttribute('aria-busy', 'true');
  line.replaceChildren(measure, visual);
  let position = 0;
  return {
    characters,
    revealThrough(end) {
      // A trailing nonbreaking space shifts a centered line by half a glyph.
      // Reveal it with the next letter, keeping the original typing cadence.
      if (characters[end - 1] === '\u00a0') end -= 1;
      for (; position < end; position += 1) letters[position].classList.add('is-visible');
    },
    finish() {
      line.textContent = text;
      line.setAttribute('aria-busy', 'false');
    },
  };
}

export function playTypedLine(line, text, { role, maxDuration = Infinity, onProgress, onFinish } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    line.textContent = text;
    onFinish?.();
    return;
  }
  const typed = prepareTypedLine(line, text);
  let duration = 0;
  const timings = createTypingCadence(typed.characters, role).map(delay => (duration += delay));
  const speed = Math.max(1, duration / maxDuration);
  const start = performance.now();
  let frameId;
  let position = 0;
  function frame(now) {
    const elapsed = (now - start) * speed;
    const previous = position;
    while (position < timings.length && timings[position] <= elapsed) position += 1;
    typed.revealThrough(position);
    if (previous !== position) onProgress?.(typed.characters.slice(0, position).join(''));
    if (position < timings.length) frameId = requestAnimationFrame(frame);
    else {
      typed.finish();
      onFinish?.();
    }
  }
  frameId = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(frameId);
}
