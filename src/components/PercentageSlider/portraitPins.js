import { Box, Camera, Color, Mat4, Mesh, Plane, Program, Raycast, Renderer, Texture, Transform, Vec3 } from 'ogl';
import { faceDepth } from './faceDepth';

const PINS = 48; // per side; each one becomes a Lego stud
const BRICK_LENGTHS = [2, 3, 4, 4]; // bricks are two studs deep and this many long
const BRICK_H = 0.06;
const ATLAS = 5; // portraits per side of the texture
const CELL_PX = 400;
const RELIEF = 0.55; // how far his nose stands out; the board is 2 wide

// He stands in front of the background, and the surface curves smoothly back between them.
// Heights are measured from the flat Lego wall it all folds into.
const HIM_Z = 0.06;
const BACK_Z = -0.36;
const EDGE_BLUR = 2.2; // how gradual that curve is, in pins
const OVERSCAN = 1.07; // slightly larger than the frame, so no edges come into view while it turns
const EMPTY = -1; // no portrait yet, just the baseplate
const CHANGE_S = 1.1;
const SPREAD_S = 1.15; // how long a wave takes to cross the board
const BRUSH = 0.09;
const REPAINT_S = 1.2;
const JITTER_S = 0.16; // no two bricks move at exactly the same moment
const HEAL_MS = 1600; // how long a patchwork stays after the cursor leaves
const TURN = 0.1; // furthest the pins turn inside the frame, in radians
const TILT = 2.2; // furthest the frame itself tilts, in degrees
const PHONE_BOOST = 1.6; // a phone in the hand can tilt further than a cursor before it feels like too much
const CAMERA_Z = 4.1;

const VERTEX = /* glsl */ `
  precision highp float;
  attribute vec3 position;
  attribute vec3 normal;
  attribute vec2 uv;
  attribute vec2 aPin;      // column and row, from the top left
  attribute vec4 aHeights;  // at its corners: top left, top right, bottom left, bottom right
  attribute vec4 aLights;
  attribute vec4 aBrick;    // middle of its brick, and half its size
  attribute float aAxis;    // which way its brick tips over
  attribute float aUnder;   // 1 for the baseplate underneath
  attribute vec3 aChange;   // old portrait, new portrait, start time
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uTime;
  uniform vec3 uPress;      // where a finger rests on the board, and how firmly
  varying vec2 vUv;
  varying vec2 vPinUv;
  varying float vPortrait;
  varying float vLight;
  varying float vFront;
  varying float vLego;
  varying float vPlate;
  varying float vShadow;
  varying vec2 vBrickMid;
  varying vec2 vInBrick;
  varying vec2 vBrickHalf;

  // Neighbouring pins share their corners, which makes one unbroken surface
  float atCorner(vec4 corners) {
    vec2 side = step(0.0, position.xy);
    return mix(mix(corners.z, corners.w, side.x), mix(corners.x, corners.y, side.x), side.y);
  }

  void main() {
    float p = clamp((uTime - aChange.z) / ${CHANGE_S.toFixed(2)}, 0.0, 1.0);
    // Four beats: the picture packs down into a brick, the brick comes off and tips over, it clicks back in,
    // and the next picture springs out of it. Pins switch one by one from the middle, so nothing is ever see-through.
    vec2 mid = vec2((aPin.x + 0.5) / ${PINS.toFixed(1)} * 2.0 - 1.0, 1.0 - (aPin.y + 0.5) / ${PINS.toFixed(1)} * 2.0);
    float outward = length((mid - aBrick.xy) / aBrick.zw) / 1.414;
    float folded = smoothstep(0.0, 0.13, p);
    float spring = clamp((p - 0.83 - outward * 0.05) / 0.12, 0.0, 1.0) - 1.0;
    float flatness = folded * (1.0 - (1.0 + 2.7 * spring * spring * spring + 1.7 * spring * spring));
    float lego = step(0.015 + outward * 0.1, p) * step(p, 0.84 + outward * 0.09);

    float drop = clamp((p - 0.5) / 0.25, 0.0, 1.0);
    float lift = (1.0 - pow(1.0 - clamp((p - 0.13) / 0.32, 0.0, 1.0), 3.0)) * (1.0 - drop * drop * drop);
    float press = p > 0.75 && p < 0.84 ? 0.012 * sin((p - 0.75) / 0.09 * 3.1416) : 0.0;
    float turn = smoothstep(0.17, 0.65, p); // halfway at 0.41, when the brick is edge-on and changes colour
    float angle = 3.1416 * (turn < 0.5 ? turn : turn - 1.0) * (1.0 - aUnder);
    vPortrait = turn < 0.5 ? aChange.x : aChange.y;

    vec2 at = (aPin + 0.5) / ${PINS.toFixed(1)};
    vec2 center = vec2(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0);
    float dent = uPress.z * exp(-dot(center - uPress.xy, center - uPress.xy) / 0.03);
    float inWall = flatness * (1.0 - aUnder);
    float top = mix(atCorner(aHeights), 0.0, inWall) - 0.13 * dent;
    float isLoose = step(0.13, p) * step(p, 0.83);
    float bottom = mix(${(BACK_Z - 0.1).toFixed(2)}, top - ${BRICK_H.toFixed(3)}, isLoose);

    // The baseplate waits out of sight until its brick comes off
    float isEmpty = step(vPortrait, -0.5);
    float plate = aUnder * max(isLoose, isEmpty);
    top = mix(top, mix(${(BACK_Z - 0.12).toFixed(2)}, ${(-BRICK_H - 0.004).toFixed(3)}, plate), aUnder);
    bottom = mix(bottom, top - 0.1, aUnder);
    // Further away is drawn larger, so seen straight on the picture is undistorted
    float scale = ${OVERSCAN.toFixed(2)} * (1.0 - top / ${CAMERA_Z.toFixed(1)});
    vec3 pos = vec3((center + position.xy * ${(2 / PINS).toFixed(5)}) * scale, mix(bottom, top, position.z + 0.5));

    float c = cos(angle);
    float si = sin(angle);
    vec3 pivot = vec3(aBrick.xy * ${OVERSCAN.toFixed(2)}, top - ${(BRICK_H / 2).toFixed(3)});
    vec3 arm = pos - pivot;
    vInBrick = arm.xy;
    vec3 axis = vec3(cos(aAxis), sin(aAxis), 0.0);
    pos = pivot + arm * c + cross(axis, arm) * si + axis * dot(axis, arm) * (1.0 - c);
    pos.z += (lift * 0.24 - press) * (1.0 - aUnder);
    vec3 facing = normal * c + cross(axis, normal) * si + axis * dot(axis, normal) * (1.0 - c);
    // Matte plastic under one soft light from the top left, whichever way the brick is turned
    float matte = 0.56 + 0.44 * max(0.0, dot(facing, normalize(vec3(-0.4, 0.5, 0.95)))) / 0.829;
    // Dark right under the brick, softer as it rises
    vShadow = mix(0.66 - 0.2 * lift, 0.3, isEmpty);
    vPlate = plate;

    vFront = step(0.5, normal.z);
    vLego = lego * (1.0 - aUnder);
    vBrickHalf = aBrick.zw * ${OVERSCAN.toFixed(2)};
    vBrickMid = vec2(aBrick.x * 0.5 + 0.5, 0.5 - aBrick.y * 0.5);
    vUv = uv;
    vPinUv = aPin;
    float restLight = mix(0.66 + 0.24 * normal.y - 0.14 * normal.x, atCorner(aLights), vFront);
    vLight = mix(restLight, matte, max(vLego, plate));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D tMap;
  uniform sampler2D tBricks; // the same portraits, one pixel per stud
  uniform vec3 uGreen;
  varying vec2 vUv;
  varying vec2 vPinUv;
  varying float vPortrait;
  varying float vLight;
  varying float vFront;
  varying float vLego;
  varying float vPlate;
  varying float vShadow;
  varying vec2 vBrickMid;
  varying vec2 vInBrick;
  varying vec2 vBrickHalf;

  void main() {
    if (vPortrait < -0.5 && vPlate < 0.5) discard;
    // The end of a pin shows its piece of the picture; its sides take the colour from the middle of that piece
    vec2 local = mix(vec2(0.5), vec2(vUv.x, 1.0 - vUv.y), vFront);
    vec2 inPortrait = clamp((vPinUv + local) / ${PINS.toFixed(1)}, 0.002, 0.998);
    float index = floor(vPortrait + 0.5);
    vec2 cell = vec2(mod(index, ${ATLAS.toFixed(1)}), floor(index / ${ATLAS.toFixed(1)}));
    vec2 st = (cell + inPortrait) / ${ATLAS.toFixed(1)};
    vec3 color = texture2D(tMap, vec2(st.x, 1.0 - st.y)).rgb;
    vec2 pinAt = (cell + (vPinUv + 0.5) / ${PINS.toFixed(1)}) / ${ATLAS.toFixed(1)};

    // Every stud keeps its own colour, so he stays recognisable, pulled slightly towards one colour per brick
    vec2 brickAt = (cell + clamp(vBrickMid, 0.03, 0.97)) / ${ATLAS.toFixed(1)};
    vec3 plastic = mix(texture2D(tBricks, vec2(pinAt.x, 1.0 - pinAt.y)).rgb, texture2D(tBricks, vec2(brickAt.x, 1.0 - brickAt.y)).rgb, 0.2);

    // Studs: soft round tops with a gentle shade on the side away from the light
    vec2 stud = vec2(vUv.x, 1.0 - vUv.y) - 0.5;
    float r = length(stud);
    float facing = dot(stud / max(r, 0.001), vec2(-0.707));
    float ring = smoothstep(0.2, 0.32, r) * (1.0 - smoothstep(0.32, 0.38, r));
    float shade = (1.0 - smoothstep(0.28, 0.5, length(stud - 0.06))) * smoothstep(0.31, 0.37, r);
    float relief = 0.03 * (1.0 - smoothstep(0.3, 0.36, r)) + 0.09 * ring * facing - 0.13 * shade;
    vec2 rim = vBrickHalf - abs(vInBrick);
    float seam = 1.0 - smoothstep(0.001, 0.005, min(rim.x, rim.y));
    color = mix(color, plastic * (1.0 + (relief - 0.2 * seam) * vFront), vLego);
    color = mix(color, uGreen * (1.0 + relief * vFront) * (1.0 - vShadow), vPlate);
    // A thin seam around each pin, just enough to tell them apart
    vec2 edge = min(vUv, 1.0 - vUv);
    float bevel = -0.03 * vFront * (1.0 - max(vLego, vPlate)) * (1.0 - smoothstep(0.0, 0.09, min(edge.x, edge.y)));
    vec3 lit = color * vLight + bevel;
    gl_FragColor = vec4(lit, 1.0);
  }
`;

// Closes the gaps between pins at different heights
const PLATE_VERTEX = /* glsl */ `
  precision highp float;
  attribute vec3 position;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PLATE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  void main() {
    gl_FragColor = vec4(uColor * 0.4, 1.0);
  }
`;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

// Light comes from the top left: slopes facing it are brighter, and he throws a soft shadow on the background
const lightAt = (depthAt, x, y) => {
  const here = depthAt(x, y);
  const slope = depthAt(x + 1, y) - depthAt(x - 1, y) + depthAt(x, y + 1) - depthAt(x, y - 1);
  let shadow = 0;
  for (let k = 1; k <= 7; k += 1) shadow = Math.max(shadow, clamp((depthAt(x - k, y - k) - here - k * 0.045) * 3, 0, 1));
  return clamp(1 + slope * 0.55, 0.78, 1.14) * (1 - 0.26 * shadow);
};

const SIDE = PINS + 1; // corners per side

const blur = (grid) => {
  const reach = Math.ceil(EDGE_BLUR * 2.5);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * EDGE_BLUR ** 2)));
  const total = weights.reduce((a, b) => a + b);
  const pass = (from, dx, dy) => from.map((_, i) => {
    const x = i % SIDE;
    const y = Math.floor(i / SIDE);
    return weights.reduce((sum, w, k) => sum + w * from[clamp(y + (k - reach) * dy, 0, PINS) * SIDE + clamp(x + (k - reach) * dx, 0, PINS)], 0) / total;
  });
  return pass(pass(grid, 1, 0), 0, 1);
};

// Heights and light at every corner. Only the area around his outline is blurred, so his features stay sharp.
const sculpt = () => {
  const depthAt = (x, y) => faceDepth((clamp(x, 0, PINS) / PINS) * 800, (clamp(y, 0, PINS) / PINS) * 800);
  const corners = Array.from({ length: SIDE * SIDE }, (_, i) => [i % SIDE, Math.floor(i / SIDE)]);
  const isHim = corners.map(([x, y]) => (depthAt(x, y) > 0.05 ? 1 : 0));
  const sharpness = blur(isHim).map((v) => clamp((Math.abs(v * 2 - 1) - 0.7) / 0.3, 0, 1));
  const soften = (grid) => blur(grid).map((v, i) => v + (grid[i] - v) * sharpness[i]);
  return {
    heights: soften(corners.map(([x, y], i) => (isHim[i] ? HIM_Z + depthAt(x, y) * RELIEF : BACK_Z))),
    lights: soften(corners.map(([x, y]) => lightAt(depthAt, x, y))),
  };
};

// Lets the browser scroll, animate and respond before the next step
const breathe = () => new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve)); });

// A pin-art toy: he presses his face into it from behind the wall, and each pin carries a piece of the picture.
// Set up in small steps, so the page stays responsive in between.
export async function createPortraitPins({ canvas, images, calm, onMix }) {
  const renderer = new Renderer({ canvas, alpha: true, antialias: true, dpr: Math.min(window.devicePixelRatio, 2) });
  // The renderer writes its own size onto the canvas, which would make the page jump
  const fitToPage = () => {
    canvas.style.width = '';
    canvas.style.height = '';
  };
  fitToPage();
  const { gl } = renderer;
  gl.clearColor(0, 0, 0, 0);

  const atlas = document.createElement('canvas');
  atlas.width = ATLAS * CELL_PX;
  atlas.height = ATLAS * CELL_PX;
  const ctx = atlas.getContext('2d');
  for (let i = 0; i < images.length; i += 1) {
    if (i % 4 === 0) await breathe();
    ctx.drawImage(images[i], (i % ATLAS) * CELL_PX, Math.floor(i / ATLAS) * CELL_PX, CELL_PX, CELL_PX);
  }
  await breathe();

  const studs = document.createElement('canvas');
  studs.width = ATLAS * PINS;
  studs.height = studs.width;
  const studCtx = studs.getContext('2d');
  studCtx.imageSmoothingQuality = 'high';
  studCtx.drawImage(atlas, 0, 0, studs.width, studs.height);

  const count = PINS * PINS;
  await breathe();
  const { heights, lights } = sculpt();
  await breathe();
  // Every pin has another underneath, for the baseplate that shows when bricks come off
  const total = count * 2;

  const pinAt = new Float32Array(total * 2);
  const pinHeights = new Float32Array(total * 4);
  const pinLights = new Float32Array(total * 4);
  const change = new Float32Array(total * 3);
  const brickOf = new Float32Array(total * 4);
  const isUnder = new Float32Array(total);
  const axis = new Float32Array(total);
  const pins = [];
  const bricks = [];
  const ends = []; // how far each course has been filled
  for (let i = 0; i < count; i += 1) {
    const col = i % PINS;
    const row = Math.floor(i / PINS);
    pinAt.set([col, row], i * 2);
    const corner = row * SIDE + col;
    const corners = [corner, corner + 1, corner + SIDE, corner + SIDE + 1];
    pinHeights.set(corners.map((at) => heights[at]), i * 4);
    pinLights.set(corners.map((at) => lights[at]), i * 4);
    change.set([EMPTY, EMPTY, -10], i * 3);
    const under = count + i;
    pinAt.set([col, row], under * 2);
    isUnder[under] = 1;
    change.set([EMPTY, EMPTY, -10], under * 3);
    pins.push({ x: ((col + 0.5) / PINS) * 2 - 1, y: 1 - ((row + 0.5) / PINS) * 2, queued: null });
    // Each course is filled with bricks of mixed lengths, never leaving a gap one stud wide
    const course = Math.floor(row / 2);
    if (row % 2 === 0 && col === (ends[course] ?? 0)) {
      const left = PINS - col;
      const fits = BRICK_LENGTHS.filter((length) => length === left || length <= left - 2);
      ends[course] = col + fits[Math.floor(Math.random() * fits.length)];
      bricks.push({ pins: [], paintedAt: -REPAINT_S, course, from: col, to: ends[course] });
    }
    const brick = bricks.findLast((b) => b.course === course && col >= b.from && col < b.to);
    brick.pins.push(i);
  }

  bricks.forEach((brick) => {
    const first = pins[brick.pins[0]];
    const end = pins[brick.pins.at(-1)];
    Object.assign(brick, {
      x: (first.x + end.x) / 2,
      y: (first.y + end.y) / 2,
      halfX: (end.x - first.x) / 2 + 1 / PINS,
      halfY: (first.y - end.y) / 2 + 1 / PINS,
    });
    brick.pins.forEach((i) => brickOf.set([brick.x, brick.y, brick.halfX, brick.halfY], i * 4));
  });

  const geometry = new Box(gl);
  geometry.addAttribute('aPin', { instanced: 1, size: 2, data: pinAt });
  geometry.addAttribute('aHeights', { instanced: 1, size: 4, data: pinHeights });
  geometry.addAttribute('aLights', { instanced: 1, size: 4, data: pinLights });
  geometry.addAttribute('aBrick', { instanced: 1, size: 4, data: brickOf });
  geometry.addAttribute('aAxis', { instanced: 1, size: 1, data: axis, usage: gl.DYNAMIC_DRAW });
  geometry.addAttribute('aUnder', { instanced: 1, size: 1, data: isUnder });
  geometry.addAttribute('aChange', { instanced: 1, size: 3, data: change, usage: gl.DYNAMIC_DRAW });
  await breathe();
  const uniforms = {
    tMap: { value: new Texture(gl, { image: atlas, generateMipmaps: false, minFilter: gl.LINEAR }) },
    tBricks: { value: new Texture(gl, { image: studs, generateMipmaps: false, minFilter: gl.LINEAR }) },
    uGreen: { value: new Color(getComputedStyle(canvas).getPropertyValue('--dark-green').trim()) },
    uTime: { value: 0 },
    uPress: { value: new Vec3(0, 0, 0) },
  };
  uniforms.tMap.value.update();
  await breathe();
  uniforms.tBricks.value.update();
  const scene = new Transform();
  const board = new Mesh(gl, { geometry, program: new Program(gl, { vertex: VERTEX, fragment: FRAGMENT, uniforms }), frustumCulled: false });
  board.setParent(scene);
  await breathe();
  const plate = new Mesh(gl, {
    geometry: new Plane(gl, { width: 2, height: 2 }),
    program: new Program(gl, { vertex: PLATE_VERTEX, fragment: PLATE_FRAGMENT, uniforms: { uColor: uniforms.uGreen } }),
  });
  plate.position.z = BACK_Z - 0.2;
  plate.scale.set(OVERSCAN * 1.2);
  plate.setParent(board);

  const camera = new Camera(gl, { fov: 26 });
  camera.position.set(0, 0, CAMERA_Z);

  let now = 0;
  let last = null;
  let frame = 0;
  let busyUntil = Infinity; // when the last brick has landed; the empty baseplate shows until the first portrait
  let active = false;
  let portrait = 0;
  let mixed = false;
  let healTimer = null;
  let brushAt = null;
  const aim = { x: 0, y: 0, on: false };
  const lean = { x: 0, y: 0 };
  const press = { x: 0, y: 0, down: false };
  // On a phone nobody hovers, so he moves more by himself
  const sway = window.matchMedia('(hover: none)').matches ? 1.8 : 1;
  let waiting = 0; // pins that have to change again once they finish
  const raycast = new Raycast();

  const setMixed = (value) => {
    if (mixed === value) return;
    mixed = value;
    onMix(value);
  };

  const turnTo = (i, to, delay = 0) => {
    const at = i * 3;
    if (calm) {
      change.set([to, to, -10], at);
    } else {
      const progress = (now - change[at + 2]) / CHANGE_S;
      if (progress > 0.4 && progress < 1) { // too late to change its mind, so go again afterwards
        if (pins[i].queued === null) waiting += 1;
        pins[i].queued = to;
        return;
      }
      if (pins[i].queued !== null) waiting -= 1;
      pins[i].queued = null;
      if (progress >= 1) change[at] = change[at + 1];
      if (progress > 0 && progress <= 0.4) change[at + 1] = to;
      else change.set([change[at], to, to === change[at] ? -10 : now + delay], at);
      busyUntil = Math.max(busyUntil, change[at + 2] + CHANGE_S);
    }
    change.copyWithin((count + i) * 3, at, at + 3);
    geometry.attributes.aChange.needsUpdate = true;
  };

  // Tips a brick over in the direction something is moving, unless it is already in the air
  const tipTowards = (brick, x, y) => {
    const progress = (now - change[brick.pins[0] * 3 + 2]) / CHANGE_S;
    if (progress > 0 && progress < 1) return;
    const angle = Math.atan2(x, -y);
    brick.pins.forEach((i) => { axis[i] = angle; });
    geometry.attributes.aAxis.needsUpdate = true;
  };

  const runQueue = () => {
    if (!waiting) return;
    pins.forEach((pin, i) => {
      if (pin.queued === null || now - change[i * 3 + 2] < CHANGE_S) return;
      turnTo(i, pin.queued);
    });
  };

  const render = () => {
    uniforms.uTime.value = now;
    // The baseplate is the second half of the pins. It is hidden while no bricks are moving, so skip it.
    geometry.instancedCount = now > busyUntil ? count : total;
    renderer.render({ scene, camera });
  };

  const tick = (ms) => {
    frame = requestAnimationFrame(tick);
    const dt = last === null ? 0 : Math.min((ms - last) / 1000, 1 / 20);
    last = ms;
    now += dt;
    runQueue();
    // Left alone he sways slightly, so it is clear there is depth here
    const x = aim.on ? aim.x : Math.sin(now * 0.6) * 0.55 * sway;
    const y = aim.on ? aim.y : Math.sin(now * 0.43 + 1) * 0.3 * sway;
    const rate = aim.on ? 4 : 2;
    lean.x = ease(lean.x, x, rate, dt);
    lean.y = ease(lean.y, y, rate, dt);
    board.rotation.y = lean.x * TURN;
    board.rotation.x = lean.y * TURN;
    canvas.style.transform = `perspective(900px) rotateX(${(-lean.y * TILT).toFixed(2)}deg) rotateY(${(lean.x * TILT).toFixed(2)}deg)`;
    const pressed = uniforms.uPress.value;
    pressed.set(ease(pressed.x, press.x, 18, dt), ease(pressed.y, press.y, 18, dt), ease(pressed.z, press.down ? 1 : 0, 9, dt));
    render();
  };

  const wake = () => {
    if (calm) {
      if (active) render();
      return;
    }
    if (active && !frame) frame = requestAnimationFrame(tick);
    if (!active) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = null;
    }
  };

  // Where the cursor touches the board, in the board's own coordinates
  const locate = (e) => {
    const box = canvas.parentElement.getBoundingClientRect(); // the canvas itself tilts, its frame doesn't
    raycast.castMouse(camera, [((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2]);
    const toBoard = new Mat4().inverse(board.worldMatrix);
    const origin = raycast.origin.clone().applyMatrix4(toBoard);
    const direction = raycast.direction.clone().transformDirection(toBoard);
    const height = RELIEF * 0.4;
    const t = (height - origin.z) / direction.z;
    const scale = OVERSCAN * (1 - height / CAMERA_Z);
    return { x: (origin.x + direction.x * t) / scale, y: (origin.y + direction.y * t) / scale };
  };

  const paint = ({ x, y }, heading) => {
    bricks.forEach((brick) => {
      const near = Math.abs(brick.x - x) < brick.halfX + BRUSH && Math.abs(brick.y - y) < brick.halfY + BRUSH;
      if (!near || now - brick.paintedAt < REPAINT_S) return;
      brick.paintedAt = now;
      const current = change[brick.pins[0] * 3 + 1];
      const to = (current + 1 + Math.floor(Math.random() * (images.length - 1))) % images.length;
      tipTowards(brick, heading.x, heading.y);
      brick.pins.forEach((i) => turnTo(i, to));
      setMixed(true);
    });
  };

  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    fitToPage();
    camera.perspective({ aspect: 1 });
    render();
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  if (calm) board.rotation.set(0.06, -TURN, 0); // a still view that shows the depth
  resize();

  // Changes every brick to one portrait, spreading out from a point on the board
  const show = (index, from = { x: 0, y: 0 }) => {
    clearTimeout(healTimer);
    portrait = index;
    setMixed(false);
    if (busyUntil === Infinity) busyUntil = now;
    bricks.forEach((brick) => {
      brick.paintedAt = -REPAINT_S;
      tipTowards(brick, brick.x - from.x, brick.y - from.y);
      const delay = (Math.hypot(brick.x - from.x, brick.y - from.y) / 2) * SPREAD_S + Math.random() * JITTER_S;
      brick.pins.forEach((i) => turnTo(i, index, delay));
    });
    if (calm) render();
  };

  return {
    show,
    locate,
    // Tilts towards the cursor, like a card held under a light
    tilt: (e) => {
      const box = canvas.parentElement.getBoundingClientRect();
      aim.x = clamp(((e.clientX - box.left) / box.width) * 2 - 1, -1, 1);
      aim.y = clamp(((e.clientY - box.top) / box.height) * 2 - 1, -1, 1);
      aim.on = true;
    },
    tiltTo: ({ x, y }) => Object.assign(aim, { x: x * PHONE_BOOST, y: y * PHONE_BOOST, on: true }),
    rest: () => { aim.on = false; },
    brush: (e) => {
      if (calm) return;
      clearTimeout(healTimer);
      const to = locate(e);
      const from = brushAt ?? to;
      // Fast movements skip pixels, so paint every step along the way
      const steps = Math.min(20, Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / BRUSH)));
      const heading = { x: to.x - from.x, y: to.y - from.y };
      for (let i = 1; i <= steps; i += 1) paint({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }, heading);
      brushAt = to;
      Object.assign(press, to, { down: true });
    },
    lift: () => {
      const from = brushAt ?? undefined;
      brushAt = null;
      press.down = false;
      clearTimeout(healTimer);
      if (mixed) healTimer = setTimeout(() => show(portrait, from), HEAL_MS);
    },
    setActive: (value) => { active = value; wake(); },
    destroy: () => {
      active = false;
      cancelAnimationFrame(frame);
      clearTimeout(healTimer);
      sizes.disconnect();
    },
  };
}
