// The app's data and every change to it. Pure: no storage, no page.
import { checkMoves } from './moves.js';

export const SCHEMA = 1;
export const TILES = ['figure', 'lock', 'coin', 'sprout', 'house', 'island', 'steps', 'moon'];

export const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export function emptyState() {
  return {
    schema: SCHEMA,
    accounts: [],
    changes: [],
    moves: [],
    goals: [],
    settings: { hideAmounts: false, initials: '' },
  };
}

export const findAccount = (state, id) => state.accounts.find((a) => a.id === id);
export const visibleAccounts = (state) => state.accounts.filter((a) => !a.hidden);

export function addAccount(state, { id = newId(), name, available, balance, currency = 'NZD', tile = TILES[0], sourceId = null }, at) {
  const account = { id, sourceId, name, available, balance, currency, tile, hidden: false, updatedAt: at };
  state.accounts.push(account);
  state.changes.push({ id: newId(), accountId: id, at, available, balance });
  return account;
}

// Records a change only when an amount really differs. Returns whether it did.
export function setAmounts(state, id, { available, balance }, at) {
  const account = findAccount(state, id);
  if (account.available === available && account.balance === balance) return false;
  Object.assign(account, { available, balance, updatedAt: at });
  state.changes.push({ id: newId(), accountId: id, at, available, balance });
  return true;
}

export function removeAccount(state, id) {
  const { sourceId } = findAccount(state, id);
  state.accounts = state.accounts.filter((a) => a.id !== id);
  if (sourceId) state.moves = state.moves.filter((m) => m.account !== sourceId);
  state.changes = state.changes.filter((c) => c.accountId !== id);
  for (const goal of state.goals) if (goal.accountId === id) goal.accountId = null;
}

// Moves past hidden neighbours, so one tap is always one visible place.
export function moveAccount(state, id, step) {
  const visible = visibleAccounts(state);
  const other = visible[visible.findIndex((a) => a.id === id) + step];
  if (!other) return false;
  const from = state.accounts.findIndex((a) => a.id === id);
  const [account] = state.accounts.splice(from, 1);
  const to = state.accounts.indexOf(other);
  state.accounts.splice(step > 0 ? to + 1 : to, 0, account);
  return true;
}

// Hidden accounts don't count. Only one currency can be added up; `left` counts the others.
export function totals(state) {
  const accounts = visibleAccounts(state);
  const currency = accounts.some((a) => a.currency === 'NZD') ? 'NZD' : accounts[0]?.currency ?? 'NZD';
  const counted = accounts.filter((a) => a.currency === currency);
  return {
    currency,
    available: counted.reduce((sum, a) => sum + a.available, 0),
    balance: counted.reduce((sum, a) => sum + a.balance, 0),
    left: accounts.length - counted.length,
    updatedAt: accounts.reduce((last, a) => (a.updatedAt > last ? a.updatedAt : last), ''),
  };
}

// Another link may mean another database: its accounts are then found again by id or name.
export function unlinkAccounts(state) {
  state.moves = [];
  for (const account of state.accounts) { account.sourceId = null; delete account.remoteHidden; }
}

// Takes in snapshots from the database, oldest first. Taking in the same ones again changes nothing. An account is known
// by sourceId; the first time, one from an import (same id) or entered by hand (same name) is linked, so its history goes on.
// Name and amounts follow the database; picture, order and goals stay the phone's own.
export function applySnapshots(state, snapshots, now) {
  const amounts = (x) => `${x.available}/${x.balance}`;
  const newest = (id, until) => state.changes.reduce((best, c) =>
    (c.accountId === id && (!until || c.at <= until) && (!best || c.at >= best.at) ? c : best), null);
  const record = (account, at) => state.changes.push({ id: newId(), accountId: account.id, at, available: account.available, balance: account.balance });
  const before = new Map(state.accounts.map((a) => [a.id, amounts(a)]));
  const touched = new Set();
  for (const { accounts } of snapshots) {
    for (const item of accounts) {
      const name = item.name.toLowerCase();
      let account = state.accounts.find((a) => a.sourceId === item.id)
        ?? state.accounts.find((a) => !a.sourceId && a.id === item.id)
        ?? state.accounts.find((a) => !a.sourceId && a.currency === item.currency && a.name.trim().toLowerCase() === name);
      const isNew = !account;
      if (isNew) account = addAccount(state, { ...item, sourceId: item.id }, item.updatedAt);
      // Hiding on the phone stays as it is until the database itself changes its mind.
      if (account.remoteHidden !== item.hidden) {
        if (account.remoteHidden !== undefined || item.hidden) account.hidden = item.hidden;
        account.remoteHidden = item.hidden;
      }
      Object.assign(account, { sourceId: item.id, name: item.name, available: item.available, balance: item.balance, currency: item.currency, updatedAt: item.updatedAt });
      const last = newest(account.id, item.updatedAt);
      if (!isNew && (!last || amounts(last) !== amounts(item))) record(account, item.updatedAt);
      touched.add(account);
    }
  }
  // An amount entered by hand after the database's latest one is overruled now, not in the past.
  for (const account of touched) if (amounts(newest(account.id)) !== amounts(account)) record(account, now);
  return [...touched].filter((a) => before.get(a.id) !== amounts(a)).length;
}

// Takes in movements from the database. Returns how many were new.
export function applyMoves(state, moves) {
  const known = new Set(state.moves.map((m) => m.id));
  const fresh = moves.filter((m) => !known.has(m.id) && known.add(m.id));
  if (fresh.length) state.moves = [...state.moves, ...fresh];
  return fresh.length;
}

export function goalProgress(state, goal, now = new Date()) {
  const account = findAccount(state, goal.accountId);
  if (!account) return null;
  const left = Math.max(0, goal.target - account.balance);
  const [y, m, d] = goal.date.split('-').map(Number);
  // Calendar days through UTC, so daylight saving can't shift the count.
  const days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  // A goal from before these were kept: from the first amount that is known here.
  const first = state.changes.reduce((best, c) => (c.accountId === account.id && (!best || c.at < best.at) ? c : best), null);
  const since = goal.since ? Date.parse(goal.since) : Date.parse((first?.at ?? now.toISOString()).slice(0, 10));
  const gone = Math.max(0, Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - since) / 864e5));
  return {
    account, left, days, gone,
    start: goal.start ?? first?.balance ?? 0,
    elapsed: days <= 0 ? 100 : Math.floor((gone / (gone + days)) * 100),
    percent: Math.max(0, Math.min(100, Math.floor((account.balance / goal.target) * 100))),
    perWeek: left && days > 0 ? Math.ceil(left / Math.max(1, days / 7)) : null,
  };
}

// "less than 1 week", "3 weeks", "5 months", "2 years"
export function span(days) {
  const say = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (days < 7) return 'less than 1 week';
  if (days < 61) return say(Math.floor(days / 7), 'week');
  if (days < 730) return say(Math.floor(days * 12 / 365), 'month');
  return say(Math.floor(days / 365), 'year');
}

export const exportJson = (state) => JSON.stringify({ app: 'bal', ...state }, null, 2);

// Checks a file or stored text completely before any of it is used. Throws a sentence for the user.
export function importJson(text) {
  const bad = (what) => { throw new Error(`This file can't be used: ${what}.`); };
  let raw;
  try { raw = JSON.parse(text); } catch { bad('it is not JSON'); }
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.accounts) || !Array.isArray(raw.changes)) bad('it is not a Bal export');
  if (raw.schema !== SCHEMA) bad(raw.schema > SCHEMA ? 'it comes from a newer version of Bal' : 'its version is unknown');

  const str = (v, what) => (typeof v === 'string' && v && v.length <= 200 ? v : bad(`${what} is missing or wrong`));
  const cents = (v, what) => (Number.isSafeInteger(v) ? v : bad(`${what} is not in whole cents`));
  const time = (v, what) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : bad(`${what} has no valid date`));

  const state = emptyState();
  state.accounts = raw.accounts.map((a) => ({
    id: str(a?.id, 'an account id'),
    sourceId: a.sourceId == null ? null : str(a.sourceId, 'an account id'),
    name: str(a.name, 'an account name'),
    available: cents(a.available, 'an amount'),
    balance: cents(a.balance, 'an amount'),
    currency: /^[A-Z]{3}$/.test(a.currency) ? a.currency : bad('a currency is wrong'),
    tile: TILES.includes(a.tile) ? a.tile : TILES[0],
    hidden: a.hidden === true,
    updatedAt: time(a.updatedAt, 'an account'),
    ...(typeof a.remoteHidden === 'boolean' && { remoteHidden: a.remoteHidden }),
  }));
  const ids = new Set(state.accounts.map((a) => a.id));
  if (ids.size !== state.accounts.length) bad('an account is in it twice');
  state.changes = raw.changes.map((c) => ({
    id: str(c?.id, 'a change id'),
    accountId: ids.has(c.accountId) ? c.accountId : bad('a change belongs to no account'),
    at: time(c.at, 'a change'),
    available: cents(c.available, 'an amount'),
    balance: cents(c.balance, 'an amount'),
  }));
  try { state.moves = checkMoves(raw.moves ?? []); } catch { bad('a movement in it is wrong'); }
  state.goals = (Array.isArray(raw.goals) ? raw.goals : []).map((g) => ({
    id: str(g?.id, 'a goal id'),
    name: str(g.name, 'a goal name'),
    accountId: ids.has(g.accountId) ? g.accountId : null,
    target: cents(g.target, 'a target') > 0 ? g.target : bad('a target is not above zero'),
    date: /^\d{4}-\d{2}-\d{2}$/.test(g.date) && !Number.isNaN(Date.parse(g.date)) ? g.date : bad('a goal has no valid date'),
    ...(Number.isSafeInteger(g.start) && { start: g.start }),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(g.since) && !Number.isNaN(Date.parse(g.since)) && { since: g.since }),
  }));
  const s = raw.settings ?? {};
  state.settings.hideAmounts = s.hideAmounts === true;
  if (typeof s.initials === 'string') state.settings.initials = s.initials.slice(0, 3);
  return state;
}
