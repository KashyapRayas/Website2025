// Trimmed JSX port of the board from github.com/KashyapRayas/chess-openings (src/components/Board.tsx):
// drag + click-to-move, stable piece ids so moves animate, legal-move dots, last-move and check highlights.
// No arrows or promotion picker: the puzzle decides the promotion piece.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { unlockAudio } from './chessSound';

const THEME = { light: '#e4f4ef', dark: '#5eab94' }; // "mint" from chess-openings
const ANIM_MS = 170;
const FILES = 'abcdefgh';
const sqName = (f, r) => FILES[f] + (r + 1);
const sqFR = (s) => [FILES.indexOf(s[0]), Number(s[1]) - 1];
const pieceUrl = (color, type) => `/pieces/cburnett/${color}${type.toUpperCase()}.svg`;

let nextId = 1;

function parseFen(fen) {
  const m = new Map();
  fen.split(' ')[0].split('/').forEach((row, i) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else { m.set(sqName(f, 7 - i), (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase()); f++; }
    }
  });
  return m;
}

/** keep stable ids for pieces between positions so moves can animate */
function assignIds(prev, fen) {
  const next = parseFen(fen);
  const out = [], used = new Set(), pending = [];
  for (const [sq, p] of next) {
    const same = prev.find((x) => x.sq === sq && x.p === p);
    if (same) { out.push({ ...same }); used.add(same.id); } else pending.push([sq, p]);
  }
  for (const [sq, p] of pending) {
    const [f, r] = sqFR(sq);
    let best = null, bd = 1e9;
    for (const x of prev) {
      if (used.has(x.id) || x.p !== p || next.get(x.sq) === p) continue;
      const [f2, r2] = sqFR(x.sq);
      const d = Math.hypot(f - f2, r - r2);
      if (d < bd) { bd = d; best = x; }
    }
    if (best && bd < 8) { used.add(best.id); out.push({ id: best.id, sq, p }); }
    else out.push({ id: nextId++, sq, p });
  }
  return out;
}

function ChessBoardImpl({ fen, orientation, lastMove, movable, onMove, hint = [], mark = null, size }) {
  const ref = useRef(null);
  const ghostRef = useRef(null);
  const [selected, setSelectedState] = useState(null);
  const [drag, setDragState] = useState(null);
  const selRef = useRef(null);
  const dragRef = useRef(null);
  const setSelected = useCallback((v) => { selRef.current = v; setSelectedState(v); }, []);
  const setDrag = useCallback((v) => { dragRef.current = v; setDragState(v); }, []);
  const [hover, setHover] = useState(null);
  const dropTo = useRef(null);
  const lastPos = useRef([0, 0]);
  const placedRef = useRef([]);
  const flip = orientation === 'b';

  const { pieces, noAnim } = useMemo(() => {
    const placed = assignIds(placedRef.current, fen);
    placedRef.current = placed;
    let noAnim = -1;
    if (dropTo.current) {
      const hit = placed.find((p) => p.sq === dropTo.current);
      if (hit) noAnim = hit.id;
      dropTo.current = null;
    }
    return { pieces: placed, noAnim };
  }, [fen]);

  const chess = useMemo(() => { try { return new Chess(fen); } catch { return new Chess(); } }, [fen]);
  const turn = chess.turn();
  const legal = useMemo(() => {
    const m = new Map();
    for (const mv of chess.moves({ verbose: true })) {
      const a = m.get(mv.from);
      if (a) a.push(mv); else m.set(mv.from, [mv]);
    }
    return m;
  }, [chess]);
  const canMove = (sq) => {
    if (!movable) return false;
    const p = chess.get(sq);
    return !!p && p.color === turn && p.color === orientation;
  };

  useEffect(() => { setSelected(null); }, [fen, setSelected]);
  useEffect(() => { if (!movable) { setSelected(null); setDrag(null); } }, [movable, setSelected, setDrag]);

  const checkSq = useMemo(() => {
    if (!chess.inCheck()) return null;
    for (const [sq, p] of parseFen(fen)) if (p === turn + 'K') return sq;
    return null;
  }, [chess, fen, turn]);

  const toXY = (sq) => { const [f, r] = sqFR(sq); return flip ? [7 - f, r] : [f, 7 - r]; };
  const squareAt = useCallback((clientX, clientY) => {
    const rect = ref.current.getBoundingClientRect();
    const x = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const y = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    return flip ? sqName(7 - x, y) : sqName(x, 7 - y);
  }, [flip]);

  const targets = useMemo(() => {
    const from = drag?.from ?? selected;
    if (!from) return new Map();
    return new Map((legal.get(from) ?? []).map((m) => [m.to, m]));
  }, [drag, selected, legal]);

  const attempt = (from, to, viaDrag) => {
    if (!(legal.get(from) ?? []).some((m) => m.to === to)) return false;
    if (viaDrag) dropTo.current = to;
    onMove?.(from, to);
    setSelected(null);
    return true;
  };

  const moveGhost = (clientX, clientY) => {
    const g = ghostRef.current;
    if (!g || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const s = rect.width / 8;
    g.style.transform = `translate3d(${clientX - rect.left - s / 2}px, ${clientY - rect.top - s / 2}px, 0)`;
  };

  const onPointerDown = (e) => {
    unlockAudio();
    if (e.button !== 0) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    const sel = selRef.current;
    if (sel && sel !== sq && (legal.get(sel) ?? []).some((m) => m.to === sq)) { attempt(sel, sq, false); return; }
    if (canMove(sq)) {
      lastPos.current = [e.clientX, e.clientY];
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      setDrag({ from: sq, pointerId: e.pointerId, wasSelected: sel === sq, x: e.clientX, y: e.clientY, moved: false, mouse: e.pointerType === 'mouse' });
      setSelected(sq);
      setHover(sq);
    } else {
      setSelected(null);
    }
  };

  const lifted = !!drag && (drag.mouse || drag.moved);
  useLayoutEffect(() => {
    if (drag) moveGhost(lastPos.current[0], lastPos.current[1]);
  }, [drag?.pointerId, drag?.from, lifted]); // eslint-disable-line react-hooks/exhaustive-deps

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    lastPos.current = [e.clientX, e.clientY];
    moveGhost(e.clientX, e.clientY);
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) setDrag({ ...d, moved: true });
    const sq = squareAt(e.clientX, e.clientY);
    if (sq !== hover) setHover(sq);
  };

  const onPointerUp = (e) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pointerId) return;
    setDrag(null);
    setHover(null);
    const sq = squareAt(e.clientX, e.clientY);
    if (sq && sq !== d.from) { if (!attempt(d.from, sq, true)) setSelected(null); }
    else if (sq === d.from && d.wasSelected && !d.moved) setSelected(null);
  };

  const onPointerCancel = () => { setDrag(null); setHover(null); };

  const hl = new Set();
  if (lastMove) { hl.add(lastMove[0]); hl.add(lastMove[1]); }
  if (selected) hl.add(selected);

  const squares = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const f = flip ? 7 - x : x;
      const r = flip ? y : 7 - y;
      const name = sqName(f, r);
      const light = (f + r) % 2 === 1;
      const target = targets.get(name);
      const occupied = !!chess.get(name);
      const cls = ['cb-sq'];
      if (hl.has(name)) cls.push('cb-hl');
      if (hint.includes(name)) cls.push('cb-hint');
      if (drag && hover === name && lifted) cls.push('cb-hover');
      squares.push(
        <div key={name} className={cls.join(' ')} style={{ background: light ? THEME.light : THEME.dark }}>
          {checkSq === name && <div className="cb-check" />}
          {target && <div className={occupied || target.flags.includes('e') ? 'cb-cap' : 'cb-dot'} />}
          {x === 0 && <span className="cb-coord cb-rank" style={{ color: light ? THEME.dark : THEME.light }}>{r + 1}</span>}
          {y === 7 && <span className="cb-coord cb-file" style={{ color: light ? THEME.dark : THEME.light }}>{FILES[f]}</span>}
        </div>,
      );
    }
  }

  const dragPiece = drag && lifted ? chess.get(drag.from) : null;
  const markXY = mark ? toXY(mark.square) : null;

  return (
    <div
      ref={ref}
      className={'cb-board' + (drag ? ' cb-dragging' : '') + (movable ? '' : ' cb-locked')}
      style={{ width: size, height: size, '--sq': `${size / 8}px`, '--anim': `${ANIM_MS}ms` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={(e) => e.preventDefault()}
      role="application"
      aria-label="Chess puzzle board"
    >
      <div className="cb-squares">{squares}</div>
      <div className="cb-pieces">
        {pieces.map((p) => {
          const [x, y] = toXY(p.sq);
          const isDragged = lifted && drag?.from === p.sq;
          return (
            <div
              key={p.id}
              className={'cb-piece' + (isDragged ? ' cb-lifted' : '')}
              style={{
                transform: `translate(${x * 100}%, ${y * 100}%)`,
                backgroundImage: `url(${pieceUrl(p.p[0], p.p[1])})`,
                transition: p.id === noAnim ? 'none' : undefined,
              }}
            />
          );
        })}
      </div>
      {mark && (
        <div
          key={mark.square + mark.kind + mark.n}
          className={'cb-mark cb-mark-' + mark.kind}
          style={{ left: `${(markXY[0] + 1) * 12.5}%`, top: `${markXY[1] * 12.5}%` }}
        >
          {mark.kind === 'correct'
            ? <svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            : <svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" /></svg>}
        </div>
      )}
      {dragPiece && <div ref={ghostRef} className="cb-ghost" style={{ backgroundImage: `url(${pieceUrl(dragPiece.color, dragPiece.type)})` }} />}
    </div>
  );
}

export default memo(ChessBoardImpl);
