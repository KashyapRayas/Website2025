import { isPhone } from './phoneTilt';

const MOST_S = 0.05; // longest gap between two readings that still counts as one movement

// Calls onShake with how hard the phone is being moved (across and down, in m/s²) and for how long, in seconds
export function watchPhoneShake(onShake) {
  if (!isPhone() || !('DeviceMotionEvent' in window)) return () => {};
  const gravity = { x: 0, y: 0, known: false };
  let last = 0;

  const onMotion = ({ acceleration, accelerationIncludingGravity: total, timeStamp }) => {
    const seconds = Math.min((timeStamp - last) / 1000, MOST_S);
    last = timeStamp;
    if (acceleration && acceleration.x !== null) {
      onShake({ x: acceleration.x, y: -acceleration.y }, seconds);
      return;
    }
    if (!total || total.x === null) return;
    // Phones without a gyroscope can't separate gravity out, so treat whatever stays constant as gravity
    if (!gravity.known) Object.assign(gravity, { x: total.x, y: total.y, known: true });
    gravity.x += (total.x - gravity.x) * 0.1;
    gravity.y += (total.y - gravity.y) * 0.1;
    onShake({ x: total.x - gravity.x, y: gravity.y - total.y }, seconds);
  };

  window.addEventListener('devicemotion', onMotion);
  return () => window.removeEventListener('devicemotion', onMotion);
}
