export const INTRO =
  "Well hello there! I'm Kashyap Rayas. I architect 0‑1 products that are intuitive for users and straightforward for developers. I als-".split(' ');

const PAUSE_S = 0.16; // a breath after each phrase
const ENDS = /[.!]$/;
const BREATHS = /^(products|users)$/; // breaks the long sentence into short phrases
// Small words appear without a sound. Voicing every word made the babble long and tiring.
const SILENT = /^(i|i'm|0.1|that|are|for|and)$/i;
const SILENT_S = 0.08;
const MOST_SOUNDS = 2; // per word

// The vowels of a word, one for each sound he makes
const vowelsIn = (text) => {
  const spelled = text.toLowerCase().replace(/e?\W*$/, '');
  return [...spelled.matchAll(/([aeiouy])[aeiouy]*/g)].slice(0, MOST_SOUNDS).map(([, vowel]) => vowel);
};

// When each word starts, how long it lasts, and how far through its sentence it falls (0 to 1).
// Important words are longer and lean on their first syllable, which is what makes it sound like speech.
let clock = 0;
let first = 0;
export const WORDS = INTRO.map((text, i) => {
  if (ENDS.test(INTRO[i - 1] ?? '')) first = i;
  const end = INTRO.findIndex((word, j) => j >= i && ENDS.test(word));
  const last = end < 0 ? INTRO.length - 1 : end;
  const closes = ENDS.test(text);
  const rests = closes || BREATHS.test(text);
  const silent = SILENT.test(text);
  const syllables = (silent ? [] : vowelsIn(text)).map((vowel, k) => {
    const stress = k === 0 ? 1 : 0.35;
    const length = 0.085 + 0.065 * stress;
    return { vowel, stress, length };
  });
  if (closes && !silent) syllables.at(-1).length += 0.07; // people stretch the end of a sentence
  const duration = silent ? SILENT_S : syllables.reduce((sum, { length }) => sum + length, 0);
  const word = {
    text,
    syllables,
    start: clock,
    duration,
    closes,
    rests,
    progress: (i - first) / Math.max(1, last - first),
    size: silent ? 0 : 0.65 + 0.3 * Math.abs(Math.sin(i * 12.9898)), // how wide his mouth opens
  };
  clock += duration + (rests ? PAUSE_S : 0);
  return word;
});

export const SPOKEN_S = clock - 0.03; // cut off with his mouth still open

export const wordAt = (t) => Math.max(0, WORDS.findLastIndex((word) => t >= word.start));

// Mouth size for a moment of speech: one soft open and close per word, shut during pauses
export const chatterAt = (t) => {
  if (t < 0) return 0;
  const { start, duration, size } = WORDS[wordAt(t)];
  return size * Math.sin(Math.min(1, (t - start) / duration) * Math.PI) ** 2;
};
