import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FINGERS } from './handArt';
import { spring } from '../../utils/spring';
import { watchSway } from '../../utils/sway';

const SHORTEN = 0.11; // a lifted finger points at the viewer, so it looks shorter
const NEAR = 55; // how close the pointer gets before he pulls back, in px
gsap.registerPlugin(ScrollTrigger);

const FIST = [0.5, 0.5, 0.4, 0.36]; // how much of each finger is folded away before he reaches out
const OVERREACH = -0.05; // fingers stretch a little past the picture's edge before they close on it
const HIDDEN_Y = -70; // the arm's height while the fist is still inside the window
const PULL = 10; // how far he drags the picture up when he grabs it, in px
const LOOP_PX = 340; // scrolling this far rolls the fingers through one full wave
const ROLL_LIFT = 1.4; // how high each finger rises in the wave
const LOOPS_PER_S = 1.6; // top speed, so fast scrolling doesn't turn into flicker
const FULL_ROLL = 200; // scroll speed, in px per second, that gives the largest wave
const LEAN = 4; // degrees his hand leans towards the cursor
const FINGERTIPS = '98 186'; // the hand turns around these, so they stay on the picture
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const between = (min, max) => min + Math.random() * (max - min);

const fingerMatrix = ({ knuckle, lean }, scale, sway) => {
  const slant = (scale - 1) * lean + sway;
  return `matrix(1 0 ${slant} ${scale} ${-slant * knuckle} ${knuckle * (1 - scale)})`;
};

// Moves the four fingers and their shadows. Runs only while the hand is on screen.
// trigger: the section whose scroll makes him reach out. Without one he starts already holding on.
export function createHandRig({ hand, shadow, picture, trigger }) {
  const parts = (svg, name) => [...svg.querySelectorAll(`[data-hand="${name}"]`)];
  const fingers = parts(hand, 'finger');
  const shadows = parts(shadow, 'finger');
  const [arm] = parts(hand, 'arm');
  const [armShadow] = parts(shadow, 'arm');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const lifts = FINGERS.map(() => ({ value: 0 })); // 0 resting, 1 raised, below 0 pressing down
  const folds = FIST.map((value) => ({ value })); // 0 fully out
  const reach = { y: HIDDEN_Y };
  const wrist = { y: 0 };
  let time = 0;
  let nextFidget = 3;
  let shy = false;
  let visible = false;
  let lastScroll = window.scrollY;
  let phase = 0;
  let roll = 0; // size of the scroll wave, 0 to 1
  let pointer = null;
  const lean = spring(45, 8);
  const sway = { x: 0 };

  // Positions are fractions of the scroll, so the arm, fingers and picture can never drift apart
  const grab = gsap.timeline({ paused: true })
    .to(reach, { y: 4, duration: 0.62, ease: 'power1.inOut' }, 0);
  [0.32, 0.28, 0.36, 0.4].forEach((start, i) => {
    grab.to(folds[i], { value: OVERREACH, duration: 0.34, ease: 'power2.inOut' }, start);
    grab.to(folds[i], { value: 0, duration: 0.11, ease: 'power2.in' }, 0.76);
  });
  grab.to(reach, { y: 0, duration: 0.11, ease: 'power2.in' }, 0.76);
  if (picture) grab.fromTo(picture, { y: PULL }, { y: 0, duration: 0.11, ease: 'power2.in' }, 0.76);
  grab.set({}, {}, 1);
  const holding = () => grab.progress() > 0.87;

  let scroll = null;
  if (trigger && !calm) scroll = ScrollTrigger.create({ trigger, start: 'top bottom', end: 'top top', scrub: true, animation: grab });
  else grab.progress(1);

  const tapFinger = (i, delay = 0, height = 1) =>
    gsap.timeline({ delay })
      .to(lifts[i], { value: height, duration: 0.13, ease: 'power2.out', overwrite: true })
      .to(lifts[i], { value: -0.18, duration: 0.09, ease: 'power2.in' })
      .to(lifts[i], { value: 0, duration: 0.35, ease: 'power2.out' });

  // Little finger to index, the way people drum on a table
  const drum = () => {
    [3, 2, 1, 0].forEach((finger, i) => tapFinger(finger, i * 0.085, 0.75));
  };

  const fidget = () => {
    const pick = Math.random();
    if (pick < 0.65) drum();
    else if (pick < 0.85) [0, 0.26].forEach((delay) => tapFinger(0, delay, 0.7));
    else tapFinger(1, 0, 0.6);
  };

  // Curls up starting from the finger nearest the pointer, then comes back one finger at a time
  const setShy = (value) => {
    if (shy === value) return;
    shy = value;
    lifts.forEach((lift, i) => {
      gsap.to(lift, value
        ? { value: 1.7 - i * 0.15, duration: 0.22, delay: i * 0.03, ease: 'power3.out', overwrite: true }
        : { value: 0, duration: 0.6, delay: 0.45 + i * 0.14, ease: 'power2.inOut', overwrite: true });
    });
    gsap.to(wrist, value
      ? { y: -16, duration: 0.3, ease: 'power3.out', overwrite: true }
      : { y: 0, duration: 0.9, delay: 0.35, ease: 'power2.inOut', overwrite: true });
    nextFidget = time + between(4, 7);
  };

  // Compares with where the fingertips rest, not where they are, so pulling back can't undo itself
  const watchPointer = () => {
    if (!pointer || !holding()) return setShy(false);
    const box = hand.getBoundingClientRect();
    const scale = box.width / 375;
    const x = (pointer.x - box.left) / scale;
    const y = (pointer.y - box.top) / scale;
    const dx = Math.max(50 - x, 0, x - 146);
    const dy = Math.max(120 - y, 0, y - 198);
    setShy(Math.hypot(dx, dy) < (shy ? NEAR + 15 : NEAR));
  };

  // A wave runs through the fingers as the page scrolls, and runs backwards on the way up
  const rollFingers = (dt) => {
    const moved = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    if (!dt) return;
    const limit = LOOPS_PER_S * dt;
    phase += clamp(moved / LOOP_PX, -limit, limit) * Math.PI * 2;
    const size = holding() && !shy ? clamp(Math.abs(moved) / dt / FULL_ROLL, 0, 1) : 0;
    roll += (size - roll) * (1 - Math.exp(-(size > roll ? 7 : 3.5) * dt));
    if (roll > 0.15) nextFidget = Math.max(nextFidget, time + 1.5);
  };

  const draw = (_, deltaMs) => {
    const dt = Math.min(deltaMs, 50) / 1000;
    time += dt;
    watchPointer();
    rollFingers(dt);
    lean.step(holding() && !shy ? sway.x : 0, dt);
    if (!holding()) nextFidget = time + 2.5;
    if (!shy && time > nextFidget) {
      fidget();
      nextFidget = time + between(3.5, 7);
    }
    FINGERS.forEach((finger, i) => {
      const lift = (lifts[i].value + 0.07 * Math.sin(time * 1.3 - i * 0.8) + roll * ROLL_LIFT * Math.max(0, Math.sin(phase + i * 1.05))) * SHORTEN;
      const length = 1 - folds[i].value;
      const slant = 0.007 * Math.sin(time * 0.8 + i * 1.7);
      // Each shadow moves exactly with its finger; lagging behind looked like it was left on the picture
      const matrix = fingerMatrix(finger, length - lift, slant);
      fingers[i].setAttribute('transform', matrix);
      shadows[i].setAttribute('transform', matrix);
    });
    const y = wrist.y + 0.8 * Math.sin(time * 1.3) + roll * 1.6 * Math.sin(phase);
    const turn = `rotate(${(lean.x * LEAN).toFixed(3)} ${FINGERTIPS})`;
    arm.setAttribute('transform', `translate(0 ${reach.y + y}) ${turn}`);
    // The shadow is drawn inside the picture, so cancel the picture's own movement
    const pulled = picture ? Number(gsap.getProperty(picture, 'y')) : 0;
    armShadow.setAttribute('transform', `translate(0 ${reach.y + y - pulled}) ${turn}`);
  };

  const onMove = (e) => {
    pointer = { x: e.clientX, y: e.clientY };
  };
  const onLeave = () => {
    pointer = null;
  };
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === visible) return;
    visible = entry.isIntersecting;
    if (visible) gsap.ticker.add(draw);
    else gsap.ticker.remove(draw);
  });

  let stopSway;
  draw(0, 0);
  if (!calm) {
    if (picture) stopSway = watchSway(picture, (value) => Object.assign(sway, value));
    observer.observe(hand);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
  }

  return {
    // The index finger taps, and the wrist follows it down a little
    tap: () => {
      if (calm || shy || !holding()) return;
      tapFinger(0, 0, 1.3);
      gsap.timeline()
        .to(wrist, { y: -3, duration: 0.13, ease: 'power2.out', overwrite: true })
        .to(wrist, { y: 2.5, duration: 0.1, ease: 'power2.in' })
        .to(wrist, { y: 0, duration: 0.4, ease: 'power2.out' });
      nextFidget = time + between(4, 7);
    },
    drum,
    grab: () => gsap.fromTo(grab, { progress: 0 }, { progress: 1, duration: 2.2, ease: 'none', overwrite: true }),
    flinch: () => {
      setShy(true);
      gsap.delayedCall(1, () => setShy(false));
    },
    destroy: () => {
      gsap.ticker.remove(draw);
      scroll?.kill();
      grab.kill();
      gsap.killTweensOf([...lifts, wrist]);
      observer.disconnect();
      stopSway?.();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    },
  };
}
