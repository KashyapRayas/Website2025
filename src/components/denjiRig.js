import { gsap } from 'gsap';
import { spring } from '../utils/spring';
import { watchSway } from '../utils/sway';

const LEAN = 2.5; // degrees his body leans over
const HEAD_TIP = 9; // degrees his head tips the other way, to stay level
const HAND_TIP = 8;
const TURN = { x: 8, y: 5 }; // how far the tip of his nose travels as he turns, in the drawing's units
const SKULL = { x: 137, y: 116, width: 54, height: 78 }; // the round shape his face is wrapped around
const NECK = { x: 150, y: 188, top: 164, bottom: 210 }; // where his head turns, and the stretch that bends with it
const GAZE = { x: 2.2, y: 1.4 };

// Each eye: where it is, how wide, and how far its lashes travel to close it
const EYES = [
  { x: 109.6, half: 14.9, drop: 10.6, top: (u) => 107 + 4.6 * u * u },
  { x: 161.5, half: 13.4, drop: 11.4, top: (u) => 102.9 + (u < 0 ? 6.4 * u * u : 0) },
];
const LID_POINTS = 14;

const POINT = /(-?[\d.]+) (-?[\d.]+)/g;

const readPath = (el) => {
  const points = [];
  const shape = el.getAttribute('d').replace(POINT, (_, x, y) => {
    points.push([Number(x), Number(y)]);
    return '#';
  });
  return { el, points, shape: shape.split('#') };
};
const writePath = ({ el, points, shape }, movePoint) => {
  let d = shape[0];
  points.forEach(([x, y], i) => {
    const [newX, newY] = movePoint(x, y);
    d += `${newX.toFixed(2)} ${newY.toFixed(2)}${shape[i + 1]}`;
  });
  el.setAttribute('d', d);
};

// How far a point sticks out towards the viewer: 1 at the middle of his face, 0 at its outline
const bulge = (x, y) => Math.sqrt(Math.max(0, 1 - ((x - SKULL.x) / SKULL.width) ** 2 - ((y - SKULL.y) / SKULL.height) ** 2));

// Leans Denji with the phone or the cursor, while his head and hand try to stay level. Runs only while he is on screen.
// body: the layer that leans. drawing: holds his svg. hand: the image of his hand.
export function createDenjiRig({ container, body, drawing, hand }) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const all = (selector) => [...drawing.querySelectorAll(selector)];
  const heads = all('[data-part="head"]');
  const [hairBack] = all('[data-part="hairBack"]');
  const lids = all('[data-part="lid"]');
  const irises = all('[data-part="iris"]').map(readPath);
  const lashes = all('[data-part="lash"]').map(readPath);
  if (!hairBack || lids.length !== EYES.length || lashes.length !== EYES.length) return () => {}; // an older copy of the drawing
  const features = all('[data-depth="face"]:not([data-part="iris"])').map(readPath);
  const neck = all('[data-depth="neck"]').map(readPath);
  const fringe = all('[data-depth="hair"]').map(readPath);

  const lean = spring(50, 11);
  const head = spring(60, 9);
  const wave = spring(34, 4.5); // the loosest, so his hand swings a little after the rest
  const turn = { x: spring(55, 12), y: spring(55, 12) };
  const gaze = { x: spring(160, 24), y: spring(160, 24) }; // his eyes get there first
  const sway = { x: 0, lookX: 0, lookY: 0 };
  let time = 0;
  let blinkStart = -1;
  let nextBlink = 1.5;
  let drawnBlink = null;

  const blinkAmount = () => {
    if (blinkStart < 0 && time > nextBlink) blinkStart = time;
    if (blinkStart < 0) return 0;
    const t = time - blinkStart;
    if (t < 0.09) return t / 0.09;
    if (t < 0.14) return 1;
    if (t < 0.28) return 1 - (t - 0.14) / 0.14;
    blinkStart = -1;
    nextBlink = time + (Math.random() < 0.25 ? 0.15 : 2 + Math.random() * 3);
    return 0;
  };

  const onFace = (x, y) => {
    const out = bulge(x, y);
    return [x + turn.x.x * TURN.x * out, y + turn.y.x * TURN.y * out];
  };
  // His fringe hangs in front of his face, so it travels further
  const onFringe = (x, y) => {
    const out = 0.4 + 0.8 * bulge(x, y);
    return [x + turn.x.x * TURN.x * out, y + turn.y.x * TURN.y * out];
  };

  // The top of his neck goes wherever his head goes, and the bottom stays in his collar
  const onNeck = (x, y) => {
    const t = Math.min(1, Math.max(0, (NECK.bottom - y) / (NECK.bottom - NECK.top)));
    const angle = ((-head.x * HEAD_TIP * Math.PI) / 180) * t * t * (3 - 2 * t);
    const [faceX, faceY] = onFace(x, y);
    const fromX = faceX - NECK.x;
    const fromY = faceY - NECK.y;
    return [NECK.x + fromX * Math.cos(angle) - fromY * Math.sin(angle), NECK.y + fromX * Math.sin(angle) + fromY * Math.cos(angle)];
  };

  const drawLids = (blink) => {
    EYES.forEach(({ x: middle, half, drop, top }, i) => {
      // The lashes come down the most in the middle and stay put at the corners
      const fall = (x) => blink * drop * Math.max(0, 1 - Math.abs((x - middle) / half) ** 3.5);
      writePath(lashes[i], (x, y) => onFace(x, y + fall(x)));
      if (!blink) {
        lids[i].setAttribute('d', '');
        return;
      }
      const upper = [];
      const lower = [];
      for (let k = 0; k <= LID_POINTS; k++) {
        const u = (k / LID_POINTS) * 2 - 1;
        const x = middle + u * half;
        upper.push(onFace(x, top(u)));
        lower.unshift(onFace(x, top(u) + fall(x) + 0.6 * blink));
      }
      lids[i].setAttribute('d', `M${[...upper, ...lower].map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`);
    });
  };

  const draw = (_, deltaMs) => {
    const dt = Math.min(deltaMs, 33) / 1000;
    time += dt;
    const moves = [[lean, sway.x], [head, sway.x], [wave, sway.x], [turn.x, sway.lookX], [turn.y, sway.lookY], [gaze.x, sway.lookX], [gaze.y, sway.lookY]];
    const isStill = moves.every(([{ x, v }, target]) => v === 0 && x === target);
    const blink = blinkAmount();
    if (isStill && blink === drawnBlink) return;
    drawnBlink = blink;
    drawLids(blink);
    if (isStill) return;

    moves.forEach(([part, target]) => part.step(target, dt));
    // A slant keeps his bottom edge on the frame, where turning him would lift a corner
    body.style.transform = `skewX(${(-lean.x * LEAN).toFixed(3)}deg)`;
    hand.style.transform = `rotate(${(-wave.x * HAND_TIP).toFixed(3)}deg)`;
    heads.forEach((el) => el.setAttribute('transform', `rotate(${(-head.x * HEAD_TIP).toFixed(3)} ${NECK.x} ${NECK.y})`));
    // The back of his hair is behind the turn, so it goes the other way
    hairBack.setAttribute('transform', `translate(${(-turn.x.x * 2).toFixed(2)} ${(-turn.y.x * 1.2).toFixed(2)})`);
    features.forEach((path) => writePath(path, onFace));
    neck.forEach((path) => writePath(path, onNeck));
    fringe.forEach((path) => writePath(path, onFringe));
    irises.forEach((path) => writePath(path, (x, y) => {
      const [newX, newY] = onFace(x, y);
      return [newX + gaze.x.x * GAZE.x, newY + gaze.y.x * GAZE.y];
    }));
  };

  let visible = false;
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === visible) return;
    visible = entry.isIntersecting;
    if (visible) gsap.ticker.add(draw);
    else gsap.ticker.remove(draw);
  });
  observer.observe(container);
  const stopSway = watchSway(container, (value) => Object.assign(sway, value));

  return () => {
    stopSway();
    observer.disconnect();
    gsap.ticker.remove(draw);
  };
}
