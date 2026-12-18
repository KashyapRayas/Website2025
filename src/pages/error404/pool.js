import { BLOCK_LEVELS } from './blockLevels';
import CHESS_PUZZLES from '../../data/chessPuzzles.json';

// Each 404 load picks a game type, then draws the next puzzle from that type's shuffled bag.
// Bags live in localStorage, so a visitor sees every puzzle of a type before any repeats,
// and the same puzzle never shows twice in a row (including across a bag refill).
const CHESS_SHARE = 0.5; // chance a load is a chess puzzle; the rest are block levels
const KEY = 'e404-pool-v1';

const POOLS = {
  chess: CHESS_PUZZLES.map((p) => p.id),
  block: BLOCK_LEVELS.map((l) => l.id),
};

function shuffle(a) {
  const arr = [...a];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode etc. */ }
}

function draw(store, kind) {
  const valid = new Set(POOLS[kind]);
  let bag = (store[kind] || []).filter((id) => valid.has(id)); // drop ids removed from the data
  if (!bag.length) {
    bag = shuffle(POOLS[kind]);
    if (bag.length > 1 && bag[0] === store.last) bag.push(bag.shift());
  }
  const id = bag.shift();
  store[kind] = bag;
  store.last = id;
  return id;
}

function resolve(kind, id) {
  if (kind === 'chess') {
    const puzzle = CHESS_PUZZLES.find((p) => p.id === id);
    return puzzle && { kind, puzzle };
  }
  const level = BLOCK_LEVELS.find((l) => l.id === id);
  return level && { kind, level };
}

/**
 * Optional override for previewing: ?puzzle=chess, ?puzzle=block, ?puzzle=chess:<puzzleId>, ?puzzle=block:<0-5>
 */
function fromQuery() {
  const q = new URLSearchParams(window.location.search).get('puzzle');
  if (!q) return null;
  const [kind, arg] = q.split(':');
  if (!POOLS[kind]) return null;
  if (arg === undefined) return { kind };
  const id = kind === 'block' ? `block-${arg}` : arg;
  return resolve(kind, id) || { kind };
}

let picked = null;

/** Pick once per page load (module-level so StrictMode's double render doesn't draw twice). */
export function pickPuzzle() {
  if (picked) return picked;
  const forced = fromQuery();
  if (forced?.puzzle || forced?.level) return (picked = forced);
  const store = load();
  // Visitors who opted out of chess once only get block levels from then on.
  const kind = forced?.kind || (store.noChess ? 'block' : Math.random() < CHESS_SHARE ? 'chess' : 'block');
  const id = draw(store, kind);
  save(store);
  return (picked = resolve(kind, id));
}

/** "Don't play chess?" — swap to the next block level and remember the choice. */
export function switchToBlock() {
  const store = load();
  const id = draw(store, 'block');
  store.noChess = true;
  save(store);
  return (picked = resolve('block', id));
}
