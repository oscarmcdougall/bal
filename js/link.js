// The private link: its secret is the part after "#", which browsers never send to a server.
// Kept apart from the balances, so an export never contains it. n: the newest database row this app has taken in,
// moves: how many rows of each book with movements.
import { secretFrom } from './sources.js';

const KEY = 'bal.link';
const FORMAT = 5; // of what is taken from a row; after a change every row is read again, which changes nothing that is known

export function openLink(location, standalone = false) {
  const link = { secret: null, n: 0, moves: [], checkedAt: null, changed: false, save, connect, disconnect };
  let taken = null; // the key that this app last took from its address
  try {
    const kept = JSON.parse(localStorage.getItem(KEY));
    taken = kept?.taken ?? null;
    if (secretFrom(kept?.secret ?? '') && Number.isSafeInteger(kept.n)) Object.assign(link, { secret: kept.secret, ...(kept.format === FORMAT && Array.isArray(kept.moves) ? { n: kept.n, moves: kept.moves } : { n: 0, moves: [] }), checkedAt: kept.checkedAt ?? null, changed: kept.changed === true });
  } catch { /* storage blocked or unreadable: the address can still bring the link */ }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ secret: link.secret, n: link.n, moves: link.moves, checkedAt: link.checkedAt, changed: link.changed, taken, format: FORMAT })); } catch { /* works until the app closes */ }
  }
  // Returns whether this is another link than before.
  function connect(secret) {
    if (!secret || secret === link.secret) return false;
    Object.assign(link, { secret, n: 0, moves: [], checkedAt: null, changed: true });
    save();
    return true;
  }
  function disconnect() {
    Object.assign(link, { secret: null, n: 0, moves: [], checkedAt: null });
    save();
  }

  // A Home Screen icon starts at the same address for ever. Its key counts once, or it would undo a newer link that was
  // pasted in the app, or a disconnect.
  const given = secretFrom(location.hash);
  if (given && !(standalone && given === taken)) {
    taken = given;
    if (!connect(given)) save();
  }
  return link;
}

// An icon on the iPhone's Home Screen has its own storage, so it must bring the key along. Without a manifest, iOS keeps
// the address the page was added from, with the part after "#"; with one, it would start at the manifest's start_url and
// lose the key. So: key in the address and no manifest when there is a link, a manifest when there isn't.
export function prepareIcon(link, standalone) {
  if (link.secret && !standalone && secretFrom(location.hash) !== link.secret) history.replaceState(null, '', `#k=${link.secret}`);
  const manifest = document.querySelector('link[rel=manifest]');
  if (link.secret) manifest?.remove();
  else if (!manifest) document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'manifest.webmanifest' }));
}
