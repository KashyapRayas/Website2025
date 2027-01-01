import { askForTilt, isPhone, tiltNeedsPermission, watchPhoneTilt } from './phoneTilt';

const FULL_HANG = 0.5; // radians, a phone tilted by about 30 degrees
const clamp = (v) => Math.min(1.2, Math.max(-1.2, v));

// How far things lean, about -1 to 1: the tilt of a phone, or on a laptop how far the cursor is to the side of el.
// lookX and lookY point at the viewer: towards the cursor, or back at whoever is tilting the phone.
export function watchSway(el, onSway) {
  if (isPhone()) {
    const watch = () => watchPhoneTilt(({ hang, y }) => {
      const x = clamp(hang / FULL_HANG);
      onSway({ x, lookX: -x, lookY: -clamp(y) });
    });
    let stop = watch();
    let isWatching = true;
    const ask = () => {
      if (!tiltNeedsPermission()) return;
      askForTilt().then((isAllowed) => {
        if (!isAllowed || !isWatching) return;
        stop();
        stop = watch();
      });
    };
    el.addEventListener('click', ask, { once: true });
    return () => {
      isWatching = false;
      stop();
      el.removeEventListener('click', ask);
    };
  }

  const onMove = (e) => {
    const box = el.getBoundingClientRect();
    const x = clamp((e.clientX - box.left - box.width / 2) / (window.innerWidth / 2));
    onSway({ x, lookX: x, lookY: clamp((e.clientY - box.top - box.height / 2) / (window.innerHeight / 2)) });
  };
  const onLeave = () => onSway({ x: 0, lookX: 0, lookY: 0 });
  window.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  return () => {
    window.removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
  };
}
