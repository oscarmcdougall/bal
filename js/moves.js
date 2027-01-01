// Movements: what came in and went out of an account. Pure: no storage, no page.
// A movement is { id, account, date: 'YYYY-MM-DD', at, amount, text, kind?, note?, category?, pair?, undoes? }. account is the
// database's id of the account, date the day it counts for, at the moment it was entered, amount whole cents with sign.
// kind 'start' is an account's first balance and 'set' a balance that was set by hand, as the difference. So the amounts
// of an account always add up to its balance. Movements are only added; a correction is one more, with undoes.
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

// Everything of one account, oldest first, each with `time` (for the chart) and `after`, the balance after it. Amounts that
// were entered on this phone, or came before the database knew movements, follow from the kept balances.
export function accountEntries(state, account) {
  const own = state.moves.filter((m) => m.account === account.sourceId);
  const entries = own.map((m) => ({ ...m, accountId: account.id }));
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
  const order = new Map(entries.map((e, i) => [e, i]));
  entries.sort((a, b) => a.time - b.time || order.get(a) - order.get(b));
  let after = 0;
  for (const e of entries) { after += e.amount; e.after = after; }
  return entries;
}

// The entries of several accounts as one list, oldest first, each account's own order kept.
export const merge = (lists) => lists.flat().map((e, i) => [e, i]).sort(([a, i], [b, j]) => a.time - b.time || i - j).map(([e]) => e);

// Money that really moved: not a balance set by hand, and neither a mistake nor its correction.
export const isMovement = (e) => !e.kind && !e.corrected && !e.undoes;

// query: { text, way: 'all' | 'in' | 'out', from: 'YYYY-MM-DD' | '' }
export function filterEntries(entries, { text = '', way = 'all', from = '' }, nameOf = () => '') {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter((e) => {
    if (way === 'in' ? e.amount <= 0 : way === 'out' && e.amount >= 0) return false;
    if (from && e.date < from) return false;
    if (!words.length) return true;
    const cents = Math.abs(e.amount);
    const amount = `${Math.floor(cents / 100)}.${two(cents % 100)}`;
    const all = `${entryTitle(e)} ${e.note ?? ''} ${e.category ?? ''} ${nameOf(e)} ${amount}`.toLowerCase();
    return words.every((w) => all.includes(w.replace(/^[-+]?\$?(?=\d)/, '').replace(/,(?=\d{3})/g, '')));
  });
}

export const entryTitle = (e) => (e.kind === 'start' ? 'First balance' : e.kind === 'set' ? 'Balance updated' : e.undoes ? `Correction: ${e.text}` : e.text);

export function inAndOut(entries) {
  const sum = { in: 0, out: 0, count: 0 };
  for (const e of entries) {
    if (!isMovement(e)) continue;
    sum.count += 1;
    sum[e.amount > 0 ? 'in' : 'out'] += e.amount;
  }
  return sum;
}

// Newest month first: [{ month: 'YYYY-MM', in, out, count, set }], set being what was changed by hand.
export function monthTotals(entries) {
  const months = new Map();
  for (const e of entries) {
    const key = e.date.slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(e);
  }
  return [...months].sort(([a], [b]) => (a < b ? 1 : -1)).map(([month, list]) => ({ month, ...inAndOut(list), set: list.reduce((s, e) => s + (e.kind === 'set' ? e.amount : 0), 0) }));
}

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

export const RANGES = { week: 'Week', month: 'Month', quarter: '3 months', year: 'Year', all: 'All' };
export function rangeStart(range, now = new Date()) {
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const back = (months) => { const last = new Date(y, m - months + 1, 0).getDate(); return new Date(y, m - months, Math.min(d, last)); };
  return { week: () => new Date(y, m, d - 7), month: () => back(1), quarter: () => back(3), year: () => back(12), all: () => null }[range]();
}

// The line of a balance, or of several together, within a range: [{ time, value }]. It starts with the balance at the
// start of the range and ends now. One value a day is enough beyond a week.
export function balanceLine(entries, range, now = new Date()) {
  const start = rangeStart(range, now)?.getTime() ?? -Infinity;
  const points = [];
  let value = 0, known = false;
  for (const e of entries) {
    value += e.amount;
    if (e.time <= start) { known = true; continue; }
    if (known && !points.length) points.push({ time: start, value: value - e.amount });
    const last = points[points.length - 1];
    if (last && (last.time === e.time || (range !== 'week' && entries.length > 300 && localDay(new Date(last.time)) === localDay(new Date(e.time))))) Object.assign(last, { time: e.time, value });
    else points.push({ time: e.time, value });
  }
  if (!points.length && known) points.push({ time: start, value });
  if (points.length && points[points.length - 1].time < now.getTime()) points.push({ time: now.getTime(), value });
  return points;
}
