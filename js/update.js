// Brings a new version in by itself. The worker (sw.js) fetches it whole and takes over at once; this page then notices
// that its own version is no longer the worker's, and loads once more at a moment when it disturbs nobody.
import { VERSION } from './version.js';

const TRIED = 'bal.update-tried'; // what this session has reloaded for: twice per version at most, so never a loop
const PLACE = 'bal.place';

const askVersion = (worker) => new Promise((done) => {
  if (!worker) return done(null);
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = (event) => done(event.data);
  setTimeout(() => done(null), 2000); // the kind of worker from before this file doesn't answer
  return worker.postMessage('version', [port2]);
});

// iOS doesn't always send controllerchange, so the worker's own state is followed.
const settled = (worker) => new Promise((done) => {
  const look = () => { if (worker.state === 'activated' || worker.state === 'redundant') done(worker.state); };
  worker.addEventListener('statechange', look);
  setTimeout(() => done('slow'), 60000);
  look();
});

// The place to return to after the reload; gone after one use.
export function takePlace() {
  try {
    const place = JSON.parse(sessionStorage.getItem(PLACE));
    sessionStorage.removeItem(PLACE);
    return place && Date.now() - place.at < 30000 ? place : null;
  } catch { return null; }
}

// isBusy(): is somebody doing something. getPlace(): what to come back to. reload() is there for tests.
export function startUpdates({ container = navigator.serviceWorker, isBusy, getPlace, reload = () => location.reload() }) {
  let registration = null, checking = null, lastCheck = 0, waiting = null, gone = false, retry = null, retries = 0;

  function reloadFor(version) {
    let tried;
    try { tried = JSON.parse(sessionStorage.getItem(TRIED)) ?? []; } catch { tried = []; }
    if (waiting || tried.filter((v) => v === version).length >= 2) return;
    const go = () => {
      if (gone || isBusy()) return;
      gone = true;
      clearInterval(waiting); // and `waiting` stays set: one reload per page
      try {
        sessionStorage.setItem(TRIED, JSON.stringify([...tried, version]));
        sessionStorage.setItem(PLACE, JSON.stringify({ ...getPlace(), at: Date.now() }));
      } catch { return; } // can't remember having reloaded: then rather wait for the next start
      reload();
    };
    waiting = setInterval(go, 300);
    document.addEventListener('visibilitychange', () => { if (document.hidden) go(); }); // at once: iOS soon stops the clock
  }
  async function compare() {
    const version = await askVersion(registration.active);
    if (!version || version === VERSION) return false;
    reloadFor(version);
    return true;
  }
  async function look() {
    let state = null;
    if (await compare()) return 'new'; // also without a connection: this page may be older than what is already here
    try { await registration.update(); } catch { return 'unreachable'; }
    const worker = registration.installing ?? registration.waiting;
    if (worker) state = await settled(worker);
    if (await compare()) return 'new';
    if (!state || state === 'activated') return 'newest';
    // Half published, or the connection went away in between.
    if (retries++ < 15 && !retry) retry = setTimeout(() => { retry = null; check(); }, 60000);
    return 'incomplete';
  }
  // 'newest', 'new' (it opens by itself), 'incomplete', 'unreachable' or 'unsupported'
  function check() {
    if (!registration?.active) return Promise.resolve('unsupported');
    lastCheck = Date.now();
    checking ??= look().finally(() => { checking = null; });
    return checking;
  }

  const ready = (async () => {
    if (!container) return;
    try { registration = await container.register('sw.js', { updateViaCache: 'none' }); } catch (error) { console.warn('Offline use is not available:', error.message); return; }
    registration.addEventListener('updatefound', async () => {
      if (registration.installing && await settled(registration.installing) === 'activated') compare();
    });
    container.addEventListener('controllerchange', compare);
    if (registration.active) check();
  })();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastCheck > 5000) check(); });
  addEventListener('pageshow', (event) => { if (event.persisted && Date.now() - lastCheck > 5000) check(); });
  return { check: () => ready.then(check) };
}
