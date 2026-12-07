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
