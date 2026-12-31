import gsap from 'gsap';
import { ART, LIDS, MOUTH } from './characterArt';
import { FAVOURITE, FONTS, LOUD } from './fonts';
import { INTRO, SPOKEN_S, WORDS, chatterAt, wordAt } from './speech';
import { createSpeaker } from './voice';

const REALISE_S = 1.3; // notices the mute
const SIGN_S = 1.6; // how long the struck-out voice stays up
const SLASH = { x1: 84, y1: 333, x2: 120, y2: 356 };
const AWKWARD_S = 1.8; // looks away
// The argument over a font the visitor clicked. One entry per round; he wins the first two and gives up on the third.
const PATIENCE_S = [3.2, 2.6, 2]; // how long he puts up with it
const STRAIN_S = [1.6, 2.2, 2.8]; // how long he pulls
const TUG_S = 0.42;
const LEAD_S = 0.18; // the little man decides, then the face follows

// The live hero uses these as they are.
export const DEFAULTS = {
  follow: true,
  headTurn: 0.7,
  headSpeed: 0.8,
  eyeRange: 1,
  depth: 1,
  breathe: true,
  breathDepth: 3,
  breathPace: 4.5,
  shy: true,
  shyness: 0.7,
  peekEvery: 2,
  daydream: true,
  daydreamAfter: 6,
  watchLine: true,
  castEvery: 1.8,
  swing: 1,
  rock: 1,
  blink: true,
  expression: 0.6,
  voicePitch: 205, // Hz
  voicePace: 1.3, // 1 is quick
  voiceVolume: 0.35,
  voiceBrightness: 0.6, // 0 muffled, 1 crisp
  voiceSmoothness: 0.9, // 0 separate blips, 1 one flowing line
  voiceMelody: 1, // how far the notes rise and fall
  voiceEnergy: 0.6, // how hard he leans on the important words
  voiceCuteness: 0.6, // smaller mouth, and a chirp into each important note
  voiceWobble: 0.3, // tiny drifts in pitch, as a real voice has
  waves: true,
};

// The rod tip at rest, in the portrait's coordinates
const TIP = { x: 24, y: 33 };
const DAYDREAM_S = 5;
const CURSOR_MIDDLE = 5; // the cursor's middle hangs this far below the end of the line

// Eye contact. His face is drawn turned to the left, so his eyes sit a little to the right to meet yours.
const VIEWER = { eyeX: 0.25, eyeY: -0.1, yaw: 0.35 };
const QUIET_MOODS = ['peeking', 'following the line', 'scrolling']; // changes he makes without a cast

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

// Lowers the chin: points move further the closer they are to the bottom of the face
const dropJaw = (d, open) => {
  let isY = true;
  return d.replace(/-?\d+(\.\d+)?/g, (n) => {
    isY = !isY;
    if (!isY) return n;
    const u = clamp((n - 345) / 50, 0, 1);
    return (Number(n) + open * 4 * u * u * (3 - 2 * u)).toFixed(2);
  });
};

const turnAbout = ({ x, y }, degrees, cx, cy) => {
  const a = (degrees * Math.PI) / 180;
  const [dx, dy] = [x - cx, y - cy];
  return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) };
};

const spring = (stiffness, damping) => {
  const s = { x: 0, v: 0 };
  s.step = (target, dt, speed = 1) => {
    const k = stiffness * speed * speed;
    s.v += (k * (target - s.x) - damping * speed * s.v) * dt;
    s.x += s.v * dt;
    // Settle completely, so parts at rest stop being redrawn
    if (Math.abs(s.v) < 0.002 && Math.abs(target - s.x) < 0.0005) {
      s.x = target;
      s.v = 0;
    }
    return s.x;
  };
  return s;
};

// Drives the portrait from one loop: pick a mood, turn it into a target pose, ease every part towards it.
export function createRig({ svg, tackle, list, chest, getParams = () => DEFAULTS, onMood, onSpeech, onFont, onArgue }) {
  const part = Object.fromEntries([svg, tackle].flatMap((root) => [...root.querySelectorAll('[data-part]')]).map((el) => [el.dataset.part, el]));
  const lids = Object.entries(LIDS).map(([name, [open, closed]]) => [part[name], gsap.utils.interpolate(open, closed), name.endsWith('Bottom')]);
  const lips = Object.entries(MOUTH).map(([name, [closed, open]]) => [name, gsap.utils.interpolate(closed, open)]);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const drawn = {};
  const move = (name, value) => {
    if (drawn[name] === value) return;
    drawn[name] = value;
    part[name].setAttribute('transform', value);
  };

  const pointer = { x: 0, y: 0, known: false };
  const pose = { eyeX: 0, eyeY: 0, lid: 0, brow: 0, worry: 0, mouth: 0 };
  const yaw = spring(70, 13);
  const pitch = spring(70, 13);
  const rock = spring(60, 3.2); // underdamped, so the boat keeps rocking for a moment
  const flick = spring(120, 9);
  const heave = spring(14, 2.2); // how deep the boat sits; positive is sunk
  const ripples = [0, 1, 2, 3, 4].map(() => ({ age: Infinity, strength: 0 }));

  const reel = spring(55, 14); // how far down the line is let out
  const hook = spring(26, 3.4); // underdamped, so the cursor swings under the rod tip
  hook.x = TIP.x;

  let row = 0;
  let rowStep = 1;
  let nextCast = 2;
  let font = null;
  let paused = false;
  let picked = false; // a visitor chose the row, so ignore the fonts the line passes on the way
  let rows = { first: 0, gap: 1 };
  let locked = null; // the row that stays selected, once someone has clicked
  let round = 0;
  let settled = false;
  let waitFrom = 0;
  let pullFrom = null;
  let tugs = 0;
  let reaction = null; // a short look on his face: { until, mood, pose }
  let scrolling = false;
  let visible = true;

  let now = 0;
  let last = null;
  let frame = 0;
  let mood = null;
  let lean = 0;
  let followed = null; // the pose his face is currently acting out
  let holdUntil = -1;
  let speech = '';
  const speaker = createSpeaker();
  let voicedWord = -1;
  let pace = 1; // fixed when the intro starts, so changing it can't make him skip words
  const sound = [0, 0]; // how visible each arc of the sound icon is
  let introStart = null;
  let shyUntil = -1;
  let dreamUntil = -1;
  let hoverFor = 0;
  let shyFor = 0;
  let side = 1;
  let lastMove = 0;
  let blinkStart = -1;
  let nextBlink = 2;
  let breath = 0;
  let wave = 0;
  let drawnMouth = 0;

  const ripple = (strength) => {
    const oldest = ripples.reduce((a, b) => (a.age > b.age ? a : b));
    oldest.age = 0;
    oldest.strength = strength;
  };

  // The boat rides a slow uneven swell. It moves the most water as it passes its resting depth, so rings start there.
  const floatBoat = (p, dt) => {
    const swell = 0.9 * Math.sin(now * 1.6) + 0.35 * Math.sin(now * 2.35 + 1);
    const before = heave.x;
    heave.step((swell - clamp(pitch.v * 0.8, -2, 2)) * p.rock, dt);
    const crossed = before < 0 !== heave.x < 0;
    if (!crossed || Math.abs(heave.v) < 0.6 || ripples.some((r) => r.age < 0.35)) return;
    const strength = clamp(Math.abs(heave.v) / 5, 0.3, 1);
    ripple(heave.v > 0 ? strength : strength * 0.6); // sinking pushes harder than rising
  };

  const rowY = (i) => rows.first + i * rows.gap;
  const measureRows = () => {
    const box = tackle.getBoundingClientRect();
    const view = tackle.viewBox.baseVal;
    const [first, second] = [...list.children].map((el) => {
      const { top, height } = el.getBoundingClientRect();
      return view.y + ((top + height / 2 - box.top) * view.height) / box.height;
    });
    rows = { first, gap: second - first };
  };

  const argue = (event) => onArgue?.({ event, locked, round, settled });
  const react = (seconds, name, look) => { reaction = { until: now + seconds, mood: name, pose: look }; };

  // Returns how far the line is pulled off its row while he strains
  const fightForFont = (p) => {
    if (settled || locked === FAVOURITE) return 0;
    if (row !== locked) { // the visitor is looking at other fonts, so he waits
      waitFrom = now;
      pullFrom = null;
      return 0;
    }
    if (pullFrom === null) {
      if (now - waitFrom < PATIENCE_S[round]) return 0;
      measureRows();
      pullFrom = now;
      tugs = 0;
      argue('pulling');
      react(STRAIN_S[round] + 0.8, 'following the fight', { eyeX: -0.9, eyeY: 0.7, yaw: -0.4, pitch: 0.3, brow: 0.8 });
    }
    const t = now - pullFrom;
    if (t < STRAIN_S[round]) {
      picked = true; // the selection holds on while the line jerks
      const tug = Math.floor(t / TUG_S);
      if (tug >= tugs) {
        tugs = tug + 1;
        flick.v += 9 + 5 * round;
        heave.v += (2 + round) * p.rock;
      }
      const reach = 0.25 + 0.12 * round;
      return Math.sign(FAVOURITE - locked) * rows.gap * reach * Math.sin((t / TUG_S - tug) * Math.PI);
    }
    pullFrom = null;
    if (round < PATIENCE_S.length - 1) {
      round += 1;
      locked = FAVOURITE;
      row = FAVOURITE;
      picked = false; // now the selection slides along with the line
      flick.v -= 12;
      heave.v += 5 * p.rock;
      argue('won');
    } else {
      settled = true;
      flick.v -= 22; // he lets go, and the boat rocks back
      heave.v += 8 * p.rock;
      rock.v += 9 * p.rock;
      argue('gaveUp');
      react(1.8, 'giving in', { eyeX: 0.9, eyeY: 0.5, yaw: 0.5, pitch: 0.4, lid: 0.35, worry: 1 });
    }
    return 0;
  };

  // He works down the list and back up, stopping at each font. The effort shows in the rod and the boat.
  const reelLine = (p, dt) => {
    const pull = locked === null ? 0 : fightForFont(p);
    if (paused || locked !== null) nextCast = Math.max(nextCast, now + 0.6);
    if (now > nextCast) {
      measureRows();
      nextCast = now + p.castEvery;
      if (row + rowStep < 0 || row + rowStep >= FONTS.length) rowStep = -rowStep;
      row += rowStep;
      flick.v += rowStep > 0 ? -7 : 9;
      heave.v += (rowStep > 0 ? -1.2 : 1.8) * p.rock;
    }
    reel.step(rowY(row) + pull, dt, pull ? 2.2 : 1);
    if (picked && !paused && pullFrom === null && Math.abs(reel.x - rowY(row)) < 4) picked = false;
  };

  const drawTackle = (p, calm, dt, tip) => {
    if (calm) hook.x = tip.x;
    else hook.step(tip.x, dt);
    const lag = (hook.x - tip.x) * p.swing;
    const x = tip.x + lag;
    // The cursor rises and falls with the rod, but never far enough to leave its row
    const y = reel.x - CURSOR_MIDDLE + clamp((tip.y - TIP.y) * 0.7, -8, 8);
    const bend = tip.x + lag * 0.3;
    part.line.setAttribute('d', `M${tip.x} ${tip.y}Q${bend} ${(tip.y + y) / 2} ${x} ${y}`);
    move('cursor', `translate(${x} ${y}) rotate(${clamp(-lag * 1.8, -16, 16)})`);

    // Changes a little past the edge of a row, so it can't flicker between two fonts
    const at = (y + CURSOR_MIDDLE - rows.first) / rows.gap;
    if (picked) return;
    if (font === null || Math.abs(at - font) > 0.56) {
      font = clamp(Math.round(at), 0, FONTS.length - 1);
      onFont(font);
    }
  };

  const say = (words, muted) => {
    const key = `${words}${muted}`;
    if (key === speech) return;
    speech = key;
    onSpeech?.({ words, muted });
  };

  // Where the pointer is relative to his face, and whether it is on it
  const readPointer = () => {
    if (!pointer.known) return { x: 0, y: 0, onFace: false };
    const box = svg.getBoundingClientRect();
    const view = svg.viewBox.baseVal;
    const scale = box.width / view.width;
    const dx = view.x + (pointer.x - box.left) / scale - 215;
    const dy = view.y + (pointer.y - box.top) / scale - 260;
    return {
      x: Math.tanh(dx / 320),
      y: Math.tanh(dy / 320),
      onFace: (dx / 110) ** 2 + (dy / 135) ** 2 < 1,
      dx,
    };
  };

  const chooseTarget = (p, look, dt) => {
    const rest = { eyeX: 0, eyeY: 0, yaw: 0, pitch: 0, lid: 0, brow: 0, worry: 0, mouth: 0 };
    const watch = p.follow
      ? { ...rest, eyeX: look.x, eyeY: look.y, yaw: look.x, pitch: look.y }
      : rest;

    if (introStart !== null) {
      const t = now - introStart;
      const spokenS = SPOKEN_S / pace;
      say(t >= spokenS ? INTRO.length : wordAt(t * pace) + 1, t >= spokenS);

      if (t < spokenS) {
        const word = wordAt(t * pace);
        if (word !== voicedWord) {
          voicedWord = word;
          speaker.say(WORDS[word], {
            pitch: p.voicePitch,
            pace,
            volume: p.voiceVolume,
            brightness: p.voiceBrightness,
            smoothness: p.voiceSmoothness,
            melody: p.voiceMelody,
            energy: p.voiceEnergy,
            cuteness: p.voiceCuteness,
            wobble: p.voiceWobble,
          });
        }
        return ['talking', { ...rest, ...VIEWER, yaw: VIEWER.yaw + Math.sin(t * 2.1) * 0.15, brow: 0.35 * Math.sin(t * 3), mouth: chatterAt(t * pace) }];
      }
      speaker.stop();
      if (t < spokenS + REALISE_S) {
        return ['muted', { ...rest, eyeX: -1, eyeY: 0.9, yaw: -0.2, brow: 1 }];
      }
      if (t < spokenS + REALISE_S + AWKWARD_S) {
        return ['awkward', { ...rest, eyeX: 1, eyeY: 0.3, yaw: 0.6, pitch: 0.5, lid: 0.35, worry: 1 }];
      }
      introStart = null;
      lastMove = now;
    }

    if (reaction && now < reaction.until) return [reaction.mood, { ...rest, ...reaction.pose }];

    if (scrolling) return ['scrolling', { ...rest, eyeX: -1, eyeY: 0.3, yaw: -0.4 }];

    hoverFor = p.shy && look.onFace ? hoverFor + dt : 0;
    if (hoverFor > 0.2) shyUntil = Math.max(shyUntil, now + 0.7);
    if (now < shyUntil) {
      if (shyFor === 0 && look.dx !== undefined) side = look.dx > 0 ? -1 : 1;
      shyFor += dt;
      const s = p.shyness;
      const away = { ...rest, eyeX: side, eyeY: 0.6, yaw: side * s, pitch: 0.7 * s, lid: 0.4 * Math.min(s, 1), worry: s };
      // Every so often the eyes, not the head, sneak a look back
      const peeking = shyFor > p.peekEvery && shyFor % p.peekEvery < 0.55;
      return peeking ? ['peeking', { ...away, eyeX: look.x, eyeY: look.y, lid: 0 }] : ['shy', away];
    }
    shyFor = 0;

    // Left alone, he drifts off for a while, comes back to the line, then drifts off again
    const idle = (now - lastMove) % (p.daydreamAfter + DAYDREAM_S);
    if (now < dreamUntil || (p.daydream && idle > p.daydreamAfter)) {
      const drift = Math.sin(now * 0.5) * 0.25;
      return ['daydreaming', { ...rest, eyeX: 0.4 + drift, eyeY: -1, yaw: 0.25 + drift, pitch: -0.7, brow: 0.6 }];
    }

    if (p.watchLine && now - lastMove > 1.5) {
      return ['following the line', { ...rest, eyeX: -0.9, eyeY: clamp((reel.x - 240) / 240, 0, 1), yaw: -0.3, pitch: 0.25 }];
    }

    return ['watching', watch];
  };

  const blinkAmount = (p) => {
    if (blinkStart < 0 && p.blink && now > nextBlink) blinkStart = now;
    if (blinkStart < 0) return 0;
    const t = now - blinkStart;
    if (t < 0.1) return t / 0.1;
    if (t < 0.15) return 1;
    if (t < 0.27) return 1 - (t - 0.15) / 0.12;
    blinkStart = -1;
    nextBlink = now + (Math.random() < 0.25 ? 0.15 : 2 + Math.random() * 3);
    return 0;
  };

  const drawMouth = (open) => {
    if (open === drawnMouth) return;
    drawnMouth = open;
    lips.forEach(([name, blend]) => {
      const d = blend(open);
      part[name].setAttribute('d', name === 'faceShade' ? dropJaw(d, open) : d);
    });
    const face = dropJaw(ART.face, open);
    part.face.setAttribute('d', face);
    part.faceClip.setAttribute('d', face);
  };

  const drawVoice = (dt) => {
    const t = introStart === null ? Infinity : now - introStart;
    const muted = t - SPOKEN_S / pace;
    part.voice.setAttribute('opacity', clamp((SIGN_S - muted) / 0.3, 0, 1));
    if (muted > SIGN_S) {
      sound.fill(0);
      return;
    }
    // The inner arc swells with his voice and the outer one follows it. They rise fast and fall slowly, so words
    // blend together instead of flickering. The mute holds both still for the slash.
    [0, 1].forEach((i) => {
      const target = muted > 0 ? 1 : i === 0 ? clamp(chatterAt(t * pace) * 1.5, 0, 1) : sound[0] ** 1.5;
      sound[i] = ease(sound[i], target, target > sound[i] ? 14 : 5, dt);
      part[`sound${i}`].setAttribute('opacity', sound[i].toFixed(3));
      part[`sound${i}`].setAttribute('transform', `translate(${((1 - sound[i]) * 5).toFixed(2)} 0)`);
    });
    const drawn = 1 - (1 - clamp((muted - 0.08) / 0.22, 0, 1)) ** 3;
    ['slash', 'slashGap'].forEach((name) => {
      part[name].setAttribute('visibility', drawn > 0 ? 'visible' : 'hidden');
      part[name].setAttribute('x1', SLASH.x1);
      part[name].setAttribute('y1', SLASH.y1);
      part[name].setAttribute('x2', SLASH.x1 + (SLASH.x2 - SLASH.x1) * drawn);
      part[name].setAttribute('y2', SLASH.y1 + (SLASH.y2 - SLASH.y1) * drawn);
    });
  };

  const tick = (ms) => {
    // The intro keeps going off screen, because the words beside him depend on it
    if (!visible && introStart === null) {
      frame = 0;
      last = null;
      return;
    }
    frame = requestAnimationFrame(tick);
    const dt = last === null ? 0 : Math.min((ms - last) / 1000, 1 / 30);
    last = ms;
    now += dt;

    const p = getParams();
    const calm = reduced.matches;
    const look = readPointer();
    const [nextMood, wanted] = chooseTarget(p, look, dt);
    if (nextMood !== mood) {
      // People blink as their attention shifts
      if (nextMood === 'shy' && mood !== 'peeking') blinkStart = now;
      if (nextMood === 'muted') blinkStart = now;
      const isGlance = [mood, nextMood].some((m) => QUIET_MOODS.includes(m));
      if (mood && !isGlance && !calm) {
        holdUntil = now + LEAD_S;
        flick.v += 22;
        heave.v += 4 * p.rock; // his cast presses the boat down
      }
      mood = nextMood;
      onMood?.(mood);
    }

    if (now >= holdUntil || !followed) followed = wanted;
    const target = followed;

    // Eyes lead, the head follows
    pose.eyeX = ease(pose.eyeX, clamp(target.eyeX, -1, 1), 16, dt);
    pose.eyeY = ease(pose.eyeY, clamp(target.eyeY, -1, 1), 16, dt);
    pose.lid = ease(pose.lid, target.lid, 10, dt);
    pose.brow = ease(pose.brow, target.brow * p.expression, 7, dt);
    pose.worry = ease(pose.worry, target.worry * p.expression, 7, dt);
    pose.mouth = ease(pose.mouth, wanted.mouth * clamp(0.4 + 0.5 * p.expression, 0, 1), 28, dt);
    const turn = calm ? 0 : p.headTurn;
    yaw.step(target.yaw * turn, dt, p.headSpeed);
    pitch.step(target.pitch * turn, dt, p.headSpeed);

    breath += (dt * Math.PI * 2 * (mood === 'daydreaming' ? 0.7 : 1)) / p.breathPace;
    const inhale = p.breathe && !calm ? (0.5 - 0.5 * Math.cos(breath)) * p.breathDepth : 0;

    const roll = yaw.x * 1.6;
    rock.step(calm ? 0 : clamp(-yaw.v * 0.5, -3, 3) * p.rock, dt);
    flick.step(0, dt);
    lean = ease(lean, calm ? 0 : clamp(wanted.yaw, -1, 1), 12, dt);
    if (!calm) {
      reelLine(p, dt);
      floatBoat(p, dt);
    }

    // Body grows from the bottom edge, so no gap opens under the shoulders
    move('body', `translate(0 484) scale(1 ${1 + inhale * 0.008}) translate(0 -484)`);
    move('neck', `translate(${yaw.x * 2.2} 0)`);
    chest?.setAttribute('transform', `translate(0 ${-inhale * 1.6})`);

    const hx = yaw.x * 6;
    const hy = pitch.x * 4 - inhale * 1.1;
    move('head', `translate(${hx} ${hy}) rotate(${roll} 215 395)`);

    // The features slide over the skull as one mask, and widen as they turn to face us
    const mask = `translate(${yaw.x * 2.2 * p.depth} ${pitch.x * 1.6 * p.depth}) translate(165 0) scale(${1 + yaw.x * 0.015 * p.depth} 1) translate(-165 0)`;
    move('features', mask);
    move('brows', mask);
    const hairX = yaw.x * 0.8 * p.depth;
    const hairY = pitch.x * 0.5 * p.depth;
    const hair = `translate(${hairX} ${hairY})`;
    move('hair', hair);
    move('hairShade', hair);

    const browLift = -pose.brow * 3.5 - pose.worry * 1.5;
    const browTilt = -pose.worry * 3;
    move('leftBrow', `translate(0 ${browLift}) rotate(${browTilt} 134 213)`);
    move('rightBrow', `translate(0 ${browLift}) rotate(${pose.worry * 6} 214 218)`);
    // The crease hangs from the brow and ends at the eye, so it stretches between them
    const tail = browLift + 14 * Math.sin((browTilt * Math.PI) / 180);
    move('leftCrease', `translate(0 246.5) scale(1 ${1 - tail / 33}) translate(0 -246.5)`);

    // Less room below the iris than above it
    const irisY = pose.eyeX + pose.eyeY * (pose.eyeY > 0 ? 1.5 : 3) * p.eyeRange;
    move('leftIris', `translate(${pose.eyeX * (pose.eyeX > 0 ? 3 : 4) * p.eyeRange} ${irisY})`);
    move('rightIris', `translate(${pose.eyeX * 4.5 * p.eyeRange} ${irisY})`);
    // Moods only lower the upper lids; a blink moves both
    const blink = blinkAmount(p);
    const upper = Math.max(blink, pose.lid);
    lids.forEach(([el, blend, isBottom]) => el.setAttribute('d', blend(isBottom ? blink : upper)));

    drawMouth(pose.mouth < 0.01 ? 0 : pose.mouth);
    drawVoice(dt);

    const sway = calm ? 0 : Math.sin(now * 1.1) * 0.8 * p.rock;
    const depth = calm ? 0 : clamp(heave.x, -2.2, 3.2);
    const tilt = rock.x * 0.6 + sway;
    const float = `translate(0 ${depth}) rotate(${tilt} 170 102.5)`;
    const hull = `${float} rotate(2) translate(0 -5)`;
    const cast = lean * 1.2 + clamp(flick.x, -3, 3);
    move('lake', hair);
    ['boat', 'hullUnder', 'hullClip'].forEach((name) => move(name, hull));
    move('angler', `${float} rotate(${cast} 177 102)`);
    // The rod tip, carried through the same moves as the drawing. Asking the browser would force a layout.
    let tip = turnAbout(TIP, cast, 177, 102);
    tip = turnAbout(tip, tilt, 170, 102.5);
    tip = turnAbout({ x: tip.x + hairX, y: tip.y + hairY + depth }, roll, 215, 395);
    drawTackle(p, calm, dt, { x: tip.x + hx, y: tip.y + hy + Number(gsap.getProperty(part.parallax, 'y')) });

    // Rings leave the hull at one speed; stronger ones last longer and so reach further
    ripples.forEach((r, i) => {
      r.age += dt;
      const t = r.age / (1.6 + 1.4 * r.strength);
      const el = part[`ripple${i}`];
      const visible = t < 1 && !calm;
      el.setAttribute('opacity', visible ? Math.min(r.age / 0.2, 1) * (1 - t) * (0.5 + 0.5 * r.strength) : 0);
      if (!visible) return;
      const radius = 24 + r.age * 42;
      el.setAttribute('rx', radius);
      el.setAttribute('ry', radius * 0.114);
      el.setAttribute('stroke-width', 1.6 - t * 0.9);
    });

    if (p.waves && !calm) wave += dt;
    for (let i = 1; i <= 4; i++) move(`wave${i}`, `scale(1 ${1.2 - 0.2 * Math.cos(wave * 1.2 + i * 0.5)})`);
  };

  const onPointerMove = (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.known = true;
    lastMove = now;
  };
  const onPointerLeave = () => {
    pointer.known = false;
  };
  // A finger has no hover: tapping his face makes him shy, and lifting it leaves nothing to watch
  const onPointerUp = (e) => {
    if (e.pointerType !== 'touch') return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.known = true;
    const look = readPointer();
    if (getParams().shy && look.onFace) {
      side = look.dx > 0 ? -1 : 1;
      shyUntil = now + 1.6;
    }
    pointer.known = false;
  };
  const onPointerCancel = (e) => {
    if (e.pointerType === 'touch') pointer.known = false;
  };

  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  observer.observe(svg);
  measureRows();
  reel.x = rowY(0);

  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  document.documentElement.addEventListener('pointerleave', onPointerLeave);
  frame = requestAnimationFrame(tick);

  return {
    nudgeBoat: () => { heave.v += 7 * getParams().rock; rock.v += 5 * getParams().rock; },
    pauseLine: (value) => {
      paused = value;
      if (value || locked === null || row === locked) return;
      row = locked; // the preview is over, back to the font that was clicked
      font = locked;
      picked = true;
      onFont(locked);
    },
    // Clicking a font keeps it. Clicking it again lets him go back to fishing.
    lockFont: (i) => {
      pullFrom = null;
      waitFrom = now;
      if (i === locked) {
        locked = null;
        round = 0;
        settled = false;
        argue('released');
        return;
      }
      row = i;
      font = i;
      picked = true;
      onFont(i);
      locked = i;
      if (i === FAVOURITE) {
        settled = true;
        argue('agreed');
        react(1.6, 'approving', { eyeX: VIEWER.eyeX, eyeY: VIEWER.eyeY, yaw: VIEWER.yaw, brow: 0.8 });
        return;
      }
      settled = false;
      argue('locked');
      if (LOUD.includes(i)) react(1.8, 'judging', { eyeX: -0.8, eyeY: 0.3, yaw: -0.3, lid: 0.3, brow: 1 });
    },
    setScrolling: (value) => { scrolling = value; },
    // The visitor points at a font: it applies at once, and he brings the line to it
    pickFont: (i) => {
      row = i;
      font = i;
      picked = true;
      onFont(i);
    },
    blink: () => { blinkStart = now; },
    actShy: () => { introStart = null; speaker.stop(); dreamUntil = -1; shyFor = 0; shyUntil = now + 5; },
    daydream: () => { introStart = null; speaker.stop(); shyUntil = -1; dreamUntil = now + 6; },
    playIntro: () => { shyUntil = -1; dreamUntil = -1; speech = ''; voicedWord = -1; pace = getParams().voicePace; introStart = now; wake(); },
    destroy: () => {
      cancelAnimationFrame(frame);
      speaker.stop();
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    },
  };
}
