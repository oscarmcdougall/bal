// Where amounts come from once the app has its private link: sealed snapshots from the database, opened here.
// A snapshot is { accounts: [{ id, name, available, balance, currency, tile, hidden, updatedAt }], icon? }, amounts in whole
// cents. icon is there only when it changed (and once in a while again): a data: address, or null for none.
import { DATABASE } from './config.js';
import { TILES } from './model.js';
import { isIcon } from './icon.js';

// "…/#k=<43 characters>", or only the key.
export function secretFrom(text) {
  const s = String(text).trim();
  return /#(?:.*&)?k=([A-Za-z0-9_-]{43})(?:&|$)/.exec(s)?.[1] ?? /^(?:k=)?([A-Za-z0-9_-]{43})$/.exec(s)?.[1] ?? null;
}

export class Offline extends Error {}

// Everything newer than row `after`: { last, snapshots: [{ n, accounts, icon? }] }. Throws a sentence for the user, and then
// nothing of the answer is used.
export async function fetchSnapshots(vault, after, fetcher = (...args) => fetch(...args)) {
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
  const snapshots = [];
  let previous = after;
  for (const { n, ct } of body.snapshots) {
    if (!Number.isSafeInteger(n) || n <= previous || n > body.last) throw new Error('Your database’s answer can’t be read.');
    previous = n;
    let value;
    try { value = await vault.open(n, ct); } catch { throw new Error('These amounts can’t be opened with your key. Nothing was changed.'); }
    snapshots.push({ n, ...checkSnapshot(value) });
  }
  if (previous !== body.last) throw new Error('Your database’s answer isn’t complete. Nothing was changed.');
  return { last: body.last, snapshots };
}

export function checkSnapshot(value) {
  const accounts = checkAccounts(value);
  if (value.icon === undefined) return { accounts };
  if (value.icon !== null && !isIcon(value.icon)) throw new Error('The icon is wrong.');
  return { accounts, icon: value.icon };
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
    };
  });
}
