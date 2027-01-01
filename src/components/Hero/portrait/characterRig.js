import { steady } from '../../../utils/phoneTilt';
import { spring } from '../../../utils/spring';
import gsap from 'gsap';
import { ART, LIDS, MOUTH, SQUEEZED } from './characterArt';
import { FAVOURITE, FONTS, LOUD } from './fonts';
import { INTRO, SPOKEN_S, WORDS, chatterAt, wordAt } from './speech';
import { createSpeaker, playTch } from './voice';

const REALISE_S = 1.3; // notices the mute
const SIGN_S = 1.6; // how long the struck-out voice stays up
const SLASH = { x1: 84, y1: 333, x2: 120, y2: 356 };
const AWKWARD_S = 1.8; // looks away
// The argument over a font the visitor clicked. One entry per round; he wins the first two and gives up on the third.
const PATIENCE_S = [3.2, 2.6, 2]; // how long he puts up with it
const STRAIN_S = [1.6, 2.2, 2.8]; // how long he pulls
const TUG_S = 0.42;
// Shaking the phone storms the lake, which is his mind. Forces are in m/s².
const HARD = 9; // anything gentler is just someone holding a phone
const FLING = 14; // hard enough for the little man to lose his font
const DIZZY_FROM = 0.3; // how shaken he has to be, 0 to 1, before he gets dizzy
const DIZZY_S = 5; // how long the worst of it lasts
const NOD_S = 5; // from the first heavy blink to asleep
const WAIT_S = 7; // how long he looks after someone who has left
const JAW_Y = 395; // his head tips from here
const NAPE_Y = 340; // halfway up the neck, behind his jaw
const COLLAR_Y = 484;
const RUSH_MS = 4000; // how long after a rush he can still be found dizzy
const MOST_HANG = 0.75; // radians, about 43 degrees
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
  shake: true,
  shakeStrength: 1,
  dizziness: 1,
  keepLevel: 0.6, // how much the boat stays level when the phone tilts
  circling: true, // circling him with the cursor makes him dizzy
  circles: 3,
  rushing: true, // racing through the sections makes him dizzy
  leaving: true, // notices the cursor heading for the tabs
  sleeping: true, // nods off when left alone
  sleepAfter: 60,
  tapping: true, // flinches when his face is tapped, as if something bit him
};

// The rod tip at rest, in the portrait's coordinates
const TIP = { x: 24, y: 33 };
const DAYDREAM_S = 5;
const STING_S = 0.3; // how long a tap makes him squint
const MARK_S = 0.55; // how long the red mark stays
const CURSOR_MIDDLE = 5; // the cursor's middle hangs this far below the end of the line

// Eye contact. His face is drawn turned to the left, so his eyes sit a little to the right to meet yours.
const VIEWER = { eyeX: 0.25, eyeY: -0.1, yaw: 0.35 };
const QUIET_MOODS = ['peeking', 'following the line', 'scrolling', 'holding on', 'dizzy', 'dozing off', 'asleep']; // changes he makes without a cast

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

// Moves freely up to `free`, then meets more and more resistance and never passes `most`
const resist = (x, free, most) => {
  const over = Math.abs(x) - free;
  return over <= 0 ? x : Math.sign(x) * (free + (most - free) * Math.tanh(over / (most - free)));
};

// Drives the portrait from one loop: pick a mood, turn it into a target pose, ease every part towards it.
export function createRig({ svg, tackle, list, chest, getParams = () => DEFAULTS, onMood, onSpeech, onFont, onArgue }) {
  const part = Object.fromEntries([svg, tackle].flatMap((root) => [...root.querySelectorAll('[data-part]')]).map((el) => [el.dataset.part, el]));
  const lids = Object.entries(LIDS).map(([name, [open, closed]]) => [part[name], gsap.utils.interpolate(open, closed), name.endsWith('Bottom'), name.startsWith('left') ? 'left' : 'right', SQUEEZED[name]]);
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
  const sway = spring(90, 6); // his head on his neck when shaken, in degrees
  const hop = spring(160, 10);
  const ripples = [0, 1, 2, 3, 4].map(() => ({ age: Infinity, strength: 0, x: 0, y: 0 }));

  const reel = spring(55, 14); // how far down the line is let out
  const hook = spring(26, 3.4); // underdamped, so the cursor swings under the rod tip
  hook.x = TIP.x;
  const plumb = spring(40, 10); // the angle the line hangs at when the phone is tilted, in radians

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
  let rushedAt = null; // by the page's clock, because his own stops while he is off screen
  let resting = false; // holds still while the page is being revealed, which needs every frame it can get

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
  let shaken = 0; // builds up while the phone is shaken, 0 to 1
  let shakenUntil = -1;
  let stungUntil = -1;
  let stungEye = 'right'; // the one nearest the tap, which shuts tightest
  let squint = 0;
  const mark = { from: -Infinity, x: 0, y: 0, size: 1, turn: 0 };
  let nextFling = 0;
  let dizzy = 0; // 1 is the worst, and it wears off to 0
  let whirl = 0; // the angle everything circles at while he is dizzy
  const drift = { x: 0, y: 0 }; // where the boat has been carried to on the lake
  const tilt = { x: 0, hang: 0 }; // how the phone is held
  let level = 0;
  let turns = 0; // how many times the cursor has gone round him; clockwise is positive, and it fades
  let bearing = null;
  let spinWay = 1;
  let leftAt = null; // when the cursor went off to the tabs
  let leftX = 0;
  let backAt = Infinity; // only for previewing on /lab
  let drowsyFrom = null;
  let wakeable = 0; // the lab's button would wake him straight away otherwise
  let slump = 0;
  let lastTilt = -10;
  let blinkStart = -1;
  let nextBlink = 2;
  let breath = 0;
  let wave = 0;
  let drawnMouth = 0;

  const ripple = (strength) => {
    const oldest = ripples.reduce((a, b) => (a.age > b.age ? a : b));
    oldest.age = 0;
    oldest.strength = strength;
    Object.assign(oldest, drift);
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
  // next: another reaction to follow with, as the same list of arguments
  const react = (seconds, name, look, next) => { reaction = { until: now + seconds, mood: name, pose: look, next }; };
  // Caught caring. He finds something else to look at.
  const ACT_CASUAL = [1.7, 'acting casual', { eyeX: -0.9, eyeY: 0.5, yaw: -0.5, pitch: 0.15, lid: 0.22, brow: 0.3 }];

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
    // The cursor rises and falls with the rod, but never far enough to leave its row
    const y = reel.x - CURSOR_MIDDLE + clamp((tip.y - TIP.y) * 0.7, -8, 8);
    // Tilting the phone leaves the line hanging straight down in the real world, as far as the picture allows
    const view = tackle.viewBox.baseVal;
    const hanging = tip.x + (calm ? 0 : Math.tan(clamp(plumb.x, -1, 1)) * (y - tip.y));
    const end = clamp(hanging, Math.min(tip.x, view.x + 14), view.x + view.width - 34);
    const x = end + lag;
    const bend = (tip.x + end) / 2 + lag * 0.3;
    const slant = (Math.atan2(end - tip.x, y - tip.y) * 180) / Math.PI;
    const path = `M${tip.x} ${tip.y}Q${bend} ${(tip.y + y) / 2} ${x} ${y}`;
    part.line.setAttribute('d', path);
    part.lineEdge.setAttribute('d', path);
    move('cursor', `translate(${x} ${y}) rotate(${clamp(-lag * 1.8, -16, 16) - slant})`);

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
  const readPointer = (at = pointer) => {
    if (!at.known) return { x: 0, y: 0, onFace: false, dx: 0, dy: 0 };
    const box = svg.getBoundingClientRect();
    const view = svg.viewBox.baseVal;
    const scale = box.width / view.width;
    const dx = view.x + (at.x - box.left) / scale - 215;
    const dy = view.y + (at.y - box.top) / scale - 260;
    return {
      x: Math.tanh(dx / 320),
      y: Math.tanh(dy / 320),
      onFace: (dx / 110) ** 2 + (dy / 135) ** 2 < 1,
      dx,
      dy,
      scale,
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

    if (reaction && now >= reaction.until) {
      const { next } = reaction;
      reaction = null;
      if (next) react(...next);
    }
    if (reaction) return [reaction.mood, { ...rest, ...reaction.pose }];

    if (now < shakenUntil) return ['holding on', { ...rest, eyeY: 0.3, lid: 0.7, brow: -0.6, worry: 1, mouth: 0.25 }];
    if (dizzy > 0) {
      const k = dizzy * p.dizziness;
      return ['dizzy', { ...rest, yaw: 0.7 * Math.cos(whirl * 0.5) * k, pitch: 0.4 * Math.sin(whirl * 0.5) * k, lid: 0.25 + 0.12 * Math.sin(whirl * 0.7), worry: 0.8, mouth: 0.2 * k }];
    }

    if (scrolling) return ['scrolling', { ...rest, eyeX: -1, eyeY: 0.3, yaw: -0.4 }];

    if (leftAt !== null && now - leftAt < WAIT_S) {
      // A glance up after them, then he keeps checking
      const search = 0.35 * Math.sin((now - leftAt) * 1.3);
      return ['watching you leave', { ...rest, eyeX: clamp(leftX + search, -1, 1), eyeY: -1, yaw: leftX * 0.7, pitch: -0.8, brow: 0.7, worry: 0.8 }];
    }

    if (drowsyFrom !== null) {
      const t = now - drowsyFrom;
      if (t > NOD_S) return ['asleep', { ...rest, eyeY: 0.8, yaw: -0.15, pitch: 1.25, lid: 1, mouth: 0.12 }];
      // His head sinks, he catches it, and it sinks again
      const nod = (t % (NOD_S / 2)) / (NOD_S / 2);
      const sunk = nod < 0.85 ? nod ** 2 : 0.1;
      return ['dozing off', { ...rest, eyeY: 0.5, pitch: 1.2 * sunk, lid: clamp(0.35 + 0.6 * sunk, 0, 0.95), worry: 0.3 }];
    }

    hoverFor = p.shy && look.onFace ? hoverFor + dt : 0;
    if (hoverFor > 0.2) shyUntil = Math.max(shyUntil, now + 0.7);
    if (now < shyUntil) {
      if (shyFor === 0 && look.dx) side = look.dx > 0 ? -1 : 1;
      shyFor += dt;
      const s = p.shyness;
      const away = { ...rest, eyeX: side, eyeY: 0.6, yaw: side * s, pitch: 0.7 * s, lid: 0.4 * Math.min(s, 1), worry: s };
      // Every so often the eyes, not the head, sneak a look back
      const peeking = shyFor > p.peekEvery && shyFor % p.peekEvery < 0.55;
      return peeking ? ['peeking', { ...away, eyeX: look.x, eyeY: look.y, lid: 0 }] : ['shy', away];
    }
    shyFor = 0;

    // On a phone he keeps eye contact as it tilts
    if (p.follow && now - lastTilt < 1.5) {
      return ['watching', { ...rest, eyeX: VIEWER.eyeX - tilt.x, eyeY: VIEWER.eyeY, yaw: VIEWER.yaw - tilt.x }];
    }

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

  // Following a cursor round and round makes anyone dizzy
  const countTurns = (p, look, dt) => {
    const far = Math.hypot(look.dx, look.dy);
    if (!p.circling || !pointer.known || far < 45 || dizzy > 0 || introStart !== null) {
      bearing = null;
      turns = 0;
      return;
    }
    const at = Math.atan2(look.dy, look.dx);
    if (bearing !== null) {
      const step = Math.atan2(Math.sin(at - bearing), Math.cos(at - bearing));
      turns = (turns + step / (Math.PI * 2)) * Math.exp(-0.22 * dt);
    }
    bearing = at;
    if (Math.abs(turns) < p.circles * 0.75) return; // some has faded by the time he has been round that often
    spinWay = Math.sign(turns);
    dizzy = 0.85;
    turns = 0;
  };

  // He is usually off screen during a rush, so it hits him when he comes back into view,
  // and only starts wearing off once the page stops
  const feelRush = (p) => {
    if (rushedAt === null) return;
    const isOver = performance.now() - rushedAt > RUSH_MS;
    if (p.rushing && !isOver && introStart === null) {
      if (dizzy === 0) spinWay = 1;
      dizzy = Math.max(dizzy, 0.85);
    }
    if (isOver || !scrolling) rushedAt = null;
  };

  const fallAsleep = (p, dt) => {
    const isTired = p.sleeping && introStart === null && dizzy === 0 && leftAt === null && now - lastMove > p.sleepAfter;
    if (isTired && drowsyFrom === null) drowsyFrom = now;
    if (!isTired && drowsyFrom !== null) {
      if (now - drowsyFrom > NOD_S) {
        // Jolts awake, then acts as if he never slept
        flick.v += 26;
        heave.v += 9 * p.rock;
        rock.v += 14 * p.rock;
        react(0.75, 'startled', { eyeX: VIEWER.eyeX, eyeY: VIEWER.eyeY, yaw: VIEWER.yaw, pitch: -0.7, brow: 1.3 }, ACT_CASUAL);
      }
      drowsyFrom = null;
    }
    const isAsleep = drowsyFrom !== null && now - drowsyFrom > NOD_S;
    slump = ease(slump, isAsleep ? 1 : 0, isAsleep ? 1.5 : 12, dt);
    if (drowsyFrom !== null) { // the little man rests too
      nextCast = now + 1;
      waitFrom = now;
    }
  };

  // Once the shaking stops, whatever built up turns into dizziness and wears off
  const getDizzy = (p, dt) => {
    if (now >= shakenUntil) {
      if (shakenUntil > 0 && shaken > DIZZY_FROM) {
        dizzy = Math.max(dizzy, 0.45 + 0.55 * shaken);
        spinWay = 1;
      }
      if (shakenUntil > 0) shaken = 0;
      shakenUntil = -1;
      shaken = Math.max(0, shaken - dt * 0.15); // a single knock is soon forgotten
    }
    if (dizzy > 0 && now >= shakenUntil) {
      dizzy -= dt / DIZZY_S;
      if (dizzy < 0.08) {
        dizzy = 0;
        blinkStart = now;
        lastMove = now + 2;
        react(2, 'unimpressed', { ...VIEWER, lid: 0.38, brow: -0.8 });
      }
    }
    whirl = dizzy > 0 ? whirl + spinWay * dt * (2.5 + 4.5 * dizzy) : 0;
    // The boat goes round the lake, and is let go as he recovers
    const k = clamp(dizzy * p.dizziness, 0, 1);
    const slide = clamp(level, 0, 1.2) * 42; // the boat slides downhill; to the left it is already at the shore
    drift.x = ease(drift.x, 23 * (1 - Math.cos(whirl)) * k + slide, 6, dt);
    drift.y = ease(drift.y, 3.2 * Math.sin(whirl) * k, 6, dt);
    if (dizzy > 0 && Math.min(...ripples.map((ring) => ring.age)) > 0.45) ripple(0.3 + 0.6 * dizzy);
    const hang = resist(tilt.hang * p.keepLevel, 0.55, MOST_HANG);
    level = ease(level, hang / 0.5, 6, dt); // 1 is a tilt of about 30 degrees
    plumb.step(hang, dt);
    return k;
  };

  // The crease runs from the tip of the left brow to the corner of the eye, with the eye's shading right behind it.
  // Their tops move exactly with the brow and their bottoms stay at the eye, so the three never come apart.
  const socket = { lift: 0, tilt: 0, key: '' };
  const followBrow = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (point, px, py) => {
    const at = { x: Number(px), y: Number(py) };
    const k = clamp((246.5 - at.y) / 24, 0, 1);
    if (!k) return point;
    const moved = turnAbout(at, socket.tilt, 134, 213);
    return `${(at.x + (moved.x - at.x) * k).toFixed(2)} ${(at.y + (moved.y + socket.lift - at.y) * k).toFixed(2)}`;
  });

  const drawMouth = (open) => {
    const key = `${socket.lift.toFixed(2)} ${socket.tilt.toFixed(2)}`;
    if (key !== socket.key) part.leftCrease.setAttribute('d', followBrow(ART.leftCrease));
    else if (open === drawnMouth) return;
    socket.key = key;
    drawnMouth = open;
    lips.forEach(([name, blend]) => {
      const d = blend(open);
      part[name].setAttribute('d', name === 'faceShade' ? followBrow(dropJaw(d, open)) : d);
    });
    const face = dropJaw(ART.face, open);
    part.face.setAttribute('d', face);
    part.faceClip.setAttribute('d', face);
  };

  // dx and dy: where he was tapped, from the middle of his face
  const sting = ({ dx, dy, scale }, isTouch) => {
    const p = getParams();
    if (!p.tapping || reduced.matches || introStart !== null) return;
    playTch();
    const way = clamp(dx / 80, -1, 1);
    const away = way > 0 ? -1 : 1;
    stungUntil = now + STING_S;
    stungEye = dx < -45 ? 'left' : 'right';
    lastMove = now;
    // Kept the same size on every screen, and clear of the finger or cursor
    const gap = (isTouch ? 31 : 17) / scale;
    Object.assign(mark, { from: now, x: 215 + dx + gap * (stungEye === 'left' ? -0.7 : 0.7), y: 260 + dy - gap, size: 0.78 / scale, turn: Math.random() * 24 - 12 });
    // His head jerks away from it
    sway.v = clamp(sway.v + away * 30, -45, 45);
    yaw.v = clamp(yaw.v + away * 5, -8, 8);
    hop.v = clamp(hop.v + 16, -30, 30);
    heave.v += 2.5 * p.rock;
    if (dizzy > 0 || drowsyFrom !== null) return;
    react(STING_S + 0.1, 'stung', { eyeX: way, eyeY: 0.4, yaw: away * 0.45, lid: 0.35, brow: -1 },
      [0.9, 'looking for it', { eyeX: way, eyeY: clamp(dy / 90, -0.6, 1), yaw: way * 0.25, lid: 0.3, brow: -0.9 }]);
  };

  // Pops in a little too big, settles, then shrinks away
  const drawMark = () => {
    const t = now - mark.from;
    const isShown = t < MARK_S;
    part.stingMark.setAttribute('opacity', isShown ? clamp((MARK_S - t) / 0.15, 0, 1).toFixed(2) : 0);
    if (!isShown) return;
    const pop = t < 0.09 ? 0.5 + (0.6 * t) / 0.09 : 1 + 0.1 * Math.exp(-(t - 0.09) * 16);
    const shrink = 1 - 0.3 * clamp((t - MARK_S + 0.18) / 0.18, 0, 1);
    move('stingMark', `translate(${mark.x.toFixed(1)} ${mark.y.toFixed(1)}) rotate(${mark.turn.toFixed(1)}) scale(${(mark.size * pop * shrink).toFixed(3)})`);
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
    if (resting ? drawn.head : !visible && introStart === null) {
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
    if (!calm) {
      if (now > backAt) comeBack();
      countTurns(p, look, dt);
      feelRush(p);
      fallAsleep(p, dt);
    }
    const spin = getDizzy(p, dt);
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

    breath += (dt * Math.PI * 2 * (mood === 'asleep' ? 0.6 : mood === 'daydreaming' ? 0.7 : 1)) / p.breathPace;
    const inhale = p.breathe && !calm ? (0.5 - 0.5 * Math.cos(breath)) * p.breathDepth * (1 + 0.5 * slump) : 0;

    sway.step(calm ? 0 : 5 * Math.sin(whirl * 0.5) * spin, dt);
    hop.step(0, dt);
    const facing = resist(yaw.x, 1.1, 1.5); // a shake can throw him further than his neck allows
    // He balances the lake: when the phone tilts one way, his head tips the other
    const balance = -11 * clamp(level, -1.2, 1.2);
    const roll = resist(resist(facing * 1.6 + sway.x, 3, 6) + balance, 12, 15);
    rock.step(calm ? 0 : clamp(-yaw.v * 0.5, -3, 3) * p.rock, dt);
    flick.step(0, dt);
    lean = ease(lean, calm ? 0 : clamp(wanted.yaw, -1, 1), 12, dt);
    if (!calm) {
      reelLine(p, dt);
      floatBoat(p, dt);
    }

    // Body grows from the bottom edge, so no gap opens under the shoulders
    move('body', `translate(0 484) scale(1 ${1 + inhale * 0.008}) translate(0 -484)`);
    chest?.setAttribute('transform', `translate(0 ${-inhale * 1.6})`);

    const hx = facing * 6 - balance * 0.5; // his jaw goes the other way, which keeps his hair and the rod in the picture
    // The neck stays put at the collar and bends, so its top is always under the jaw
    const base = facing * 2.2;
    const nape = -balance * 0.5 + (JAW_Y - NAPE_Y) * Math.tan((balance * Math.PI) / 180);
    const bend = (facing * 6 - base) / (COLLAR_Y - JAW_Y) + nape / (COLLAR_Y - NAPE_Y);
    move('neck', `matrix(1 0 ${-bend} 1 ${base + bend * COLLAR_Y} 0)`);
    const hy = pitch.x * 4 - inhale * 1.1 + clamp(hop.x, -6, 6);
    move('head', `translate(${hx} ${hy}) rotate(${roll} 215 ${JAW_Y})`);

    // The features slide over the skull as one mask, and widen as they turn to face us
    const mask = `translate(${facing * 2.2 * p.depth} ${pitch.x * 1.6 * p.depth}) translate(165 0) scale(${1 + facing * 0.015 * p.depth} 1) translate(-165 0)`;
    move('features', mask);
    move('brows', mask);
    const hairX = facing * 0.8 * p.depth;
    const hairY = pitch.x * 0.5 * p.depth;
    const hair = `translate(${hairX} ${hairY})`;
    move('hair', hair);
    move('hairShade', hair);

    const isStung = now < stungUntil;
    squint = ease(squint, isStung ? 1 : 0, isStung ? 42 : 13, dt);
    const browLift = -pose.brow * 3.5 - pose.worry * 1.5 + squint * 9;
    const browTilt = -pose.worry * 3 + squint * 10; // squinting pulls the brows together
    const leftLift = browLift - squint * 2.5; // this one sits closer to its eye
    move('leftBrow', `translate(0 ${leftLift}) rotate(${browTilt} 134 213)`);
    move('rightBrow', `translate(0 ${browLift}) rotate(${pose.worry * 6 - squint * 16} 214 218)`);
    Object.assign(socket, { lift: leftLift, tilt: browTilt });

    // Less room below the iris than above it
    // Dizzy eyes roll in circles, and not quite together
    const iris = (lag) => {
      const x = clamp(pose.eyeX + Math.cos(whirl - lag) * spin, -1, 1);
      const y = clamp(pose.eyeY + Math.sin(whirl - lag) * spin, -1, 1);
      return [x, x + y * (y > 0 ? 1.5 : 3) * p.eyeRange];
    };
    const [leftX, leftY] = iris(0);
    const [rightX, rightY] = iris(spin * 0.9);
    move('leftIris', `translate(${leftX * (leftX > 0 ? 3 : 4) * p.eyeRange} ${leftY})`);
    move('rightIris', `translate(${rightX * 4.5 * p.eyeRange} ${rightY})`);
    const isShut = squint > 0.6;
    ['leftIris', 'rightIris'].forEach((name) => part[name].setAttribute('opacity', isShut ? 0 : 1));
    // Moods only lower the upper lids; a blink moves both
    const blink = blinkAmount(p);
    const upper = Math.max(blink, pose.lid);
    lids.forEach(([el, blend, isBottom, eye, squeezed]) => {
      const lid = blend(isBottom ? blink : upper);
      const tight = squint * (eye === stungEye ? 1 : 0.95);
      el.setAttribute('d', tight < 0.01 ? lid : gsap.utils.interpolate(lid, squeezed, tight));
    });

    drawMouth(pose.mouth < 0.01 ? 0 : pose.mouth);
    drawVoice(dt);
    drawMark();

    const swell = calm ? 0 : Math.sin(now * 1.1) * 0.8 * p.rock;
    const depth = calm ? 0 : clamp(heave.x, -2.2, 3.2);
    // His head does most of the levelling, so the boat only has to lean a little
    const heel = clamp(rock.x * 0.6 + swell - level * 3, -15, 15);
    const float = `translate(0 ${depth}) rotate(${heel} 170 102.5)`;
    const hull = `${float} rotate(2) translate(0 -5)`;
    const counter = clamp(level, -1.2, 1.2) * 9; // keeps the rod tip in the picture as his head tips
    const cast = counter + lean * 1.2 + clamp(flick.x, -3, 3) + 5 * Math.sin(whirl * 0.8) * spin - 7 * slump; // the rod droops as he sleeps
    move('lake', hair);
    const carried = `translate(${drift.x.toFixed(2)} ${drift.y.toFixed(2)})`;
    move('drift', carried);
    ['boat', 'hullClip'].forEach((name) => move(name, hull));
    move('hullUnder', `${carried} ${hull}`);
    move('angler', `${float} rotate(${cast} 177 102)`);
    // The rod tip, carried through the same moves as the drawing. Asking the browser would force a layout.
    let tip = turnAbout(TIP, cast, 177, 102);
    tip = turnAbout(tip, heel, 170, 102.5);
    tip = turnAbout({ x: tip.x + hairX + drift.x, y: tip.y + hairY + depth + drift.y }, roll, 215, JAW_Y);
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
      el.setAttribute('cx', 170 + r.x);
      el.setAttribute('cy', 102.5 + r.y);
      el.setAttribute('rx', radius);
      el.setAttribute('ry', radius * 0.114);
      el.setAttribute('stroke-width', 1.6 - t * 0.9);
    });

    if (p.waves && !calm) wave += dt;
    for (let i = 1; i <= 4; i++) move(`wave${i}`, `scale(1 ${1.2 - 0.2 * Math.cos(wave * 1.2 + i * 0.5)})`);
  };

  const comeBack = () => {
    if (leftAt === null) return;
    const isWaiting = now - leftAt > 0.4 && now - leftAt < WAIT_S;
    leftAt = null;
    backAt = Infinity;
    if (!isWaiting) return;
    blinkStart = now;
    react(...ACT_CASUAL);
  };
  // edge: how far across the window the cursor went out, 0 to 1
  const goAway = (edge) => {
    leftAt = now;
    leftX = clamp((edge - 0.5) * 2, -1, 1);
  };

  const onPointerMove = (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.known = true;
    if (now > wakeable) lastMove = now;
    if (backAt === Infinity) comeBack();
  };
  const onPointerLeave = (e) => {
    pointer.known = false;
    // Out through the top is where the tabs and the address bar are
    if (getParams().leaving && !reduced.matches && introStart === null && e.pointerType === 'mouse' && e.clientY <= 0) goAway(e.clientX / window.innerWidth);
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

  const onClick = (e) => {
    const look = readPointer({ x: e.clientX, y: e.clientY, known: true });
    if (look.onFace) sting(look, e.pointerType === 'touch');
  };

  const wake = () => {
    if (!frame && !resting) frame = requestAnimationFrame(tick);
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  observer.observe(svg);
  measureRows();
  reel.x = rowY(0);

  svg.addEventListener('click', onClick);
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
    // Only left and right: leaning the phone back and forth does nothing
    setTilt: ({ x: rawX, hang = rawX * 0.5 }) => {
      const x = steady(rawX, 0.35) * 0.56;
      if (reduced.matches) return;
      if (Math.abs(x - tilt.x) > 0.012) lastTilt = now;
      if (lastTilt === now && now > wakeable) lastMove = Math.max(lastMove, now - 2);
      Object.assign(tilt, { x, hang });
    },
    // Everything loose lags behind the phone. force is in m/s², across and down.
    shake: (force, seconds) => {
      const p = getParams();
      if (!p.shake || reduced.matches || !visible) return;
      const strength = Math.hypot(force.x, force.y);
      if (strength < HARD / 3) return;
      const x = -force.x * seconds * p.shakeStrength;
      const y = -force.y * seconds * p.shakeStrength;
      sway.v = clamp(sway.v + x * 85, -110, 110);
      hop.v = clamp(hop.v + y * 110, -110, 110);
      yaw.v = clamp(yaw.v + x * 14, -14, 14);
      rock.v = clamp(rock.v + x * 60 * p.rock, -90, 90);
      heave.v = clamp(heave.v + y * 10 * p.rock, -14, 14);
      flick.v = clamp(flick.v + x * 30, -40, 40);
      hook.v = clamp(hook.v + x * 130, -190, 190);
      if (strength < HARD) return;
      shaken = Math.min(1, shaken + (strength - HARD / 2) * seconds * 0.07);
      if (shaken > 0.08) shakenUntil = now + 0.35;
      // The line is thrown to some other font, unless the visitor has chosen one
      if (strength < FLING || now < nextFling || locked !== null || paused || introStart !== null) return;
      nextFling = now + 0.22;
      nextCast = now + 2.5;
      picked = false;
      measureRows();
      row = (row + 2 + Math.floor(Math.random() * (FONTS.length - 3))) % FONTS.length;
    },
    setResting: (value) => {
      resting = value;
      wake();
    },
    rush: () => { rushedAt = performance.now(); },
    setScrolling: (value) => {
      scrolling = value;
      if (value && now > wakeable) lastMove = now;
    },
    // Previews for /lab
    getDizzy: () => { introStart = null; speaker.stop(); dizzy = 0.85; },
    seeOff: () => { introStart = null; speaker.stop(); reaction = null; goAway(0.8); backAt = now + 3; },
    nodOff: () => { introStart = null; speaker.stop(); lastMove = now - getParams().sleepAfter - 0.1; wakeable = now + NOD_S + 2; },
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
      svg.removeEventListener('click', onClick);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    },
  };
}
