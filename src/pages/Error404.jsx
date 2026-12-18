import { useState } from 'react';
import './Error404.css';
import BlockPuzzle from './error404/BlockPuzzle';
import ChessPuzzle from './error404/ChessPuzzle';
import { pickPuzzle, switchToBlock } from './error404/pool';

// The 404 page is a toll gate: solve a random puzzle (block roll or ~1200-rated chess) to get home.
export default function Error404() {
  const [pick, setPick] = useState(pickPuzzle);
  return pick.kind === 'chess'
    ? <ChessPuzzle key={pick.puzzle.id} puzzle={pick.puzzle} onSwitchGame={() => setPick(switchToBlock())} />
    : <BlockPuzzle key={pick.level.id} level={pick.level} />;
}
