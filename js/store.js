// Keeps the state in localStorage on this device. Where storage is blocked, the app runs from memory and says so.
import { importJson } from './model.js';
import { checkMoves } from './moves.js';
import { seedState } from './seed.js';

const KEY = 'bal.state';
const MOVES = 'bal.moves'; // apart, because they can be many and change seldom

export function openStore(now = () => new Date().toISOString()) {
  let savedMoves = null;
  const store = { state: null, saved: true, movesLost: false, notice: '', save, reload };

  function read() {
    try { return localStorage.getItem(KEY); } catch { store.saved = false; return null; }
  }
  function parse(text) {
    let moves = [];
    try { moves = checkMoves(JSON.parse(localStorage.getItem(MOVES) ?? '[]')); } catch { store.movesLost = true; } // the database still has them
    const state = importJson(JSON.stringify({ ...JSON.parse(text), moves }));
    savedMoves = state.moves;
    return state;
  }
  function save() {
    const { moves, ...rest } = store.state;
    try {
      if (moves !== savedMoves) { localStorage.setItem(MOVES, JSON.stringify(moves)); savedMoves = moves; }
      localStorage.setItem(KEY, JSON.stringify(rest));
      store.saved = true;
    } catch { store.saved = false; }
    return store.saved;
  }
  function reload() {
    const text = read();
    if (text) store.state = parse(text);
  }

  const text = read();
  if (text) {
    try {
      store.state = parse(text);
      return store;
    } catch {
      // Never overwrite data that can't be read: put it aside first.
      try { localStorage.setItem(`${KEY}.unreadable.${Date.now()}`, text); } catch { /* storage full: seed stays in memory */ store.state = seedState(now()); store.saved = false; return store; }
      store.notice = 'Your saved data couldn’t be read. A copy is kept on this device and Bal has started again.';
    }
  }
  store.state = seedState(now());
  save();
  return store;
}
