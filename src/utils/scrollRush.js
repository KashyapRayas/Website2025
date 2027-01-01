const WINDOW_MS = 2500;
const BORDERS = 2; // passing this many within the window is a rush: a jump across sections, or darting between two
const SAMPLE_MS = 100; // finding the current section measures the page, so not on every scroll event

const currentSection = () => {
  const middle = window.innerHeight / 2;
  return [...document.querySelectorAll('main section[id]')].findLastIndex((el) => el.getBoundingClientRect().top <= middle);
};

// Returns a function to call on every scroll event. It calls onRush while the visitor is racing through the page.
export function createRushWatcher(onRush) {
  let section = currentSection();
  let sampled = 0;
  let passed = []; // when each border was passed

  return () => {
    const now = performance.now();
    if (now - sampled < SAMPLE_MS) return;
    sampled = now;
    const next = currentSection();
    if (next === section) return;
    passed = passed.filter((at) => now - at < WINDOW_MS);
    for (let i = Math.abs(next - section); i > 0; i--) passed.push(now);
    section = next;
    if (passed.length >= BORDERS) onRush();
  };
}
