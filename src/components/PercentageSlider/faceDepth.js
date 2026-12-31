// How far each point of the portraits stands out of the wall, 0 (background) to about 1 (tip of the nose).
// Every portrait has the same pose, so one hand-made map fits all of them. Measured on an 800 x 800 image.
const MIDDLE = 397;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const dome = (x, y, cx, cy, rx, ry) => Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2));
const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);

// The line of the nose from brow to lip: [y, height]. It steps out sharply under the brow into a high Roman bridge,
// humps slightly, then runs almost straight to the tip.
const NOSE = [[326, 0], [340, 0.03], [356, 0.14], [374, 0.19], [396, 0.205], [422, 0.245], [432, 0.22], [448, 0]];
const noseHeight = (y) => {
  const next = NOSE.findIndex(([at]) => at > y);
  if (next < 1) return 0;
  const [[y0, h0], [y1, h1]] = [NOSE[next - 1], NOSE[next]];
  return h0 + ((h1 - h0) * (y - y0)) / (y1 - y0);
};

export function faceDepth(x, y) {
  const side = Math.abs(x - MIDDLE);
  let depth = 0;

  // Shoulders slope down from the neck and roll away at their edge
  const slope = 575 + Math.max(0, (side - 90) / 290) ** 1.5 * 190;
  if (y > slope) depth = 0.1 + 0.24 * Math.sqrt(clamp01((y - slope) / 110)) * (1 - 0.45 * clamp01(side / 400) ** 2);

  if (y > 470 && y < 690 && side < 98) depth = Math.max(depth, 0.14 + 0.2 * Math.sqrt(1 - (side / 98) ** 2));

  [254, 532].forEach((ear) => {
    const d = dome(x, y, ear, 385, 24, 55);
    if (d > 0) depth = Math.max(depth, 0.24 + 0.1 * d);
  });

  const hair = dome(x, y, MIDDLE, 238, 184, 126);
  if (hair > 0) depth = Math.max(depth, 0.26 + 0.44 * hair);

  const face = dome(x, y, MIDDLE, 372, 134, 184);
  if (face > 0) {
    let skin = 0.28 + 0.4 * face;
    skin += noseHeight(y) * Math.exp(-((side / (17 + 11 * clamp01((y - 380) / 45))) ** 2));
    skin += 0.05 * bump(x, y, MIDDLE, 322, 105, 14); // brow
    skin -= 0.07 * (bump(x, y, 338, 352, 32, 17) + bump(x, y, 455, 352, 32, 17)); // eye sockets
    skin += 0.06 * bump(x, y, MIDDLE, 467, 40, 15); // lips
    skin += 0.06 * bump(x, y, MIDDLE, 522, 38, 20); // chin
    depth = Math.max(depth, skin);
  }
  return depth;
}
