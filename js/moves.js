// Movements: what came in and went out of an account. Pure: no storage, no page.
// A movement is { id, account, date: 'YYYY-MM-DD', at, amount, text, kind?, note?, category?, pair?, undoes? }. account is the
// database's id of the account, date the day it counts for, at the moment it was entered, amount whole cents with sign.
// kind 'start' is an account's first balance and 'set' a balance that was set by hand, as the difference. So the amounts
// of an account always add up to its balance. Movements are only added; a correction is one more, with undoes.
// Movements from before an account's first balance come as a batch: they share a pair with a new 'start', which undoes the start
// before it and so takes its place. A second start with that pair takes the whole batch back.
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = ['start', 'set'];

const two = (n) => String(n).padStart(2, '0');
export const localDay = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export const isDay = (text) => DATE.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);
export const asDate = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };

export function checkMoves(list) {
  const wrong = (what) => { throw new Error(`The movements are wrong: ${what}.`); };
  if (!Array.isArray(list)) wrong('no list');
  const text = (v, max, what) => (typeof v === 'string' && v.length <= max ? v : wrong(`${what} is missing or too long`));
  return list.map((m) => {
    const out = { id: text(m?.id || null, 200, 'an id'), account: text(m.account || null, 200, 'an account'), date: m.date, at: m.at, amount: m.amount, text: text(m.text, 80, 'a description') };
    if (typeof m.date !== 'string' || !isDay(m.date)) wrong('a date is missing');
    if (typeof m.at !== 'string' || Number.isNaN(Date.parse(m.at))) wrong('a time is missing');
    if (!Number.isSafeInteger(m.amount)) wrong('amounts must be whole cents');
    if (m.kind !== undefined) out.kind = KINDS.includes(m.kind) ? m.kind : wrong('an unknown kind');
    for (const [key, max] of [['note', 200], ['category', 40], ['pair', 200], ['undoes', 200]]) if (m[key] !== undefined) out[key] = text(m[key], max, `a ${key}`);
    return out;
  });
}

// The movements that count: without starts that another took the place of, and without batches that were taken back.
export function inForce(moves) {
  const starts = moves.filter((m) => m.kind === 'start' && m.undoes);
  if (!starts.length) return moves;
  const replaced = new Set(starts.map((m) => m.undoes)), batches = new Set(), gone = new Set();
  for (const { pair } of starts) (batches.has(pair) ? gone : batches).add(pair);
  return moves.filter((m) => (m.kind === 'start' ? !replaced.has(m.id) : !gone.has(m.pair)));
}

// Everything of one account, oldest first, each with `time` and `after`, the balance after it, and `unseen` if no list shows it. Amounts that
// were entered on this phone, or came before the database knew movements, follow from the kept balances.
export function accountEntries(state, account) {
  const own = inForce(state.moves.filter((m) => m.account === account.sourceId));
  const entries = own.map((m) => ({ ...m, ...state.about[m.id], accountId: account.id }));
  let sum = own.reduce((total, m) => total + m.amount, 0);
  const until = own.reduce((last, m) => (m.at > last ? m.at : last), '');
  const changes = state.changes.filter((c) => c.accountId === account.id && c.at > until).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  for (const change of changes) {
    const first = !entries.length;
    if (!first && change.balance === sum) continue;
    entries.push({ id: change.id, accountId: account.id, date: localDay(new Date(change.at)), at: change.at, amount: change.balance - sum, text: '', kind: first ? 'start' : 'set' });
    sum = change.balance;
  }
  const byId = new Map(entries.map((e) => [e.id, e]));
  for (const e of entries) e.time = localDay(new Date(e.at)) === e.date ? Date.parse(e.at) : asDate(e.date).getTime();
  // A correction stands right after what it corrects.
  for (const e of entries) {
    const wrong = e.undoes && byId.get(e.undoes);
    if (wrong) { e.time = wrong.time; wrong.corrected = true; }
  }
  // Within a day as they were entered. But the start comes before everything, and of batches from before it the later one is older.
  const batches = state.moves.filter((m) => m.kind === 'start' && m.undoes).map((m) => m.pair);
  const batch = (e) => (e.pair ? batches.indexOf(e.pair) : -1);
  const start = entries.find((e) => e.kind === 'start');
  if (start) start.time = entries.reduce((first, e) => Math.min(first, e.time), start.time);
  // What only makes the sums right, no list shows: the first balance, a balance that was set, and a movement taken back with its correction.
  for (const e of entries) if (e.kind === 'start' || e.kind === 'set' || e.undoes || e.corrected) e.unseen = true;
  const order = new Map(entries.map((e, i) => [e, i]));
  entries.sort((a, b) => (b === start) - (a === start) || a.time - b.time || batch(b) - batch(a) || order.get(a) - order.get(b));
  let after = 0;
  for (const e of entries) { after += e.amount; e.after = after; }
  return entries;
}

// The entries of several accounts as one list, oldest first, each account's own order kept.
export const merge = (lists) => lists.flat().map((e, i) => [e, i]).sort(([a, i], [b, j]) => a.time - b.time || i - j).map(([e]) => e);

// The entries with all the words in them. An amount may be written with $ and commas.
export function filterEntries(entries, text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return entries;
  return entries.filter((e) => {
    const cents = Math.abs(e.amount);
    const amount = `${Math.floor(cents / 100)}.${two(cents % 100)}`;
    const all = `${entryTitle(e)} ${e.their ?? ''} ${e.note ?? ''} ${e.category ?? ''} ${amount}`.toLowerCase();
    return words.every((w) => all.includes(w.replace(/^[-+]?\$?(?=\d)/, '').replace(/,(?=\d{3})/g, '')));
  });
}

export const entryTitle = (e) => (e.kind === 'start' ? 'First balance' : e.kind === 'set' ? 'Balance updated' : e.undoes ? `Correction: ${e.text}` : e.text);

// Under which heading a day stands: 'today', 'yesterday' or its month, by the phone's own date.
export function sectionOf(day, now = new Date()) {
  const before = (n) => localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, 12));
  return day === before(0) ? 'today' : day === before(1) ? 'yesterday' : day.slice(0, 7);
}
export const sectionName = (section, now = new Date()) => ({ today: 'Today', yesterday: 'Yesterday' })[section] ?? monthName(section, now);

// "September"; with the year once the same month could be meant twice.
export function monthName(month, now = new Date()) {
  const [y, m] = month.split('-').map(Number);
  const far = (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m;
  return new Date(y, m - 1, 1).toLocaleDateString('en-NZ', { month: 'long', ...(far > 11 && { year: 'numeric' }) });
}
export function dayName(day, now = new Date()) {
  const date = asDate(day);
  const far = (now.getFullYear() - date.getFullYear()) * 12 + now.getMonth() - date.getMonth();
  return date.toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', ...(far > 11 && { year: 'numeric' }) });
}
