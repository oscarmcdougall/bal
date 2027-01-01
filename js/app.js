import * as M from './model.js';
import * as V from './moves.js';
import { formatCents, formatDelta, parseCents } from './money.js';
import { fetchSnapshots, fetchMoves, secretFrom, Offline } from './sources.js';
import { openVault } from './vault.js';
import { openLink, prepareIcon } from './link.js';
import { openStore } from './store.js';
import { tileSvg, TILE_NAMES, ICON, SPINNER } from './art.js';
import { showIcon, keepIcon, findAddress, keptAddress, keptPicture } from './icon.js';
import { startUpdates, takePlace } from './update.js';
import { VERSION } from './version.js';
import { fitScreen } from './viewport.js';
import { showRows, snap } from './rows.js';
import { createSheet } from './sheet.js';
import { startCover } from './cover.js';
import { createStack } from './stack.js';

const SINGLE = globalThis.BAL_SINGLE === true; // the one-file version: no database, no service worker
const STANDALONE = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const $ = (selector) => document.querySelector(selector);
const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const now = () => new Date().toISOString();

const store = openStore(now);
const link = openLink(SINGLE ? { hash: '' } : location, STANDALONE);
const settings = () => store.state.settings;
const MASK = '$••••';

// ---- Text ----

const money = (cents, currency) => (settings().hideAmounts ? MASK : formatCents(cents, currency));
const spoken = (cents, currency) => (settings().hideAmounts ? 'hidden' : formatCents(cents, currency));
const avail = (cents, currency) => `<span class="${cents > 0 && !settings().hideAmounts ? 'plus' : ''}">${money(cents, currency)}</span>`;
const clock = (date) => date.toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' });

function when(iso) {
  const date = new Date(iso), today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return `today, ${clock(date)}`;
  if (date.toDateString() === yesterday.toDateString()) return `yesterday, ${clock(date)}`;
  const year = date.getFullYear() === today.getFullYear() ? undefined : 'numeric';
  return `${date.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year })}, ${clock(date)}`;
}
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---- Screens ----

const TABS = { accounts: 'Accounts', moves: 'Pay & Transfer', cards: 'Cards', more: 'More' };

const spokenAccount = (a) => `${esc(a.name)}. Available ${spoken(a.available, a.currency)}. Balance ${spoken(a.balance, a.currency)}.`;

function noAccounts() {
  if (link.secret && !store.state.accounts.length) return refreshing ? `<div class="wait" role="status" aria-label="Fetching your accounts">${SPINNER}</div>` : '<div class="panel empty"><b>No accounts yet</b>Pull down to try again.</div>';
  if (store.state.accounts.length) return '<div class="panel empty"><b>All accounts are hidden</b></div>';
  return `<div class="panel empty"><b>No accounts yet</b></div>
    <button class="main" data-do="add">Add an account</button><button class="quiet" data-do="import">Import</button>${SINGLE ? '' : '<button class="quiet" data-do="link">Paste private link</button>'}`;
}

function accountsView() {
  const shown = M.visibleAccounts(store.state);
  if (!shown.length) return noAccounts();
  const cards = shown.map((a) => `<li class="card">
    <button class="open" data-do="detail" data-id="${esc(a.id)}" aria-label="${spokenAccount(a)}">
      <span class="tile">${tileSvg(a.tile)}</span>
      <span class="text"><span class="name">${esc(a.name)}</span>
      <span class="avail">${avail(a.available, a.currency)} <small>AVAIL</small></span>
      <span class="bal">${money(a.balance, a.currency)} BAL</span></span>
    </button>
    <button class="menu" data-do="menu" data-id="${esc(a.id)}" aria-label="Options for ${esc(a.name)}"><span>${ICON.cardDots}</span></button>
  </li>`).join('');
  // Sections per account (stats) can follow the list here: the page scrolls and .panel gives them their look.
  return `<ul class="cards">${cards}</ul>`;
}

function cardsView() {
  const shown = M.visibleAccounts(store.state);
  if (!shown.length) return noAccounts();
  return `<ul class="cards">${shown.map((a) => `<li><button class="large" data-do="card" data-id="${esc(a.id)}" aria-label="${spokenAccount(a)}">
    <span class="tile">${tileSvg(a.tile)}</span>
    <span class="foot"><span class="name">${esc(a.name)}</span><span class="avail">${avail(a.available, a.currency)} <small>AVAIL</small></span></span>
  </button></li>`).join('')}</ul>`;
}

const mark = (body) => `<span class="mark">${body}</span>`;
// A card's own page: the card large, and under it what can be done with it.
function cardBody(account) {
  const id = esc(account.id);
  const row = (act, icon, title, small, end = ICON.chevron, more = '') => `<li><button class="does" data-do="${act}" data-id="${id}"${more}>${mark(icon)}<span class="l">${title}<small>${small}</small></span>${end}</button></li>`;
  return `<div class="face">${tileSvg(account.tile)}</div><h2 class="group2">Manage this account</h2><ul class="doings">
    ${row('hide-card', ICON.eye, 'Hide this account', 'Leave it out of Accounts and Cards', '<span class="switch"></span>', ` role="switch" aria-checked="${account.hidden}"`)}
    ${row('edit', ICON.cards, link.secret ? 'Change picture' : 'Edit', link.secret ? 'Choose another picture' : 'Name, amounts and picture')}
    ${row('detail', ICON.moves, 'Movements', 'Money in and out')}</ul>`;
}

// A segmented control. act is called with the chosen key; the thumb slides because only classes change.
function segHtml(act, options, chosen, label) {
  const keys = Object.keys(options);
  return `<div class="seg n${keys.length} i${keys.indexOf(chosen)}" role="tablist" aria-label="${label}"><i class="thumb"></i>${keys.map((key) =>
    `<button role="tab" data-do="${act}" data-id="${key}" aria-selected="${key === chosen}">${options[key]}</button>`).join('')}</div>`;
}
function chooseSeg(button) {
  const box = button.parentElement, buttons = [...box.querySelectorAll('button')];
  buttons.forEach((b) => b.setAttribute('aria-selected', b === button));
  box.className = `seg n${buttons.length} i${buttons.indexOf(button)}`;
}

// What the accounts' entries are is worked out once per redraw.
let known = new Map();
function entriesOf(account) {
  if (!known.has(account.id)) known.set(account.id, V.accountEntries(store.state, account));
  return known.get(account.id);
}
const allEntries = () => V.merge(M.visibleAccounts(store.state).map(entriesOf));
const accountOf = (e) => M.findAccount(store.state, e.accountId);
const signed = (cents, currency) => (settings().hideAmounts ? MASK : formatDelta(cents, currency));

// ---- Movements: one list for an account and for all of them ----

const MONTH = snap(48), ROW = snap(182 / 3); // points, as in the bank's list
document.documentElement.style.setProperty('--px', `${snap(2 / 3)}px`);

function rowHtml(e, all) {
  const { name, currency } = accountOf(e);
  const title = V.entryTitle(e), day = V.dayName(e.date);
  const way = e.amount < 0 ? 'out' : 'in';
  const label = settings().hideAmounts ? `${title}, ${day}` : `${title}, ${formatCents(Math.abs(e.amount), currency)} ${way}, ${day}, balance after ${formatCents(e.after, currency)}`;
  return `<button class="mv" data-do="movement" data-id="${esc(e.accountId)}|${esc(e.id)}" aria-label="${esc(label)}${all ? `, ${esc(name)}` : ''}">
    <span class="l"><span class="what">${esc(title)}</span><span class="day">${day}${all ? ` · ${esc(name)}` : ''}${e.corrected ? ' · Corrected' : ''}</span></span>
    <span class="r"><span>${signed(e.amount, currency)}</span><span class="after">${money(e.after, currency)}</span></span>${ICON.chevron}</button>`;
}

// Puts the list into .rows, by the search of this screen, newest first.
function drawRows(view, entries, all) {
  view.clear?.();
  const q = view.query;
  const found = q ? V.filterEntries(entries, { ...q, from: V.rangeStart(q.range) ? V.localDay(V.rangeStart(q.range)) : '' }, (e) => (all ? accountOf(e).name : '')) : entries;
  const items = [];
  let month = '';
  for (let i = found.length - 1; i >= 0; i--) {
    const e = found[i];
    if (e.date.slice(0, 7) !== month) {
      month = e.date.slice(0, 7);
      const title = V.monthName(month);
      if (items.length) items[items.length - 1].last = true;
      items.push({ height: MONTH, html: () => `<h2 class="month">${title}</h2>` });
    }
    const item = { height: ROW, last: false, html: () => rowHtml(e, all).replace('class="mv"', `class="mv${item.last ? ' last' : ''}"`) };
    items.push(item);
  }
  if (items.length) items[items.length - 1].last = true;
  const host = view.el.querySelector('.rows'), end = view.el.querySelector('.rows-end');
  host.textContent = '';
  view.clear = showRows(view.el.querySelector('.scroll'), host, items);
  const sum = V.inAndOut(found);
  const { currency } = M.totals(store.state);
  const totals = view.el.querySelector('.found');
  if (totals) totals.textContent = `${plural(found.length, 'result')}${sum.count && !settings().hideAmounts ? `: ${formatDelta(sum.in, currency)} in, ${formatDelta(sum.out, currency)} out` : ''}`;
  end.innerHTML = q && !found.length ? '<b>Nothing found</b>' : '';
}

const WAYS = { all: 'All', in: 'In', out: 'Out' };
const searchHtml = (view) => `<div class="search"><div class="search-top"><label>${ICON.search}<input type="search" name="search" placeholder="Search" aria-label="Search movements" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(view.query.text)}"></label>
  <button data-do="search">Cancel</button></div>
  <div class="search-by">${segHtml('way', WAYS, view.query.way, 'In or out')}<label class="period"><span class="sr">Period</span><select name="range">${Object.entries({ ...V.RANGES, all: 'Any time' }).map(([key, name]) => `<option value="${key}" ${key === view.query.range ? 'selected' : ''}>${name}</option>`).join('')}</select></label></div>
  <p class="found" role="status"></p></div>`;

// Pay & Transfer: a grid of what there is to do. Only what Bal really can, so nothing that seems to pay.
function movesView() {
  if (!store.state.accounts.length) return `<div class="pad">${noAccounts()}</div>`;
  const cell = (id, icon, title, small) => `<li><button data-do="list" data-id="${id}">${icon}<b>${title}</b><small>${small}</small></button></li>`;
  return `<ul class="grid">${cell('all', ICON.moves, 'Movements', 'in all your accounts')}${cell('future', ICON.calendar, 'Future payments', 'None in the next 7 days')}
    ${cell('in', ICON.into, 'Money in', 'to your accounts')}${cell('out', ICON.outOf, 'Money out', 'from your accounts')}</ul>
    <p class="note">Bal only keeps a record. It can’t pay or transfer.</p>`;
}
const LISTS = { all: 'Movements', in: 'Money in', out: 'Money out', future: 'Future payments' };
const NO_FUTURE = '<div class="pad"><div class="panel empty"><b>No planned movements</b></div></div>';
const listView = (view) => (view.part === 'future' ? NO_FUTURE : changesView());

const PARTS = { past: 'Past', future: 'Future', detail: 'Detail', goal: 'Goal' };

// A line with a name on the left and what it is on the right; with act it opens something.
const factHtml = (name, value, act, id) => (act
  ? `<li><button data-do="${act}" data-id="${esc(id)}"><span>${name}</span><span>${value}</span>${ICON.chevron}</button></li>`
  : `<li><span>${name}</span><span>${value}</span></li>`);

function accountBody(view, account) {
  const part = view.part;
  if (part === 'past') return '<div class="rows" role="list"></div><p class="rows-end"></p>';
  if (part === 'future') return NO_FUTURE;
  if (part === 'goal') return goalBody(account);
  const plain = (name, value) => factHtml(name, value);
  return `<div class="band"><button class="picture" data-do="edit" data-id="${esc(account.id)}" aria-label="Change picture"><span class="tile">${tileSvg(account.tile)}</span><span class="badge">${ICON.camera}</span></button></div>
    <ul class="facts">${link.secret ? plain('Account name', esc(account.name)) : factHtml('Account name', esc(account.name), 'edit', account.id)}${plain('Balance', money(account.balance, account.currency))}${plain('Available', money(account.available, account.currency))}</ul>`;
}

function movementBody(view, account, e) {
  const fact = (name, value) => (value ? `<li><div class="row"><span>${name}</span><span class="end strong wrap">${value}</span></div></li>` : '');
  const { currency } = account;
  return `<div class="pad"><section class="panel move-top"><h2>${esc(V.entryTitle(e))}</h2><div class="big">${signed(e.amount, currency)}</div>
      <div class="when">${e.kind ? 'Set by hand' : e.amount < 0 ? 'Money out' : 'Money in'}</div></section>
    <ul class="list">${fact('Date', V.dayName(e.date))}${fact('Account', esc(account.name))}${fact('Balance after', money(e.after, currency))}${fact('Category', esc(e.category ?? ''))}${fact('Note', esc(e.note ?? ''))}${fact('Entered', capital(when(e.at)))}</ul></div>`;
}

const noGoal = (accountId = '') => `<div class="pad"><div class="panel empty"><b>No goal${accountId ? '' : 's'} yet</b></div>
  <button class="main" data-do="new-goal" data-id="${esc(accountId)}">Add a goal</button></div>`;
const goalsOf = (account) => store.state.goals.filter((g) => g.accountId === account.id);
const dateName = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }); };

// Part of a circle from the top, clockwise. Nothing at 0.
const ring = (r, percent, name) => { const length = 2 * Math.PI * r; return percent ? `<circle class="${name}" cx="96.5" cy="96.5" r="${r}" transform="rotate(-90 96.5 96.5)" stroke-dasharray="${(length * percent / 100).toFixed(2)} ${length.toFixed(2)}"/>` : ''; };

function goalBody(account) {
  const goals = goalsOf(account), hidden = settings().hideAmounts;
  if (!goals.length) return noGoal(account.id);
  return goals.map((goal) => {
    const p = M.goalProgress(store.state, goal), { currency } = account;
    const part = (percent, name, label, small) => `<div class="${name}"><b>${percent}</b><span>${label}</span><small>${small}</small></div>`;
    return `<section class="aim"><div class="rings"><svg viewBox="0 0 193 193" aria-hidden="true">${ring(90.4, p.elapsed, 'time')}${hidden ? '' : ring(78.2, p.percent, 'saved')}</svg><span class="tile">${tileSvg(account.tile)}</span></div>
      <div class="two">${part(hidden ? '••' : `${p.percent}%`, 'saved', 'Money Saved', money(account.balance, currency))}${part(`${p.elapsed}%`, 'time', 'Time Elapsed', M.span(p.gone))}</div></section>
      <ul class="facts">${goal.name === account.name ? '' : factHtml('Goal name', esc(goal.name), 'goal', goal.id)}${factHtml('Goal amount', money(goal.target, currency), 'goal', goal.id)}${factHtml('Starting amount', money(p.start, currency))}
      ${factHtml('Still to save', money(p.left, currency))}${factHtml('You’ve saved for', M.span(p.gone))}${p.perWeek ? factHtml('Each week that’s about', money(p.perWeek, currency)) : ''}${factHtml('Goal deadline', dateName(goal.date), 'goal', goal.id)}</ul>`;
  }).join('');
}

// All goals, under More.
function goalsView() {
  const { state } = store;
  if (!state.goals.length) return noGoal();
  return `<ul class="facts">${state.goals.map((goal) => {
    const p = M.goalProgress(state, goal);
    return p ? factHtml(esc(goal.name), settings().hideAmounts ? '' : `${p.percent}%`, 'see-goal', p.account.id) : factHtml(esc(goal.name), 'Choose an account', 'goal', goal.id);
  }).join('')}</ul><div class="pad"><button class="main" data-do="new-goal" data-id="">Add a goal</button></div>`;
}

function moreView() {
  const s = settings();
  const row = (act, title, small, end = ICON.chevron) => `<li><button class="row" data-do="${act}"><span>${title}${small ? `<small>${small}</small>` : ''}</span><span class="end">${end}</span></button></li>`;
  const goals = store.state.goals.length;
  return `<ul class="list">${row('goals', 'Goals', goals ? plural(goals, 'goal') : '')}</ul>
    <h2 class="group">Display</h2><ul class="list">
      <li><button class="row" data-do="hide-amounts" role="switch" aria-checked="${s.hideAmounts}"><span>Hide amounts</span><span class="switch"></span></button></li>
      ${link.secret ? '' : row('initials', 'Initials', '', esc(s.initials) || ICON.chevron)}
      ${link.secret ? '' : row('add', 'Add an account')}</ul>
    <h2 class="group">Your data</h2><ul class="list">
      ${row('export', 'Export', '')}
      ${row('import', 'Import', '')}
      ${row('link', 'Data source', !link.secret ? 'By hand' : link.checkedAt ? `Your database, checked ${when(link.checkedAt)}` : 'Your database, not checked yet')}</ul>
    ${SINGLE ? '' : `<h2 class="group">About</h2><ul class="list">
      ${keptPicture() ? `<li><div class="row"><span>Home Screen icon<small>${keptAddress() ? 'Ready' : 'Not ready yet'}</small></span>${keptAddress() ? `<span class="end"><img class="own-icon" src="${esc(keptAddress())}" width="40" height="40" alt=""></span>` : ''}</div></li>` : ''}
      ${row('update', 'Check for updates', updateLine || `Version ${VERSION.slice(0, 7)}`, ICON.refresh)}</ul>`}
    ${store.notice || !store.saved ? `<p class="note">${esc(store.notice || 'Storage is blocked here: nothing is kept when Bal closes.')}</p>` : ''}`;
}

// ---- Drawing a screen ----

const CHANGES = 50;
const changesView = () => (store.state.accounts.length ? '<div class="rows" role="list"></div><p class="rows-end"></p>' : noAccounts());
const TITLES = { ...TABS, goals: 'Goals', changes: 'Latest changes' };
const PAGES = ['account', 'movement', 'card', 'goals', 'changes', 'list'];
const SCREENS = { accounts: accountsView, changes: changesView, moves: movesView, cards: cardsView, more: moreView, goals: goalsView, list: listView };
const big = (view) => Object.hasOwn(TABS, view.name);

function barHtml(view, title) {
  const button = (act, name, icon, more = '') => `<button class="round${more}" data-do="${act}" aria-label="${name}">${icon}</button>`;
  if (!big(view)) {
    const goals = view.name === 'account' && view.part === 'goal' ? store.state.goals.filter((g) => g.accountId === view.id) : [];
    const goal = goals.length === 1 && goals[0];
    return `<header class="bar small">${button('back', 'Back', ICON.back, ' back')}<h1 tabindex="-1">${esc(title)}</h1><div class="actions">
      ${view.name === 'list' && view.part !== 'future' ? button('search', 'Search', ICON.search) : ''}${view.name === 'account' ? `${goal ? `<button class="round" data-do="delete-goal" data-id="${esc(goal.id)}" aria-label="Delete goal">${ICON.bin}</button>` : ''}${view.part === 'past' ? button('search', 'Search', ICON.search) : ''}<button class="round" data-do="menu" data-id="${esc(view.id)}" aria-label="Options">${ICON.more}</button>` : ''}</div></header>`;
  }
  const actions = {
    accounts: () => `${button('arrange', 'Arrange accounts', ICON.squares)}${button('changes', 'Latest changes', ICON.bell)}<button class="round initials" data-do="tab" data-id="more" aria-label="More">${esc(settings().initials) || ICON.person}</button>`,
  }[view.name]?.() ?? '';
  return `<header class="bar big"><div class="actions">${actions}</div><h1 tabindex="-1">${esc(title)}</h1></header>`;
}

// What a list of movements holds: an account's, the latest ones, or all of them, or only those one way.
function entriesFor(view) {
  if (view.id) return entriesOf(M.findAccount(store.state, view.id));
  if (view.name === 'changes') return allEntries().slice(-CHANGES);
  return view.part === 'all' ? allEntries() : V.filterEntries(allEntries(), { text: '', way: view.part, from: '' });
}

function draw(view) {
  view.clear?.();
  view.clear = null;
  const account = view.id && M.findAccount(store.state, view.id);
  const entry = view.name === 'movement' && account && entriesOf(account).find((e) => e.id === view.entry);
  if ((['account', 'card'].includes(view.name) && !account) || (view.name === 'movement' && !entry)) { queueMicrotask(() => { if (stack.views().includes(view)) stack.drop(view); }); return; }
  const scroller = view.el.querySelector('.scroll');
  const kept = scroller?.scrollTop ?? view.scroll ?? 0;
  const title = account ? (entry ? 'Movement' : account.name) : view.name === 'list' ? LISTS[view.part] : TITLES[view.name];
  const under = view.name === 'account' ? `<div class="under"><p class="sum"><small>AVAIL:</small> <b>${money(account.available, account.currency)}</b></p><p class="sum2">BAL: ${money(account.balance, account.currency)}</p>${segHtml('part', PARTS, view.part, 'What to show')}</div>` : '';
  const body = entry ? movementBody(view, account, entry) : view.name === 'account' ? accountBody(view, account) : view.name === 'card' ? cardBody(account) : SCREENS[view.name](view);
  const padded = ['accounts', 'cards', 'more'].includes(view.name) ? ' pad' : '';
  const html = `${barHtml(view, title)}${under}${view.query ? searchHtml(view) : ''}`;
  if (!scroller) {
    view.el.innerHTML = `<div class="head"></div><div class="scroll"><div class="pull" aria-hidden="true">${SPINNER}</div>${big(view) ? `<div class="large-title" aria-hidden="true"><p>${esc(title)}</p></div>` : ''}<div class="view"></div></div>`;
    bindPull(view);
    if (big(view)) bindTitle(view);
  }
  view.el.querySelector('.head').innerHTML = html;
  const inside = view.el.querySelector('.view');
  inside.className = `view${padded}`;
  inside.innerHTML = body;
  if (inside.querySelector('.rows')) drawRows(view, entriesFor(view), !account);
  view.el.querySelector('.scroll').scrollTop = kept;
  view.scroll = null;
}

// The small title and the line under the bar come when the large title has gone under it.
function bindTitle(view) {
  const scroller = view.el.querySelector('.scroll');
  let folded = false;
  scroller.addEventListener('scroll', () => {
    const now = scroller.scrollTop > 38;
    if (now !== folded) view.el.classList.toggle('folded', folded = now);
  }, { passive: true });
}

const stack = createStack($('#screens'), {
  tabs: Object.keys(TABS), draw, leave: (view) => view.clear?.(), blocked: () => sheet.open,
});
for (const name of Object.keys(TABS)) stack.add({ name }, name);

function drawTabs() {
  $('#tabs').innerHTML = Object.entries(TABS).map(([key, name]) =>
    `<button data-do="tab" data-id="${key}" ${key === stack.tab ? 'aria-current="page"' : ''}>${ICON[key]}<span>${esc(name)}</span></button>`).join('');
}
function render() {
  known = new Map();
  stack.render();
}
function open(view) {
  stack.open(view);
  view.el.querySelector('h1').focus({ preventScroll: true });
}
function selectTab(name) {
  if (name !== stack.tab) {
    stack.select(name);
    for (const button of $('#tabs').children) if (button.dataset.id === name) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    return;
  }
  // The tab you are in: back to its first screen, and there to the top.
  const views = stack.views();
  if (views.length > 1) { for (const view of views.slice(1, -1)) stack.drop(view); stack.back(); } else top(views[0]);
}
const top = (view) => view.el.querySelector('.scroll').scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
// Redraws what is under the head only, so that a field keeps its focus and the thumb can slide.
function redrawBody(view) {
  if (view.name === 'list' || view.part === 'past') return drawRows(view, entriesFor(view), !view.id);
  return draw(view);
}

// Saves and redraws after every change to the data. Says something only when a change by hand isn't kept.
function commit({ byHand = true } = {}) {
  store.save();
  render();
  if (byHand && !store.saved) toast('Not kept: storage is blocked here.');
}

// Only for a tap or a pull that came to nothing.
let toastTimer;
function toast(text) {
  const el = $('#toast');
  // A modal sheet covers the page, so the message goes inside it while one is open.
  (slider.isOpen ? sheet : document.body).append(el);
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// ---- Sheets ----

const sheet = $('#sheet');
const slider = createSheet(sheet);
let onSubmit = null;

function openSheet(title, body, submit = null) {
  onSubmit = submit;
  if (sheet.contains($('#toast'))) document.body.append($('#toast'));
  sheet.innerHTML = `<form novalidate><div class="sheet-top"><h2 id="sheet-title" tabindex="-1">${esc(title)}</h2><button type="button" data-do="close">Close</button></div>${body}</form>`;
  slider.open();
  sheet.scrollTop = 0;
  $('#sheet-title').focus({ preventScroll: true });
}
function closeSheet() {
  if (sheet.contains($('#toast'))) document.body.append($('#toast'));
  slider.close();
}
// Escape, or a screen reader's way out.
sheet.addEventListener('cancel', (event) => { event.preventDefault(); closeSheet(); });
const fail = (text) => { const el = sheet.querySelector('.error'); el.textContent = text; el.scrollIntoView({ block: 'nearest' }); };
const ERROR = '<p class="error" role="alert"></p>';

const moneyField = (name, label, cents, signed = true) => {
  const minus = cents < 0;
  const value = cents === null ? '' : formatCents(Math.abs(cents)).replace(/[$,]/g, '');
  return `<div class="field"><span id="l-${name}">${label}</span><div class="money">
    ${signed ? `<button type="button" data-do="sign" aria-pressed="${minus}" aria-label="${label} is below zero">${minus ? '−' : '+'}</button>` : ''}
    <input name="${name}" aria-labelledby="l-${name}" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${value}"></div></div>`;
};
function readMoney(name) {
  const input = sheet.querySelector(`[name="${name}"]`);
  const cents = parseCents(input.value);
  if (cents === null) return null;
  const minus = input.previousElementSibling?.getAttribute('aria-pressed') === 'true';
  return minus && cents > 0 ? -cents : cents;
}

function accountSheet(id) {
  const account = id && M.findAccount(store.state, id);
  const locked = Boolean(link.secret);
  if (locked && !account) return openSheet('Add an account', '<p>Your accounts come from your own database. A new one is added there and then appears here by itself.</p>');
  const tile = account?.tile ?? M.TILES[store.state.accounts.length % M.TILES.length];
  const pictures = M.TILES.map((key) => `<label><input type="radio" name="tile" value="${key}" ${key === tile ? 'checked' : ''} aria-label="${TILE_NAMES[key]}"><span class="tile">${tileSvg(key)}</span></label>`).join('');
  openSheet(locked ? 'Change picture' : account ? 'Edit account' : 'Add an account', `
    ${locked ? '' : `<label class="field"><span>Name</span><input name="name" maxlength="40" autocomplete="off" value="${esc(account?.name ?? '')}"></label>
    <div class="pair">${moneyField('available', 'Available', account?.available ?? null)}${moneyField('balance', 'Balance', account?.balance ?? null)}</div>`}
    <fieldset class="field"><legend>Picture</legend><div class="pictures">${pictures}</div></fieldset>
    ${ERROR}<button class="main">Save</button>${account && !(locked && account.sourceId) ? `<button type="button" class="danger" data-do="delete" data-id="${esc(id)}">Delete account</button>` : ''}`, (form) => {
    if (locked) {
      account.tile = form.get('tile');
      closeSheet();
      return commit();
    }
    const name = form.get('name').trim();
    const available = readMoney('available'), balance = readMoney('balance');
    if (!name) return fail('Give the account a name.');
    if (available === null || balance === null) return fail(`Enter ${available === null ? 'the available amount' : 'the balance'} as a number, such as 12.50.`);
    if (account) {
      Object.assign(account, { name, tile: form.get('tile') });
      M.setAmounts(store.state, id, { available, balance }, now());
    } else {
      M.addAccount(store.state, { name, available, balance, tile: form.get('tile') }, now());
      selectTab('accounts');
    }
    closeSheet();
    commit();
  });
}

function menuSheet(id) {
  const account = M.findAccount(store.state, id);
  const item = (act, label) => `<li><button type="button" class="row" data-do="${act}" data-id="${esc(id)}">${label}</button></li>`;
  openSheet(account.name, `<ul class="list">${item('edit', link.secret ? 'Change picture' : 'Edit')}${item('hide', 'Hide')}</ul>`);
}

const arrangeList = () => {
  const shown = M.visibleAccounts(store.state);
  return store.state.accounts.map((a) => {
    const at = shown.indexOf(a), id = esc(a.id), name = esc(a.name);
    const step = (act, label, mark, off) => `<button type="button" class="step" data-do="${act}" data-id="${id}" aria-label="Move ${name} ${label}" ${off ? 'disabled' : ''}>${mark}</button>`;
    return `<li><div class="row"><span class="grow">${name}</span>${step('up', 'up', ICON.up, at < 1)}${step('down', 'down', ICON.down, at < 0 || at === shown.length - 1)}
      <button type="button" class="tap" data-do="${a.hidden ? 'show' : 'hide-here'}" data-id="${id}" role="switch" aria-checked="${!a.hidden}" aria-label="Show ${name}"><span class="switch"></span></button></div></li>`;
  }).join('');
};
function arrangeSheet() {
  if (!store.state.accounts.length) return toast('Add an account first');
  openSheet('Arrange accounts', `<ul class="list" id="arrange">${arrangeList()}</ul>`);
}
// After a change in that sheet: it stays open, and the focus where it was.
function arranged(act, id) {
  commit();
  $('#arrange').innerHTML = arrangeList();
  const buttons = [...$('#arrange').querySelectorAll('button')].filter((b) => b.dataset.id === id);
  (buttons.find((b) => b.dataset.do === act && !b.disabled) ?? buttons.at(-1)).focus({ preventScroll: true });
}

function goalSheet(id, accountId = null) {
  const { state } = store;
  const goal = state.goals.find((g) => g.id === id);
  if (!state.accounts.length) return toast('Add an account first');
  const chosen = goal ? goal.accountId : accountId;
  const options = state.accounts.map((a) => `<option value="${esc(a.id)}" ${a.id === chosen ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
  openSheet(goal ? 'Edit goal' : 'Add a goal', `
    <label class="field"><span>Account</span><select name="account"><option value="">Choose an account</option>${options}</select></label>
    <label class="field"><span>Goal name</span><input name="name" maxlength="40" autocomplete="off" placeholder="Same as the account" value="${esc(goal?.name ?? '')}"></label>
    <div class="pair">${moneyField('target', 'Goal amount', goal?.target ?? null, false)}<label class="field"><span>Goal deadline</span><input type="date" name="date" value="${goal?.date ?? ''}"></label></div>
    ${ERROR}<button class="main">${goal ? 'Save' : 'Set goal'}</button>${goal ? `<button type="button" class="danger" data-do="delete-goal" data-id="${esc(id)}">Delete goal</button>` : ''}`, (form) => {
    const account = M.findAccount(state, form.get('account'));
    const target = readMoney('target'), date = form.get('date');
    if (!account) return fail('Choose an account.');
    if (!(target > 0)) return fail('Enter a goal amount above zero.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail('Choose a date.');
    const next = { accountId: account.id, name: form.get('name').trim() || account.name, target, date };
    if (goal) Object.assign(goal, next);
    else state.goals.push({ id: M.newId(), ...next, start: account.balance, since: new Date().toLocaleDateString('en-CA') });
    closeSheet();
    commit();
  });
}

function initialsSheet() {
  openSheet('Your initials', `<label class="field"><span>Shown in the circle at the top</span><input name="initials" maxlength="3" autocomplete="off" autocapitalize="characters" value="${esc(settings().initials)}"></label><button class="main">Save</button>`, (form) => {
    settings().initials = form.get('initials').trim().toUpperCase();
    closeSheet();
    commit();
  });
}

function linkSheet() {
  if (SINGLE) return openSheet('Data source', '<p>By hand: you enter the amounts yourself. This preview can’t use a database; the installed app can.</p>');
  if (link.secret) {
    return openSheet('Data source', `<p>Your amounts come from your own database, encrypted. Only your private link opens them. They are changed there, not on this phone.</p>
      <p>${link.checkedAt ? `Last checked ${when(link.checkedAt)}.` : 'Not checked yet.'}</p>
      <button type="button" class="main" data-do="refresh-now">Refresh now</button><button type="button" class="danger" data-do="disconnect">Disconnect</button>`);
  }
  openSheet('Private link', `<p>Paste the whole link once. Your amounts then come from your own database.</p>
    <label class="field"><span>Link</span><input name="link" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://…"></label>
    ${ERROR}<button class="main">Connect</button>`, (form) => {
    const secret = secretFrom(form.get('link'));
    if (!secret) return fail('This isn’t a complete private link. It ends in #k= and a long key.');
    closeSheet();
    connect(secret);
  });
}

function confirmSheet(title, text, label, act) {
  openSheet(title, `<p>${esc(text)}</p><button class="main">${label}</button>`, () => { closeSheet(); act(); });
}

// ---- Export, import, refresh ----

async function exportData() {
  const name = `bal-${new Date().toLocaleDateString('en-CA')}.json`;
  const text = M.exportJson(store.state);
  const file = new File([text], name, { type: 'application/json' });
  // An installed iPhone app saves files through the share sheet; a plain download isn't dependable there.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

function importData() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    try {
      const next = M.importJson(await input.files[0].text());
      const replace = () => {
        store.state = next;
        commit();
        Object.assign(link, { n: 0, moves: [] }); // the database's amounts go over the imported ones
        refresh({ quiet: true });
      };
      if (!store.state.accounts.length) return replace();
      confirmSheet('Replace everything?', `The file has ${plural(next.accounts.length, 'account')}, ${plural(next.changes.length, 'value')} and ${plural(next.goals.length, 'goal')}. They replace what is in Bal now.`, 'Replace', replace);
    } catch (error) { toast(error.message); }
  };
  input.click();
}

let refreshing = false, asked = false;
// quiet: started by the app itself. A failure is only told when the user asked for it, also while one of its own was running.
async function refresh({ quiet = false } = {}) {
  if (!link.secret || SINGLE) return setPull(0);
  asked ||= !quiet;
  if (refreshing) return;
  refreshing = true;
  if (!store.state.accounts.length) render();
  setBusy(true);
  const { secret } = link;
  try {
    // Nothing here: then everything is asked for again, whatever the link says was taken.
    if (store.movesLost || !store.state.accounts.length) Object.assign(link, { n: 0, moves: [] });
    const vault = await openVault(secret);
    const { last, snapshots } = await fetchSnapshots(vault, link.n);
    const counts = snapshots.findLast((s) => s.moves)?.moves;
    const { taken, moves } = counts ? await fetchMoves(vault, counts, link.moves) : { taken: link.moves, moves: [] };
    if (secret !== link.secret) return; // another link was pasted meanwhile
    if (link.changed) M.unlinkAccounts(store.state);
    M.applyMoves(store.state, moves);
    const initials = snapshots.findLast((s) => s.initials !== undefined)?.initials;
    if (initials !== undefined) store.state.settings.initials = initials ?? '';
    M.applySnapshots(store.state, snapshots, now());
    Object.assign(link, { n: last, moves: taken, checkedAt: now(), changed: false });
    // The amounts first: if the app stops in between, the same rows simply come again.
    if (!quiet || snapshots.length) commit({ byHand: false });
    // Not saved (storage full): then the same rows come again next time.
    if (store.saved) { link.save(); store.movesLost = false; }
    const icon = snapshots.findLast((s) => s.icon !== undefined)?.icon;
    if (icon !== undefined) keepIcon(icon);
    findAddress(vault).then((found) => found && secret === link.secret && reloadForIcon());
  } catch (error) {
    if (secret !== link.secret) return;
    const since = link.checkedAt ? ` Amounts as of ${when(link.checkedAt)}.` : '';
    if (asked) toast(error instanceof Offline ? `${error.message}${since}` : error.message);
  } finally {
    refreshing = asked = false;
    setBusy(false);
    setPull(0);
    if (!store.state.accounts.length) render();
    if (secret !== link.secret && link.secret) refresh({ quiet });
  }
}

// Safari collects a page's icons while it loads. So after the first fetch of a picture the page loads once more, with it.
// An icon that is already on the Home Screen never changes: it has to be added again.
async function reloadForIcon() {
  if (STANDALONE) return;
  while (sheet.open) await new Promise((done) => setTimeout(done, 300));
  location.reload();
}

function connect(secret) {
  if (!link.connect(secret)) return;
  keepIcon(null);
  prepareIcon(link, STANDALONE);
  render();
  refresh();
}

// ---- Updates ----

let touching = false, lastMove = 0;
for (const type of ['touchstart', 'touchend', 'touchcancel']) addEventListener(type, (event) => { touching = event.touches.length > 0; lastMove = Date.now(); }, { passive: true, capture: true });
addEventListener('scroll', () => { lastMove = Date.now(); }, { passive: true, capture: true });

const updates = SINGLE ? null : startUpdates({
  isBusy: () => sheet.open || touching || refreshing || Date.now() - lastMove < 600
    || [...document.querySelectorAll('input:not([type=radio])')].some((input) => input.value || input === document.activeElement),
  getPlace: () => ({
    tab: stack.tab,
    stacks: Object.fromEntries(Object.entries(stack.all()).map(([name, views]) => [name, views.map(({ name: screen, id, part, entry, el }) => ({ name: screen, id, part, entry, scroll: el.querySelector('.scroll')?.scrollTop ?? 0 }))])),
  }),
});

const ANSWERS = { newest: 'Newest version', new: 'New version, opening…', incomplete: 'New version, not complete yet', unreachable: 'No connection', unsupported: 'Load the page again to update' };
let updateLine = '';
async function checkForUpdate() {
  const say = (text) => { updateLine = text; const line = $('[data-do=update] small'); if (line) line.textContent = text; };
  say('Looking…');
  say(ANSWERS[await updates.check()]);
}

// ---- Pull to refresh ----

const PULL = 64;
const setBusy = (on) => { for (const pull of document.querySelectorAll('.pull')) pull.classList.toggle('busy', on); };
function setPull(height, pulls = document.querySelectorAll('.pull'), dragging = false) {
  for (const pull of pulls) {
    pull.classList.toggle('rest', !dragging);
    pull.style.height = `${height}px`;
    pull.firstElementChild.style.opacity = Math.min(1, height / (PULL * 0.8));
    pull.firstElementChild.style.transform = height && !refreshing ? `rotate(${Math.round(height / 12) * 45}deg)` : '';
  }
}
function bindPull(view) {
  if (view.name !== 'accounts' && view.name !== 'moves' && view.name !== 'account' && view.name !== 'list') return;
  const scroller = view.el.querySelector('.scroll'), pull = [view.el.querySelector('.pull')];
  let startY = null, startX = 0, height = 0;
  scroller.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
    startY = e.touches.length === 1 && scroller.scrollTop <= 0 && startX > 24 && !refreshing ? e.touches[0].clientY : null;
    height = 0;
  }, { passive: true });
  scroller.addEventListener('touchmove', (e) => {
    if (startY === null) return;
    const dy = e.touches[0].clientY - startY;
    if (!height && (dy <= 0 || Math.abs(e.touches[0].clientX - startX) > dy)) { if (dy < -4) startY = null; return; }
    if (e.cancelable) e.preventDefault();
    height = Math.max(0.01, Math.min(96, dy * 0.45));
    setPull(height, pull, true);
  }, { passive: false });
  const end = () => {
    if (startY === null) return;
    startY = null;
    if (height >= PULL * 0.8) { setPull(PULL, pull); refresh(); } else setPull(0);
  };
  scroller.addEventListener('touchend', end);
  scroller.addEventListener('touchcancel', end);
}

// ---- Taps ----

const ACTIONS = {
  tab: selectTab,
  back: () => stack.back(),
  detail: (id) => open({ name: 'account', id, part: 'past' }),
  card: (id) => open({ name: 'card', id }),
  list: (part) => open({ name: 'list', part }),
  'see-goal': (id) => open({ name: 'account', id, part: 'goal' }),
  'hide-card': (id) => { const account = M.findAccount(store.state, id); account.hidden = !account.hidden; commit(); },
  movement: (key) => { const [id, entry] = key.split('|'); open({ name: 'movement', id, entry }); },
  goals: () => open({ name: 'goals' }),
  changes: () => open({ name: 'changes' }),
  part: (id, button) => {
    const view = stack.top();
    if (view.part === id) return;
    Object.assign(view, { part: id, query: null });
    chooseSeg(button);
    view.el.querySelector('.scroll').scrollTop = 0;
    const seg = button.parentElement;
    draw(view);
    // The control that was touched stays, so its thumb can slide.
    view.el.querySelector('.under .seg').replaceWith(seg);
  },
  way: (id, button) => { const view = stack.top(); view.query.way = id; chooseSeg(button); redrawBody(view); },
  search: () => {
    const view = stack.top();
    view.query = view.query ? null : { text: '', way: 'all', range: 'all' };
    draw(view);
    view.el.querySelector('[name=search]')?.focus({ preventScroll: true });
  },
  menu: menuSheet,
  add: () => accountSheet(null),
  edit: accountSheet,
  goal: (id) => goalSheet(id),
  'new-goal': (id) => goalSheet(null, id || null),
  initials: initialsSheet,
  update: checkForUpdate,
  link: linkSheet,
  'refresh-now': () => { closeSheet(); refresh(); },
  disconnect: () => confirmSheet('Disconnect?', 'The amounts stay as they are now and you change them by hand. To connect again you need the private link.', 'Disconnect', () => {
    link.disconnect();
    keepIcon(null);
    history.replaceState(null, '', location.pathname + location.search);
    prepareIcon(link, STANDALONE);
    commit();
  }),
  export: exportData,
  import: importData,
  refresh: () => refresh(),
  close: closeSheet,
  'hide-amounts': () => { settings().hideAmounts = !settings().hideAmounts; commit(); },
  arrange: arrangeSheet,
  up: (id) => { M.moveAccount(store.state, id, -1); arranged('up', id); },
  down: (id) => { M.moveAccount(store.state, id, 1); arranged('down', id); },
  hide: (id) => { M.findAccount(store.state, id).hidden = true; closeSheet(); commit(); },
  'hide-here': (id) => { M.findAccount(store.state, id).hidden = true; arranged('show', id); },
  show: (id) => { M.findAccount(store.state, id).hidden = false; arranged('hide-here', id); },
  delete: (id) => confirmSheet('Delete account?', `${M.findAccount(store.state, id).name} and its history go from this device for good.`, 'Delete', () => { M.removeAccount(store.state, id); commit(); }),
  'delete-goal': (id) => confirmSheet('Delete goal?', 'The account and its amounts stay.', 'Delete', () => { store.state.goals = store.state.goals.filter((g) => g.id !== id); commit(); }),
  sign: (_, button) => {
    const minus = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', minus);
    button.textContent = minus ? '−' : '+';
  },
};

document.addEventListener('click', (event) => {
  if (event.target === sheet) return closeSheet();
  const button = event.target.closest('[data-do]');
  if (!button) return;
  const act = button.dataset.do;
  ACTIONS[act](button.dataset.id, button);
  // Redrawing replaced the switch that was tapped; give the focus back to its successor.
  if (act.startsWith('hide-') && !document.contains(button)) document.querySelector(`[data-do="${act}"]`)?.focus({ preventScroll: true });
});
$('#screens').addEventListener('input', ({ target }) => {
  const view = stack.top();
  if (!view.query) return;
  if (target.name === 'search') view.query.text = target.value;
  else if (target.name === 'range') view.query.range = target.value;
  view.el.querySelector('.scroll').scrollTop = 0;
  redrawBody(view);
});
$('#screens').addEventListener('keydown', (event) => { if (event.key === 'Enter' && event.target.name === 'search') event.target.blur(); });
sheet.addEventListener('submit', (event) => {
  event.preventDefault();
  onSubmit?.(new FormData(event.target));
});
addEventListener('storage', () => { try { store.reload(); render(); } catch { /* another tab wrote something unreadable: keep what we have */ } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!sheet.open) render(); refresh({ quiet: true }); } }); // "today" may have become "yesterday"
fitScreen(STANDALONE);
startCover();

const place = SINGLE ? null : takePlace();
for (const [name, views] of Object.entries(place?.stacks ?? {})) {
  if (!Object.hasOwn(TABS, name)) continue;
  stack.all()[name][0].scroll = views[0]?.scroll;
  for (const view of views.slice(1)) if (PAGES.includes(view.name)) stack.add(view, name);
}
if (place && Object.hasOwn(TABS, place.tab)) stack.select(place.tab);
render();
drawTabs();
if (!SINGLE) {
  prepareIcon(link, STANDALONE);
  showIcon();
  addEventListener('hashchange', () => connect(secretFrom(location.hash)));
  refresh({ quiet: true });
}
if (!SINGLE) {
  navigator.storage?.persist?.().catch(() => {});
}
