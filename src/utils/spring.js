// x chases the target given to step, with some overshoot when the damping is low
export const spring = (stiffness, damping) => {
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
