import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import styles from './Introduction.module.css';
import { INTRO } from './portrait/speech';

const NAME = ['Kashyap', 'Rayas.'];
const NARRATOR_DELAY_MS = 800; // lets the mute land before anyone else speaks
const ALL = { words: INTRO.length, muted: true };

// What he says, one word at a time as the portrait says it. Unsaid words are only transparent,
// so nothing moves as they appear and screen readers get the full text from the start.
const Introduction = forwardRef(({ className, spoken, onSilenced }, ref) => {
  const [speech, setSpeech] = useState(spoken ? { words: 0, muted: false } : ALL);
  const replay = useRef(null);
  useImperativeHandle(ref, () => ({
    show: setSpeech,
    onReplay: (play) => { replay.current = play; },
  }), []);

  useEffect(() => {
    if (!speech.muted) return;
    const timer = setTimeout(() => onSilenced?.(), spoken ? NARRATOR_DELAY_MS : 0);
    return () => clearTimeout(timer);
  }, [speech.muted, spoken, onSilenced]);

  return (
    <h2 className={className}>
      {INTRO.map((word, i) => (
        <span key={i} style={{ color: NAME.includes(word) ? undefined : 'inherit', opacity: i < speech.words ? 1 : 0 }}>{word} </span>
      ))}
      {/* Browsers keep the intro silent until the first click, so this is how most people get to hear it */}
      <button
        type="button"
        className={styles.muted}
        disabled={!speech.muted}
        aria-label="Muted. Play the introduction again with sound"
        onClick={() => replay.current?.()}
        style={{
          clipPath: speech.muted ? 'inset(0 0)' : 'inset(0 50%)',
          transition: speech.muted ? 'clip-path 0.3s cubic-bezier(0.23, 1, 0.32, 1)' : 'none',
        }}
      >
        [ muted ]
      </button>
    </h2>
  );
});

export default Introduction;
