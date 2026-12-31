import { useEffect, useRef } from 'react';

const CORNERS = ['b1', 'b2', 'b3', 'b4'];

// locked: the font the visitor clicked, if any. The box snaps shut around the word each time it changes.
export default function Headline({ styles, font, locked = null }) {
  const boxRef = useRef(null);

  useEffect(() => {
    if (locked === null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    boxRef.current.animate(
      [{ transform: 'scale(1.07)' }, { transform: 'scale(0.985)', offset: 0.6 }, { transform: 'scale(1)' }],
      { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
  }, [locked]);

  return (
    <div className={styles['hero-text']}>
      <div ref={boxRef} className={styles['wrapper-top']}>
        <h1 style={{ fontFamily: font }}>Product</h1>
        {CORNERS.map((corner) => (
          <img key={corner} className={styles[corner]} src="/box_anchor.svg" alt="" />
        ))}
      </div>
      <h1>Designer</h1>
    </div>
  );
}
