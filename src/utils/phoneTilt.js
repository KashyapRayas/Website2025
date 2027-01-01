const FULL_TILT = 0.32; // this far from the resting angle, in radians, counts as fully tilted
const SETTLE_MS = 30000; // the resting angle drifts this slowly, so a held tilt stays put

const clamp = (v, limit = 1) => Math.min(limit, Math.max(-limit, v));
const radians = (degrees) => (degrees * Math.PI) / 180;

export const isPhone = () => window.matchMedia('(hover: none)').matches && 'DeviceOrientationEvent' in window;

let isReceiving = false;

// iPhones share motion only after the visitor allows it, and only a tap may ask. Android has the same function but
// usually sends motion without asking, so the only reliable sign is whether any has arrived.
export const tiltNeedsPermission = () => isPhone() && !isReceiving && typeof DeviceOrientationEvent.requestPermission === 'function';

export const askForTilt = () => DeviceOrientationEvent.requestPermission().then((answer) => answer === 'granted').catch(() => false);

// The angle, in radians, at which a weight on a string would hang across the screen. Positive is to the right.
const hangAngle = (right, down, intoScreen) => {
  const angle = Math.atan2(right, Math.max(down, 0));
  const leaned = 1 + 1.1 * Math.max(intoScreen, 0); // a phone held leaning back shows less of its tilt, so make up for it
  const flat = Math.min(1, Math.hypot(right, down) / 0.35) ** 2; // on a table there is no down to hang towards
  return angle * leaned * flat;
};

// Calls onTilt with -1 to 1 across and down as the phone is tilted, and the angle a weight would hang at
export function watchPhoneTilt(onTilt) {
  if (!isPhone()) return () => {};
  let rest = null;
  let last = 0;

  const onOrientation = ({ beta, gamma, timeStamp }) => {
    if (beta === null || gamma === null) return;
    isReceiving = true;
    // Worked out from the direction of gravity, because the raw angles jump when a phone is held upright
    const b = radians(beta);
    const g = radians(gamma);
    const across = Math.asin(clamp(Math.cos(b) * Math.sin(g)));
    const down = Math.atan2(Math.sin(b), Math.cos(b) * Math.cos(g));
    const turned = radians(window.screen.orientation?.angle ?? 0);
    const x = across * Math.cos(turned) + down * Math.sin(turned);
    const y = down * Math.cos(turned) - across * Math.sin(turned);

    const right = Math.cos(b) * Math.sin(g);
    const bottom = Math.sin(b);
    const hang = hangAngle(
      right * Math.cos(turned) + bottom * Math.sin(turned),
      bottom * Math.cos(turned) - right * Math.sin(turned),
      Math.cos(b) * Math.cos(g),
    );

    if (!rest) rest = { x, y };
    const follow = 1 - Math.exp(-Math.min(timeStamp - last, 100) / SETTLE_MS);
    last = timeStamp;
    // Turning further than the full tilt drags the resting angle along, so turning back responds straight away
    const settle = (from, to) => {
      const drifted = from + (to - from) * follow;
      return to - clamp(to - drifted, FULL_TILT);
    };
    rest = { x: settle(rest.x, x), y: settle(rest.y, y) };

    onTilt({ x: (x - rest.x) / FULL_TILT, y: (y - rest.y) / FULL_TILT, hang });
  };

  window.addEventListener('deviceorientation', onOrientation);
  return () => window.removeEventListener('deviceorientation', onOrientation);
}
