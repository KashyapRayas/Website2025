import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import ChessBoard from './ChessBoard';
import PuzzleLayout, { PuzzleOverlay } from './PuzzleLayout';
import { play, soundForMove, unlockAudio } from './chessSound';
import { useButtonSounds } from '../../hooks/useButtonSounds';
import './ChessPuzzle.css';

// Lichess puzzle format: `fen` is the position before the opponent's move, `moves[0]` is that
// opponent move, and the player's solution alternates from moves[1].
const MISTAKE_LIMIT = 5;
const INTRO_MS = 700;    // pause before the opponent's set-up move
const REPLY_MS = 450;    // pause before the opponent answers a correct move
const REVERT_MS = 650;   // how long a wrong move stays on the board
const REVEAL_MS = 650;   // pace of the solution playback after the mistake limit
const OVERLAY_MS = 900;  // let the final move land before covering the board

// Layout breakpoints, mirrored from Error404.css
const STACKED_MQ = '(max-width: 1200px)';
const LANDSCAPE_MQ = '(max-width: 1200px) and (orientation: landscape) and (max-height: 820px)';

function applyUci(fen, uci) {
  const c = new Chess(fen);
  const mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return { fen: c.fen(), move: mv };
}

const init = (puzzle) => ({
  fen: puzzle.fen, lastMove: null, ply: 0, phase: 'intro',
  moves: 0, mistakes: 0, hints: 0, hintOn: false, mark: null, prev: null,
});

function reducer(s, a) {
  switch (a.type) {
    case 'AUTO_MOVE': { // opponent move, or a solution move during reveal
      const done = a.ply + 1 >= a.total;
      return {
        ...s, fen: a.fen, lastMove: a.lastMove, ply: a.ply + 1, mark: null,
        phase: s.phase === 'reveal' ? (done ? 'gameover' : 'reveal') : 'play',
      };
    }
    case 'CORRECT':
      return {
        ...s, fen: a.fen, lastMove: a.lastMove, ply: s.ply + 1, moves: s.moves + 1, hintOn: false,
        mark: { square: a.lastMove[1], kind: 'correct', n: s.moves }, phase: a.solved ? 'won' : 'reply',
      };
    case 'WRONG':
      return {
        ...s, prev: { fen: s.fen, lastMove: s.lastMove }, fen: a.fen, lastMove: a.lastMove,
        moves: s.moves + 1, mistakes: s.mistakes + 1, hintOn: false,
        mark: { square: a.lastMove[1], kind: 'wrong', n: s.moves }, phase: 'wrong',
      };
    case 'REVERT':
      return {
        ...s, fen: s.prev.fen, lastMove: s.prev.lastMove, prev: null, mark: null,
        phase: s.mistakes >= MISTAKE_LIMIT ? 'reveal' : 'play',
      };
    case 'HINT':
      return s.hintOn || s.phase !== 'play' ? s : { ...s, hintOn: true, hints: s.hints + 1 };
    case 'RESTART': // back to the starting position; counters are kept
      return s.phase === 'play' ? { ...init(a.puzzle), moves: s.moves, mistakes: s.mistakes, hints: s.hints } : s;
    default:
      return s;
  }
}

function winMessage(mistakes, hints) {
  if (!mistakes && !hints) return 'Flawless.';
  if (!mistakes) return 'Solved, with a nudge.';
  if (mistakes === 1) return 'Almost clean.';
  if (mistakes <= 3) return 'Got there.';
  return 'Stubborn. It paid off.';
}

function taskLine(puzzle, color) {
  const side = color === 'w' ? 'White' : 'Black';
  const mate = puzzle.themes.find((t) => /^mateIn\d$/.test(t));
  if (mate) return `${side} to move. Mate in ${mate.slice(6)}.`;
  return `${side} to move and win.`;
}

export default function ChessPuzzle({ puzzle, onSwitchGame }) {
  const [s, dispatch] = useReducer(reducer, puzzle, init);
  const stateRef = useRef(s);
  stateRef.current = s;
  const boardRef = useRef(null);
  const btnHintRef = useRef(null);
  const btnRestartRef = useRef(null);
  const [size, setSize] = useState(0);
  const [showOverlay, setShowOverlay] = useState(false);
  const [countdown, setCountdown] = useState(3);

  // The player is the side that did NOT move first in the puzzle line.
  const playerColor = puzzle.fen.split(' ')[1] === 'w' ? 'b' : 'w';
  const total = puzzle.moves.length;
  const finished = s.phase === 'won' || s.phase === 'gameover';

  // ── Fit the board to the frame ───────────────────────────────────────────
  useLayoutEffect(() => {
    const el = boardRef.current;
    const stackedMq = window.matchMedia(STACKED_MQ);
    const landscapeMq = window.matchMedia(LANDSCAPE_MQ);
    const left = document.querySelector('.e4-left');
    const wrapper = el.closest('.e4-content-wrapper');
    const block = el.closest('.e4-content-block');
    const vertical = (node, a, b) => {
      const cs = getComputedStyle(node);
      return parseFloat(cs[a + 'Top']) + parseFloat(cs[a + 'Bottom']) + (b ? parseFloat(cs[b + 'TopWidth']) + parseFloat(cs[b + 'BottomWidth']) : 0);
    };
    const measure = () => {
      let px;
      if (stackedMq.matches && !landscapeMq.matches) {
        // Stacked: board + panel should fit one screen, like the block game. Size by width,
        // capped by the height left after the panel and the frame's paddings/borders.
        const chrome = vertical(wrapper, 'padding') + vertical(block, 'padding', 'border') + 1;
        px = Math.min(el.clientWidth, window.innerHeight - (left?.offsetHeight ?? 0) - chrome);
      } else {
        // Side-by-side: fit inside the frame, with breathing room that shrinks on small frames.
        const fit = Math.min(el.clientWidth, el.clientHeight);
        px = fit - Math.min(60, Math.round(fit * 0.08));
      }
      setSize(Math.max(160, Math.floor(px / 8) * 8));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (left) ro.observe(left); // panel height changes (fonts loading, switch button hidden on win)
    // Height-only window changes don't always resize the frame (stacked layout), so listen too.
    window.addEventListener('resize', measure);
    measure();
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  // ── Automatic moves: opponent set-up / replies, and solution playback ─────
  useEffect(() => {
    const { phase, ply, fen } = s;
    const delay = phase === 'intro' ? INTRO_MS : phase === 'reply' ? REPLY_MS : phase === 'reveal' ? REVEAL_MS : null;
    if (delay === null || ply >= total) return;
    const id = setTimeout(() => {
      const uci = puzzle.moves[ply];
      const { fen: next, move } = applyUci(fen, uci);
      play(soundForMove(move));
      dispatch({ type: 'AUTO_MOVE', fen: next, lastMove: [move.from, move.to], ply, total });
    }, delay);
    return () => clearTimeout(id);
  }, [s, puzzle, total]);

  // ── Wrong move: leave it up briefly, then take it back ───────────────────
  useEffect(() => {
    if (s.phase !== 'wrong') return;
    const el = boardRef.current;
    if (el) { el.classList.remove('e4-shake'); void el.offsetWidth; el.classList.add('e4-shake'); }
    const id = setTimeout(() => dispatch({ type: 'REVERT' }), REVERT_MS);
    return () => clearTimeout(id);
  }, [s.phase, s.mistakes]);

  // ── Finish: show the overlay after the last move lands, then redirect ────
  useEffect(() => {
    if (!finished) return;
    if (s.phase === 'won') play('complete');
    const id = setTimeout(() => setShowOverlay(true), OVERLAY_MS);
    return () => clearTimeout(id);
  }, [finished, s.phase]);

  useEffect(() => {
    if (!showOverlay) return;
    setCountdown(3);
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) { clearInterval(interval); window.location.href = '/'; return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [showOverlay]);

  // ── Player move ──────────────────────────────────────────────────────────
  const onMove = useCallback((from, to) => {
    const st = stateRef.current;
    if (st.phase !== 'play') return;
    const expected = puzzle.moves[st.ply];
    const promotion = expected.startsWith(from + to) ? expected[4] : 'q';
    const c = new Chess(st.fen);
    let mv;
    try { mv = c.move({ from, to, promotion }); } catch { return; }
    const uci = mv.from + mv.to + (mv.promotion ?? '');
    // Like Lichess, any move that mates is accepted even if it isn't the listed one.
    const mates = c.isCheckmate();
    if (uci === expected || mates) {
      play(soundForMove(mv));
      dispatch({ type: 'CORRECT', fen: c.fen(), lastMove: [mv.from, mv.to], solved: mates || st.ply + 1 >= total });
    } else {
      play(soundForMove(mv));
      setTimeout(() => play('wrong'), 120);
      dispatch({ type: 'WRONG', fen: c.fen(), lastMove: [mv.from, mv.to] });
    }
  }, [puzzle, total]);

  // Same tap sounds as the rest of the site's buttons (LinkButton uses index 3)
  const { playHover: _playHover, playClick: _playClick } = useButtonSounds();
  const playHover = () => _playHover(3);
  const playClickRef = useRef(() => _playClick(3));
  const playClick = playClickRef.current;

  const hint = useCallback(() => { unlockAudio(); playClickRef.current(); dispatch({ type: 'HINT' }); }, []);
  const restart = useCallback(() => { unlockAudio(); playClickRef.current(); dispatch({ type: 'RESTART', puzzle }); }, [puzzle]);

  // ── Keyboard ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const press = (ref, on) => ref.current?.classList[on ? 'add' : 'remove']('e4-db--pressed');
    const onKeyDown = (e) => {
      if (finished) { if (e.key === 'Enter') window.location.href = '/'; return; }
      if (e.key === 'h' || e.key === 'H') { press(btnHintRef, true); hint(); }
      if (e.key === 'r' || e.key === 'R') { press(btnRestartRef, true); restart(); }
    };
    const onKeyUp = (e) => {
      if (e.key === 'h' || e.key === 'H') press(btnHintRef, false);
      if (e.key === 'r' || e.key === 'R') press(btnRestartRef, false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [finished, hint, restart]);

  const hintSquares = s.hintOn && s.phase === 'play' ? [puzzle.moves[s.ply].slice(0, 2)] : [];

  const pad = (
    <div className="e4-dpad">
      <div className="e4-drow">
        <button ref={btnHintRef} className="e4-db e4-db-text" onMouseEnter={playHover} onClick={hint}>Hint</button>
      </div>
      <div className="e4-drow">
        <button ref={btnRestartRef} className="e4-db e4-db-text" onMouseEnter={playHover} onClick={restart}>Restart</button>
      </div>
    </div>
  );

  return (
    <PuzzleLayout
      variant="chess"
      description={
        <p className="e4-desc">
          This URL doesn't exist. Solve the puzzle to find your way home. <strong className="e4c-task">{taskLine(puzzle, playerColor)}</strong>
        </p>
      }
      action={onSwitchGame && !finished && (
        <button
          type="button"
          className="e4c-switch"
          onMouseEnter={playHover}
          onClick={() => { playClick(); onSwitchGame(); }}
        >
          Don't play chess? Roll a block instead
          <img src="/arrow.svg" alt="" width="14" height="13" />
        </button>
      )}
      metrics={[{ label: 'MOVES', value: s.moves }, { label: 'MISTAKES', value: s.mistakes }]}
      controls={['Drag or click to move', 'H — Hint', 'R — Restart']}
      pad={pad}
      boardRef={boardRef}
    >
      {size > 0 && (
        <ChessBoard
          fen={s.fen}
          orientation={playerColor}
          lastMove={s.lastMove}
          movable={s.phase === 'play'}
          onMove={onMove}
          hint={hintSquares}
          mark={s.mark}
          size={size}
        />
      )}
      {showOverlay && s.phase === 'won' && (
        <PuzzleOverlay
          title={winMessage(s.mistakes, s.hints)}
          stats={<>{s.moves} {s.moves === 1 ? 'move' : 'moves'} · {s.mistakes} {s.mistakes === 1 ? 'mistake' : 'mistakes'} · rated {puzzle.rating}</>}
          countdown={countdown}
        />
      )}
      {showOverlay && s.phase === 'gameover' && (
        <PuzzleOverlay
          title="Absolute chaos, so I'll let you pass."
          stats={<>{s.mistakes} mistakes · solution shown</>}
          countdown={countdown}
        />
      )}
    </PuzzleLayout>
  );
}
