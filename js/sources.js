// Where amounts come from once the app has its private link: sealed snapshots from the database, opened here.
// A snapshot is { accounts: [{ id, name, available, balance, currency, tile, hidden, updatedAt, details? }], icon?, launch?, initials?, cards?, about?, payees?, moves? }, amounts in whole
// cents. moves counts the rows of each book with movements (js/moves.js), which are rows of their own in the same table. icon is there only when it changed (and once in a while again): a data: address, or null for none; launch is the mark in the launch picture, the same way.
import { DATABASE } from './config.js';
import { TILES, checkCards, checkDetails, checkAbout, checkPayees } from './model.js';
import { isIcon, isMark } from './icon.js';
import { checkMoves } from './moves.js';

// "…/#k=<43 characters>", or only the key.
export function secretFrom(text) {
  const s = String(text).trim();
  return /#(?:.*&)?k=([A-Za-z0-9_-]{43})(?:&|$)/.exec(s)?.[1] ?? /^(?:k=)?([A-Za-z0-9_-]{43})$/.exec(s)?.[1] ?? null;
}

export class Offline extends Error {}

async function fetchRows(vault, after, fetcher) {
  let response;
  try {
    response = await fetcher(DATABASE.url, {
      method: 'POST',
      headers: { apikey: DATABASE.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: vault.token, p_after: after }),
      cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(20000),
    });
  } catch { throw new Offline('No connection.'); }
  if (response.status === 401 || response.status === 403) throw new Error('Your private link isn’t accepted. You need a new one.');
  if (!response.ok) throw new Error(`Your database answered with error ${response.status}.`);
  let body;
  try { body = await response.json(); } catch { throw new Error('Your database’s answer can’t be read.'); }
  if (!Number.isSafeInteger(body?.last) || !Array.isArray(body.snapshots)) throw new Error('Your database’s answer can’t be read.');
  if (body.last < after) throw new Error('Your database has older amounts than this app. Nothing was changed.');
  const rows = [];
  let previous = after;
  for (const { n, ct } of body.snapshots) {
    if (!Number.isSafeInteger(n) || n <= previous || n > body.last) throw new Error('Your database’s answer can’t be read.');
    previous = n;
    try { rows.push({ n, value: await vault.open(n, ct) }); } catch { throw new Error('These amounts can’t be opened with your key. Nothing was changed.'); }
  }
  if (previous !== body.last) throw new Error('Your database’s answer isn’t complete. Nothing was changed.');
  return { last: body.last, rows };
}

// Everything newer than row `after`: { last, snapshots: [{ n, accounts, icon?, moves? }] }. Throws a sentence for the user, and
// then nothing of the answer is used.
export async function fetchSnapshots(vault, after, fetcher = (...args) => fetch(...args)) {
  const { last, rows } = await fetchRows(vault, after, fetcher);
  return { last, snapshots: rows.map(({ n, value }) => ({ n, ...checkSnapshot(value) })) };
}

// The movements beyond those taken: { taken, moves }. counts is how many rows each book has, from the newest snapshot; a
// book is never longer than one answer of the database, so a new phone can fetch them all too.
export async function fetchMoves(vault, counts, taken, fetcher = (...args) => fetch(...args)) {
  const books = await Promise.all(counts.map(async (count, i) => {
    const after = taken[i] ?? 0;
    if (after >= count) return { last: after, rows: [] };
    return fetchRows(await vault.book(`moves/${i + 1}`), after, fetcher);
  }));
  if (books.some((b, i) => b.last < counts[i])) throw new Error('Your database’s answer isn’t complete. Nothing was changed.');
  return { taken: books.map((b) => b.last), moves: checkMoves(books.flatMap((b) => b.rows.flatMap((r) => r.value.moves))) };
}

export const isInitials = (text) => typeof text === 'string' && /^\p{L}{1,3}$/u.test(text);

export function checkSnapshot(value) {
  const out = { accounts: checkAccounts(value) };
  if (value.icon !== undefined) {
    if (value.icon !== null && !isIcon(value.icon)) throw new Error('The icon is wrong.');
    out.icon = value.icon;
  }
  if (value.launch !== undefined) {
    if (value.launch !== null && !isMark(value.launch)) throw new Error('The launch picture is wrong.');
    out.launch = value.launch;
  }
  if (value.initials !== undefined) {
    if (value.initials !== null && !isInitials(value.initials)) throw new Error('The initials are wrong.');
    out.initials = value.initials;
  }
  if (value.cards !== undefined) out.cards = checkCards(value.cards);
  if (value.about !== undefined) out.about = checkAbout(value.about);
  if (value.payees !== undefined) out.payees = checkPayees(value.payees);
  if (value.moves !== undefined) {
    if (!Array.isArray(value.moves) || !value.moves.every((n) => Number.isSafeInteger(n) && n > 0)) throw new Error('The count of movements is wrong.');
    out.moves = value.moves;
  }
  return out;
}

export function checkAccounts(value) {
  const wrong = (what) => { throw new Error(`The amounts are wrong: ${what}.`); };
  if (!Array.isArray(value?.accounts)) wrong('no list of accounts');
  const seen = new Set();
  return value.accounts.map((a) => {
    if (typeof a?.id !== 'string' || !a.id || a.id.length > 200 || seen.has(a.id)) wrong('an id is missing or double');
    seen.add(a.id);
    if (typeof a.name !== 'string' || !a.name.trim() || a.name.length > 40) wrong('a name is missing or too long');
    if (!Number.isSafeInteger(a.available) || !Number.isSafeInteger(a.balance)) wrong('amounts must be whole cents');
    if (!/^[A-Z]{3}$/.test(a.currency)) wrong('a currency is missing');
    if (typeof a.updatedAt !== 'string' || Number.isNaN(Date.parse(a.updatedAt))) wrong('a time is missing');
    return {
      id: a.id, name: a.name.trim(), available: a.available, balance: a.balance, currency: a.currency,
      tile: TILES.includes(a.tile) ? a.tile : TILES[0], hidden: a.hidden === true, updatedAt: new Date(a.updatedAt).toISOString(),
      ...(a.details !== undefined && { details: checkDetails(a.details) }),
    };
  });
}
