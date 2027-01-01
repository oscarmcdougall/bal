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
    cards: [],
    about: {},
    payees: [],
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

// Another link may mean another database: its accounts are then found again by id or name.
export function unlinkAccounts(state) {
  state.moves = [];
  state.cards = [];
  state.about = {};
  state.payees = [];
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
      if (item.details) account.details = item.details; else delete account.details;
      const last = newest(account.id, item.updatedAt);
      if (!isNew && (!last || amounts(last) !== amounts(item))) record(account, item.updatedAt);
      touched.add(account);
    }
  }
  state.cards = snapshots.findLast((s) => s.cards)?.cards ?? state.cards;
  state.about = snapshots.findLast((s) => s.about)?.about ?? state.about;
  state.payees = snapshots.findLast((s) => s.payees)?.payees ?? state.payees;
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

// What an account's Detail shows besides its amounts: { owner?, number?, product?, delivery? }, each a short text.
export const DETAILS = ['owner', 'number', 'product', 'delivery'];
// What a movement has beyond its line in the list, by its id: { text?: all of its description, their?: the name of the other account }.
export const ABOUT = ['text', 'their'];
const texts = (value, keys, what) => {
  if (!value || typeof value !== 'object' || Object.keys(value).some((key) => !keys.includes(key) || typeof value[key] !== 'string' || !value[key].trim() || value[key].length > 80)) throw new Error(`${what} are wrong.`);
  return Object.fromEntries(keys.filter((key) => key in value).map((key) => [key, value[key]]));
};
export const checkDetails = (value) => texts(value, DETAILS, 'The details of an account');
export const checkAbout = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('What is known of movements is wrong.');
  return Object.fromEntries(Object.entries(value).map(([id, v]) => [id, texts(v, ABOUT, 'What is known of movements')]));
};

// The owner's cards, only to look at: { id, name, digits: the last four, expires: 'MM/YY', kind, wallet?, links: [{ label, account }] }, account being the database's
// id of an account or null for none.
export const CARD_KINDS = ['eftpos', 'debit'];
export function checkCards(list) {
  const wrong = (what) => { throw new Error(`The cards are wrong: ${what}.`); };
  const text = (v, what) => (typeof v === 'string' && v.trim() && v.length <= 60 ? v : wrong(`${what} is missing or too long`));
  if (!Array.isArray(list)) wrong('no list');
  return list.map((c) => ({
    id: text(c?.id, 'an id'), name: text(c.name, 'a name'),
    digits: /^\d{4}$/.test(c.digits) ? c.digits : wrong('only the last four digits belong here'),
    expires: /^(0[1-9]|1[0-2])\/\d\d$/.test(c.expires) ? c.expires : wrong('the month it expires is missing'),
    kind: CARD_KINDS.includes(c.kind) ? c.kind : wrong('an unknown kind'),
    ...(c.wallet !== undefined && { wallet: text(c.wallet, 'the wallet line') }),
    links: (Array.isArray(c.links) ? c.links : wrong('no linked accounts')).map((l) => ({ label: text(l?.label, 'a label'), account: l.account === null ? null : typeof l.account === 'string' && l.account.length <= 200 ? l.account : wrong('a linked account') })),
  }));
}

// The people the owner pays, only to look at: { name, line?: what stands beneath }. Never an account number.
export const isNumber = (text) => text.replace(/[\s-]/g, '').search(/\d{7}/) >= 0;
export function checkPayees(list) {
  const text = (v) => { if (typeof v !== 'string' || !v.trim() || v.length > 60 || isNumber(v)) throw new Error('The payees are wrong.'); return v; };
  if (!Array.isArray(list)) throw new Error('The payees are wrong.');
  return list.map((p) => ({ name: text(p?.name), ...(p.line !== undefined && { line: text(p.line) }) }));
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

  const details = (v) => { try { return checkDetails(v); } catch { return bad('the details of an account are wrong'); } };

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
    ...(a.details && { details: details(a.details) }),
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
    ...(g.date !== undefined && { date: /^\d{4}-\d{2}-\d{2}$/.test(g.date) && !Number.isNaN(Date.parse(g.date)) ? g.date : bad('a goal has no valid date') }),
    ...(Number.isSafeInteger(g.start) && { start: g.start }),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(g.since) && !Number.isNaN(Date.parse(g.since)) && { since: g.since }),
  }));
  try { state.cards = checkCards(raw.cards ?? []); } catch { bad('a card in it is wrong'); }
  try { state.about = checkAbout(raw.about ?? {}); } catch { bad('a movement in it is wrong'); }
  try { state.payees = checkPayees(raw.payees ?? []); } catch { bad('a payee in it is wrong'); }
  const s = raw.settings ?? {};
  state.settings.hideAmounts = s.hideAmounts === true;
  if (typeof s.initials === 'string') state.settings.initials = s.initials.slice(0, 3);
  return state;
}
