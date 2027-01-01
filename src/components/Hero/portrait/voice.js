import { Howler } from 'howler';

// [first, second] resonance of the mouth for each vowel, in Hz
const VOWELS = { a: [690, 1180], e: [510, 1650], i: [370, 1950], o: [520, 900], u: [390, 950], y: [370, 1850] };
const LOUDNESS = 0.62;
const HARMONICS = 22;
const CLOSED = 450; // with his mouth shut, only sound below this gets out, in Hz

const semitones = (n) => 2 ** (n / 12);
// Steps of a five-note scale, in which any two notes sound good together
const SCALE = [0, 2, 4, 7, 9];
const inTune = (note) => {
  const octave = Math.floor(note / 12) * 12;
  const step = [...SCALE, 12].reduce((best, s) => (Math.abs(note - octave - s) < Math.abs(note - octave - best) ? s : best));
  return octave + step;
};
// The same word always sounds the same, so the tune is written rather than random
const hash = (text, salt) => {
  let h = 7 + salt * 53;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) % 997;
  return h;
};

// Sentences drift down, important syllables jump up, and the last one lands or lifts
const noteFor = ({ text, syllables, progress, closes }, k, energy) => {
  const wobble = ((hash(text, k) % 5) - 2) * 1.6;
  const jump = syllables[k].stress * (2 + 4 * energy);
  const ending = closes && k === syllables.length - 1 ? (text.endsWith('!') ? 8 : -4) : 0;
  return -1 - 4 * progress + wobble + jump + ending;
};

const createNoise = (ctx) => {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  return noise;
};

// A wordless voice: a round hum shaped by a moving mouth. Two things keep it from rasping: it has few overtones,
// and the mouth closes before each phrase fades, so nothing bright is left hanging at the end.
export function createVoice(ctx, output) {
  const gainOf = (value) => {
    const gain = ctx.createGain();
    gain.gain.value = value;
    return gain;
  };
  const filterOf = (type, frequency, q) => {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    return filter;
  };

  const hum = ctx.createOscillator();
  const harmonics = Float32Array.from({ length: HARMONICS }, (_, n) => (n ? 1 / n ** 0.95 : 0));
  hum.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(HARMONICS), harmonics));

  // No real voice holds a perfectly steady note, so slow noise (never heard itself) nudges the pitch
  const noise = createNoise(ctx);
  const drift = gainOf(0);
  noise.connect(filterOf('lowpass', 9, 0.5)).connect(drift).connect(hum.detune);

  const level = gainOf(0);
  const lips = [filterOf('lowpass', CLOSED, 0), filterOf('lowpass', CLOSED, 0)];
  lips[0].connect(lips[1]).connect(level).connect(output);

  const body = gainOf(0.32);
  hum.connect(body).connect(lips[0]);
  const mouth = [[800, 2.2, 1], [1500, 3, 1.3], [3000, 2.5, 1.1]].map(([hz, q, amount]) => {
    const filter = filterOf('bandpass', hz, q);
    hum.connect(filter).connect(gainOf(amount)).connect(lips[0]);
    return filter;
  });

  hum.start();
  noise.start();

  // steps: [value, time, how slowly it gets there]
  const glide = (param, steps) => {
    param.cancelScheduledValues(steps[0][1]);
    steps.forEach(([value, at, speed]) => param.setTargetAtTime(value, at, speed));
  };

  return {
    say: (word, { at, pitch, pace, brightness, smoothness, melody, energy, wobble, cuteness }) => {
      const { syllables, rests, closes, text } = word;
      if (!syllables.length) return; // the last sound fades out by itself
      const end = at + word.duration / pace;
      const soft = 0.014 + 0.022 * smoothness;
      const notes = [];
      const volumes = [];
      const openings = [];
      const shapes = [[], []];

      let start = at;
      syllables.forEach(({ vowel, stress, length: scripted }, k) => {
        const length = scripted / pace;
        const note = inTune(noteFor(word, k, energy) * melody);
        const loud = LOUDNESS * (1 - energy * 0.4 * (1 - stress));
        // Swoops up into each important note, the way a small creature chirps
        if (stress === 1) notes.push([pitch * semitones(note - 4 * cuteness), start, 0.012]);
        notes.push([pitch * semitones(note), start + (stress === 1 ? length * 0.22 : 0), soft]);
        volumes.push([loud, start, soft]);
        if (k < syllables.length - 1 || !rests) volumes.push([loud * (0.2 + 0.7 * smoothness), start + length * 0.7, soft]);
        openings.push([1100 * 2 ** (3.4 * brightness * (0.6 + 0.4 * stress)), start, soft]);
        // A smaller mouth has higher resonances, which is most of what makes a voice sound cute
        VOWELS[vowel].forEach((hz, i) => shapes[i].push([hz * (1 + 0.4 * cuteness), start, soft]));
        start += length;
      });

      const tail = rests ? end - 0.03 : end + 0.1;
      openings.push([CLOSED, tail - 0.03, 0.022]);
      volumes.push([0, tail, 0.04]);
      if (closes && !text.endsWith('!')) notes.push([notes.at(-1)[0] * semitones(-4 * melody), tail - 0.03, 0.06]);

      glide(hum.frequency, notes);
      glide(level.gain, volumes);
      lips.forEach((filter) => glide(filter.frequency, openings));
      shapes.forEach((shape, i) => glide(mouth[i].frequency, shape)); // the third resonance stays put
      glide(drift.gain, [[4500 * wobble, at, 0.05]]);
    },
    stop: (at) => {
      glide(level.gain, [[0, at, 0.006]]); // nearly instant, as if someone cut the microphone
      hum.stop(at + 0.1);
      noise.stop(at + 0.1);
    },
  };
}

// The "tch" of a tongue leaving the teeth: a breath of soft noise, and a small falling pop under it that keeps it round
export function addTch(ctx, output, at) {
  const length = 0.09;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const fade = (loud, attack, seconds) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    gain.connect(output);
    return gain;
  };

  const breath = ctx.createBufferSource();
  breath.buffer = buffer;
  const teeth = ctx.createBiquadFilter();
  teeth.type = 'bandpass';
  teeth.frequency.setValueAtTime(3400 + Math.random() * 500, at); // never quite the same twice
  teeth.frequency.exponentialRampToValueAtTime(2300, at + length);
  teeth.Q.value = 1.3;
  breath.connect(teeth).connect(fade(0.34, 0.004, length));
  breath.start(at);

  const pop = ctx.createOscillator();
  pop.frequency.setValueAtTime(1050, at);
  pop.frequency.exponentialRampToValueAtTime(420, at + 0.035);
  pop.connect(fade(0.16, 0.002, 0.045));
  pop.start(at);
  pop.stop(at + 0.05);
}

// Only called from a click, which is when browsers allow sound
export function playTch() {
  if (!Howler.ctx) Howler.volume(Howler.volume()); // makes Howler create its engine
  const { ctx } = Howler;
  if (!ctx) return;
  const play = () => addTch(ctx, Howler.masterGain, ctx.currentTime + 0.005);
  if (ctx.state === 'running') play();
  else ctx.resume().then(play).catch(() => {});
}

// Speaks through the site's existing sound engine. Browsers keep it silent until the visitor has clicked or
// pressed a key, so this checks before every word and joins in as soon as it is allowed.
export function createSpeaker() {
  let voice = null;
  let master = null;
  return {
    say: (word, { volume, ...options }) => {
      if (!volume) return;
      if (!Howler.ctx) Howler.volume(Howler.volume()); // makes Howler create its engine
      const { ctx } = Howler;
      if (!ctx) return;
      if (ctx.state !== 'running') {
        ctx.resume();
        return;
      }
      if (!voice) {
        Howler.autoSuspend = false; // Howler can't see this voice, and would switch off halfway through
        master = ctx.createGain();
        master.connect(Howler.masterGain);
        voice = createVoice(ctx, master);
      }
      master.gain.value = volume;
      voice.say(word, { at: ctx.currentTime, ...options });
    },
    stop: () => {
      if (!voice) return;
      voice.stop(Howler.ctx.currentTime);
      voice = null;
      Howler.autoSuspend = true;
    },
  };
}
