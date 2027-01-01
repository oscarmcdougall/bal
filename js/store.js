// Keeps the state in localStorage on this device. Where storage is blocked, the app runs from memory and says so.
import { importJson, exportJson } from './model.js';
import { seedState } from './seed.js';

const KEY = 'bal.state';

export function openStore(now = () => new Date().toISOString()) {
  const store = { state: null, saved: true, notice: '', save, reload };

  function read() {
    try { return localStorage.getItem(KEY); } catch { store.saved = false; return null; }
  }
  function save() {
    try { localStorage.setItem(KEY, exportJson(store.state)); store.saved = true; } catch { store.saved = false; }
    return store.saved;
  }
  function reload() {
    const text = read();
    if (text) store.state = importJson(text);
  }

  const text = read();
  if (text) {
    try {
      store.state = importJson(text);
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
