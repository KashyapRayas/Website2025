import { askForTilt, isPhone, tiltNeedsPermission, watchPhoneTilt } from './phoneTilt';

const FULL_DEG = 9; // the same range as hovering a card on desktop
const EASE = 7;
const SETTLED = 0.002;

const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// All cards share one sensor and one loop, and only the ones on screen are moved
const cards = new Map(); // element -> { base, isVisible }
const aim = { x: 0, y: 0 };
const lean = { x: 0, y: 0 };
let observer = null;
let stopWatching = null;
let frame = 0;
let last = 0;
let hasAsked = false;

const place = (element, base) => {
  // A face-down card is turned around, so its up and down are mirrored
  const down = lean.y * FULL_DEG * (base ? 1 : -1);
  element.style.transform = `perspective(1000px) rotateY(${(base + lean.x * FULL_DEG).toFixed(2)}deg) rotateX(${down.toFixed(2)}deg)`;
};

const tick = (now) => {
  const step = 1 - Math.exp(-EASE * Math.min((now - last) / 1000, 1 / 20));
  last = now;
  lean.x += (aim.x - lean.x) * step;
  lean.y += (aim.y - lean.y) * step;
  cards.forEach(({ base, isVisible }, element) => { if (isVisible) place(element, base); });
  const isSettled = Math.abs(aim.x - lean.x) + Math.abs(aim.y - lean.y) < SETTLED;
  frame = isSettled ? 0 : requestAnimationFrame(tick);
};

const wake = () => {
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
};

const watch = () => {
  stopWatching?.();
  stopWatching = watchPhoneTilt((tilt) => {
    Object.assign(aim, tilt);
    wake();
  });
};

const start = () => {
  observer = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      const card = cards.get(target.firstElementChild);
      if (card) card.isVisible = isIntersecting;
    });
    wake();
  }, { rootMargin: '80px' });
  watch();
};

const stop = () => {
  observer.disconnect();
  observer = null;
  stopWatching();
  stopWatching = null;
  cancelAnimationFrame(frame);
  frame = 0;
  Object.assign(aim, { x: 0, y: 0 });
  Object.assign(lean, { x: 0, y: 0 });
};

// Tilts a card with the phone. base is 180 for a card lying face down.
export function addTiltingCard(element, base) {
  if (!isPhone() || prefersCalm()) return undefined;
  if (!observer) start();
  element.style.transition = 'none';
  cards.set(element, { base, isVisible: false });
  // The container stays flat, so unlike the card it can be measured reliably
  const container = element.parentElement;
  observer.observe(container);
  return () => {
    observer.unobserve(container);
    cards.delete(element);
    if (!cards.size) stop();
  };
}

// iPhones only share motion after a tap
export function askForCardTilt() {
  if (hasAsked || !tiltNeedsPermission() || prefersCalm()) return;
  hasAsked = true;
  askForTilt().then((isAllowed) => { if (isAllowed && observer) watch(); });
}
