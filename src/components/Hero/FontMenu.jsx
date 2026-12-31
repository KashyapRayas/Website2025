import { useCallback, useEffect, useRef, useState } from 'react';
import { FONTS } from './portrait/fonts';

const DEFAULT_PROMPT = 'Choose a font with me';
const SETTLED_PROMPT = 'One must imagine Kashyap happy';
const REST_MS = 220; // how long the cursor must stay on a font before he comments

// All of these have to fit on one line of the field, about 34 characters
const OPINIONS = {
  'Abril Fatface': 'Bit loud for a shy guy',
  Lobster: 'Are we opening a seafood place?',
  Lora: 'Reads like a nice old novel',
  Merriweather: 'Sounds like a weather report',
  Montserrat: 'Safe. Very safe.',
  Oswald: 'Why is it holding its breath?',
  Pacifico: "Surf's up, I guess",
  'Roboto Flex': 'Beep boop. Next.',
  Stara: "Now that's the one",
};

// What he says in the first, second and third round of the argument
const REMARKS = {
  locked: ['Hmm. Are you sure?', 'Again? Really?', "You're not letting go, are you?"],
  pulling: ['Let me just fix that...', 'Nope. Heave!', 'Come... on... you...'],
  won: ['There. Much better.', 'There. Much better.', 'See? Stara. Trust me.'],
  gaveUp: "Fine. It's your portfolio.",
  agreed: 'Finally. Someone with taste.',
  released: 'Back to fishing, then',
};

const remarkFor = ({ event, round }) => (Array.isArray(REMARKS[event]) ? REMARKS[event][round] : REMARKS[event]);
const CLEAR_MS = 380;
const TYPE_DELAY_MS = 560;
const CHAR_MS = 48;

export default function FontMenu({ styles, listRef, active, argument, onPick, onLock, onHoverList }) {
  const [searchHover, setSearchHover] = useState(false);
  const [prompt, setPrompt] = useState({ text: DEFAULT_PROMPT, selected: false, caret: false });
  const timers = useRef([]);
  const rest = useRef(null);
  const commented = useRef(false); // his last words were about a font being previewed

  // Selects the current text, clears it, then types the new one
  const typePrompt = useCallback((text, keepCaret) => {
    timers.current.forEach(clearTimeout);
    setPrompt((prev) => ({ ...prev, selected: true, caret: false }));
    timers.current = [setTimeout(() => setPrompt({ text: '', selected: false, caret: true }), CLEAR_MS)];
    for (let i = 1; i <= text.length; i++) {
      timers.current.push(setTimeout(() => setPrompt({ text: text.slice(0, i), selected: false, caret: true }), TYPE_DELAY_MS + i * CHAR_MS));
    }
    if (!keepCaret) {
      timers.current.push(setTimeout(() => setPrompt({ text, selected: false, caret: false }), TYPE_DELAY_MS + text.length * CHAR_MS + 120));
    }
  }, []);

  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    clearTimeout(rest.current);
  }, []);

  useEffect(() => {
    if (!argument.event) return;
    clearTimeout(rest.current);
    commented.current = false;
    const timer = setTimeout(() => typePrompt(remarkFor(argument), false), 0);
    return () => clearTimeout(timer);
  }, [argument, typePrompt]);

  const preview = (i) => {
    onPick(i);
    clearTimeout(rest.current);
    rest.current = setTimeout(() => {
      commented.current = true;
      typePrompt(OPINIONS[FONTS[i]], true);
    }, REST_MS);
  };

  const leaveList = () => {
    onHoverList(false);
    clearTimeout(rest.current);
    if (!commented.current) return; // let him finish what he was saying about the click
    commented.current = false;
    if (argument.locked === null) typePrompt(DEFAULT_PROMPT, false);
    else typePrompt(argument.settled ? SETTLED_PROMPT : remarkFor(argument), false);
  };

  return (
    <div className={styles['font-menu']}>
      <div className={styles['top']}>
        <div className={styles['top-top']}>
          Fonts
          <div className={styles['top-top-right']}>
            <img src="/icons/figma_apply.png" alt="" />
            <img src="/icons/figma_cancel.png" alt="" />
          </div>
        </div>
        <div className={styles['top-bot']} onMouseEnter={() => setSearchHover(true)} onMouseLeave={() => setSearchHover(false)}>
          <img src="/icons/figma_search.png" alt="" />
          {searchHover ? 'I lied. Sorry :(' : 'Search fonts'}
        </div>
      </div>

      <div className={styles['mid']}>
        <div className={styles['mid-top']}>
          <span className={prompt.selected ? styles['mid-top-selected'] : undefined}>{prompt.text}</span>
          {prompt.caret && <span className={styles['mid-top-cursor']}>▌</span>}
        </div>
      </div>

      <div
        ref={listRef}
        className={styles['bot']}
        onMouseEnter={() => onHoverList(true)}
        onMouseLeave={leaveList}
      >
        {FONTS.map((font, i) => (
          <button
            type="button"
            key={font}
            aria-pressed={i === argument.locked}
            className={styles[i === active ? 'font-wrapper-active' : 'font-wrapper']}
            style={{ fontFamily: font }}
            onMouseEnter={() => preview(i)}
            onClick={() => onLock(i)}
          >
            <svg className={styles['font-check']} width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden="true">
              <path d="M1 4L3.8 6.8L9 1.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {font}
          </button>
        ))}
      </div>
    </div>
  );
}
