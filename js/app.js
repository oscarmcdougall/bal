import * as M from './model.js';
import * as V from './moves.js';
import { formatCents, parseCents } from './money.js';
import { fetchSnapshots, fetchMoves, secretFrom, Offline } from './sources.js';
import { openVault } from './vault.js';
import { openLink, prepareIcon } from './link.js';
import { openStore } from './store.js';
import { tileSvg, TILE_NAMES, ICON, SPINNER } from './art.js';
import { startScreen, endStart, keepMark } from './start.js';
import { showIcon, keepIcon, findAddress, keptPicture, readyPictures } from './icon.js';
import { startUpdates, takePlace } from './update.js';
import { VERSION } from './version.js';
import { fitScreen } from './viewport.js';
import { showRows, snap } from './rows.js';
import { startFold, turnFold, stepFold, scrollBack } from './fold.js';
import { cardsHtml, cardHtml } from './cards.js';
import { emptyHtml, openedHtml, detailHtml, goalHtml } from './account.js';
import { transferHtml, payHtml, taxHtml, pickerHtml, monthHtml, futureHtml, debitsHtml, payeeGroups, payeeTop, payeesHtml, indexHtml } from './pay.js';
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
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---- Screens ----

const TABS = { accounts: 'Accounts', moves: 'Pay & Transfer', cards: 'Cards', more: 'More' };

const spokenAccount = (a) => `${esc(a.name)}. Available ${spoken(a.available, a.currency)}. Balance ${spoken(a.balance, a.currency)}.`;

// Before there are accounts: the ways to get them, or nothing but the spinner when they come from the database.
function noAccounts() {
  if (store.state.accounts.length) return '';
  if (link.secret) return refreshing ? `<div class="wait" role="status" aria-label="Fetching your accounts">${SPINNER}</div>` : '';
  return `<ul class="list">${rowHtml('add', 'Add an account')}${rowHtml('import', 'Import')}${SINGLE ? '' : rowHtml('link', 'Paste private link')}</ul>`;
}

// A line in the style of the movements: a name, something small under it, something on the right.
const rowHtml = (act, title, small = '', end = '', more = '') => `<li><button type="button" class="row" data-do="${act}"${more}><span class="grow">${title}${small ? `<small>${small}</small>` : ''}</span>${end}</button></li>`;
const factHtml = (name, value) => `<li><div class="row"><span>${name}</span><span class="end">${value}</span></div></li>`;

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
  return `<ul class="cards">${cards}</ul>`;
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
  if (!known.has(account.id)) known.set(account.id, V.accountEntries(store.state, account).filter((e) => !e.unseen));
  return known.get(account.id);
}
const allEntries = () => V.merge(M.visibleAccounts(store.state).map(entriesOf));
const accountOf = (e) => M.findAccount(store.state, e.accountId);

// ---- Movements: one list for an account and for all of them ----

const MONTH = snap(48), ROW = snap(182 / 3); // points, as in the bank's list
for (const [name, points] of [['--px', 2 / 3], ['--px1', 1 / 3]]) document.documentElement.style.setProperty(name, `${snap(points)}px`);

const openTitle = (e) => V.entryTitle(e).replace(/- /g, '-\u2060\u00a0');
function moveHtml(e, opened = false) {
  const { currency } = accountOf(e);
  return `<button class="mv" data-do="fold" data-id="${esc(e.id)}" aria-expanded="${opened}"><span class="l"><span class="what">${esc(opened ? openTitle(e) : V.entryTitle(e))}</span><span class="day">${V.dayName(e.date)}</span></span>
    <span class="r">${settings().hideAmounts || e.amount <= 0 ? `<span>${money(e.amount, currency)}</span>` : `<span class="plus">+${money(e.amount, currency)}</span>`}<span class="after">${money(e.after, currency)}</span></span>${ICON.chevron}</button>`;
}
const drawerHtml = (e) => `<div class="drawer">${openedHtml(e, V.entryTitle(e), esc)}</div>`;
const shutHtml = (e, last) => `<div class="fold">${last ? moveHtml(e).replace('class="mv"', 'class="mv last"') : moveHtml(e)}</div>`;
const openHtml = (e) => `<div class="fold opened">${moveHtml(e, true)}${drawerHtml(e)}</div>`;
// How high it gets, since its name may take several lines: all of it, the name and the drawer. And the name as it is cut off while shut, or null.
function sizesOf(host, e) {
  const [open, shut] = [openHtml(e), shutHtml(e)].map((html) => {
    const box = Object.assign(document.createElement('div'), { className: 'slot', innerHTML: html });
    box.style.visibility = 'hidden';
    host.append(box);
    return box;
  });
  const high = (selector) => open.querySelector(selector).getBoundingClientRect().height;
  const name = shut.querySelector('.what'), cut = name.scrollWidth > name.clientWidth;
  if (cut) cutName(shut);
  const whole = open.querySelector('.what'), line = document.createRange();
  line.selectNodeContents(whole);
  const first = (line.getClientRects()[0]?.right ?? 0) - whole.getBoundingClientRect().left; // how far its first line goes
  const sizes = { first, all: snap(high('.fold')), name: high('.what'), drawer: high('.drawer'), cut: cut ? name.textContent : null };
  open.remove();
  shut.remove();
  return sizes;
}

// A name that is too long ends in dots right after a letter, as in the bank's list; the browser's own would leave a space before them.
const pen = document.createElement('canvas').getContext('2d');
function cutName(box) {
  const el = box.querySelector('.what');
  if (!el || el.closest('.opened') || el.scrollWidth <= el.clientWidth) return;
  const text = el.textContent, width = el.getBoundingClientRect().width;
  const { fontWeight, fontSize, fontFamily } = getComputedStyle(el);
  pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
  let end = text.length;
  while (end && pen.measureText(`${text.slice(0, end)}…`).width > width) end--;
  if (text[end - 1] !== ' ') return;
  box.setAttribute('aria-label', box.textContent.replace(/\s+/g, ' ').trim());
  el.textContent = `${text.slice(0, end).trimEnd()}…`;
}

// Down to where the list is covered: by the top of an account and by the heading that stays in sight.
const HEADING = 25.7; // points of it, as in app.css
const coverOf = ({ el }) => (el.querySelector('.top') ?? el.querySelector('.head')).getBoundingClientRect().bottom + HEADING;

// The top of an account goes up with the list until only its tabs are left; its amount is then under the title. view.el has --up, 0 to 1.
const UP = 169 / 3; // points, as in app.css
const markUp = ({ el }) => el.style.setProperty('--up', Math.min(1, Math.max(0, el.querySelector('.scroll').scrollTop / UP)));
const toTop = ({ el }) => { const scroller = el.querySelector('.scroll'); scroller.scrollTop = el.querySelector('.top') ? Math.min(scroller.scrollTop, UP) : 0; };

// Puts the list into .rows, by the search of this screen, newest first.
// view.opened is the movement that lies open. view.folds has, by id, each one that is open or on its way: { fold, sizes }.
function drawRows(view) {
  view.clear?.();
  const entries = view.id ? entriesOf(M.findAccount(store.state, view.id)) : allEntries().slice(-CHANGES);
  const found = view.query ? V.filterEntries(entries, view.query) : entries;
  const host = view.el.querySelector('.rows'), items = [], at = new Map(), folds = new Map();
  let section = '';
  for (let i = found.length - 1; i >= 0; i--) {
    const e = found[i];
    if (V.sectionOf(e.date) !== section) {
      section = V.sectionOf(e.date);
      const title = V.sectionName(section);
      if (items.length) items[items.length - 1].last = true;
      items.push({ head: true, height: MONTH, html: () => `<h2 class="month">${title}</h2>` });
    }
    if (view.opened === e.id) folds.set(e.id, { fold: startFold(true), sizes: sizesOf(host, e) });
    const item = { e, height: folds.get(e.id)?.sizes.all ?? ROW, last: false, html: () => (folds.has(e.id) ? openHtml(e) : shutHtml(e, item.last)) };
    at.set(e.id, items.length);
    items.push(item);
  }
  if (items.length) items[items.length - 1].last = true;
  host.textContent = '';
  const scroller = view.el.querySelector('.scroll');
  const rows = showRows(scroller, host, items, (box, i) => { if (folds.has(items[i].e?.id)) dress(box, items[i], folds.get(items[i].e.id)); else cutName(box); });
  let frame = 0, back = null;
  view.clear = () => { rows.clear(); cancelAnimationFrame(frame); };

  function step(now) {
    frame = 0;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, heights = {};
    let moving = false;
    for (const [id, it] of folds) {
      if (it.fold.p === 1 && it.fold.to === 1) continue; // lies open
      const i = at.get(id), item = items[i], there = stepFold(it.fold, now, still);
      heights[i] = there && !it.fold.to ? ROW : ROW + (it.sizes.all - ROW) * it.fold.p;
      if (!there) moving = true;
      if (there && !it.fold.to) folds.delete(id);
      const box = rows.box(i);
      if (box) { if (folds.has(id)) dress(box, item, it); else undress(box, item); }
    }
    if (Object.keys(heights).length) rows.resize(heights);
    if (back) {
      const { it, top, from } = back, scroll = top - scrollBack(back.edge, (from - it.fold.p) * (it.sizes.all - ROW));
      if (scroll !== top && it.fold.to === 0) scroller.scrollTop = scroll;
      if (!moving) back = null;
    }
    if (moving) frame = requestAnimationFrame(step);
  }
  // One movement at a time lies open: the one before shuts while this one opens. A tap halfway turns it round.
  view.fold = (id) => {
    const open = view.opened !== id, before = open && folds.get(view.opened);
    back = null;
    if (before) {
      turnFold(before.fold, false);
      back = { it: before, from: before.fold.p, top: scroller.scrollTop, edge: host.getBoundingClientRect().top + rows.top(at.get(view.opened)) - coverOf(view) };
    }
    view.opened = open ? id : null;
    if (!folds.has(id)) folds.set(id, { fold: startFold(false), sizes: sizesOf(host, items[at.get(id)].e) });
    turnFold(folds.get(id).fold, open);
    cancelAnimationFrame(frame);
    step(performance.now());
  };
}

// A row that is open or on its way. Its button stays the same one all along, so that the focus stays too.
function dress(box, { e }, { fold, sizes }) {
  const el = box.firstElementChild, button = el.querySelector('.mv'), name = button.querySelector('.what'), moving = fold.p !== 1 || fold.to !== 1;
  if (!el.classList.contains('opened') || !el.querySelector('.drawer')) {
    el.classList.add('opened');
    box.removeAttribute('aria-label');
    el.insertAdjacentHTML('beforeend', drawerHtml(e));
    name.textContent = openTitle(e);
  }
  button.setAttribute('aria-expanded', fold.to === 1);
  el.querySelector('.drawer').inert = fold.to === 0;
  el.classList.toggle('moving', moving);
  let cut = button.querySelector('.cut');
  if (!moving) { cut?.remove(); button.classList.remove('last'); el.removeAttribute('style'); return; }
  // While it moves, what the cut off name has beyond the first line of the whole one goes away.
  if (!cut && sizes.cut !== null) {
    cut = Object.assign(document.createElement('span'), { className: 'cut', textContent: sizes.cut, ariaHidden: 'true' });
    name.after(cut);
  }
  for (const [key, value] of [['--p', fold.p], ['--name', `${sizes.name}px`], ['--first', `${sizes.first}px`], ['--drawer', `${sizes.drawer}px`]]) el.style.setProperty(key, value);
}
function undress(box, { e, last }) {
  const el = box.firstElementChild, button = el.querySelector('.mv');
  el.className = 'fold';
  el.removeAttribute('style');
  el.querySelector('.drawer')?.remove();
  button.querySelector('.cut')?.remove();
  button.className = last ? 'mv last' : 'mv';
  button.setAttribute('aria-expanded', false);
  button.querySelector('.what').textContent = V.entryTitle(e);
  cutName(box);
}

const searchHtml = (view) => `<div class="search"><label>${ICON.search}<input type="search" name="search" placeholder="Search" aria-label="Search movements" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(view.query)}"></label>
  <button data-do="search">Cancel</button></div>`;

const PARTS = { past: 'Past', future: 'Future', detail: 'Detail', goal: 'Goal' };

function accountBody(view, account) {
  if (view.part === 'past') return '<div class="rows" role="list"></div>';
  if (view.part === 'future') return emptyHtml('You have no payments scheduled over the next fortnight'); // nothing here has a date ahead
  if (view.part === 'detail') return detailHtml(account, { esc, money });
  return goalHtml(store.state.goals.filter((g) => g.accountId === account.id), account, { esc, money });
}

const CANNOT = 'Bal can’t do this. Use your bank’s app.';
const lineHtml = (act, title, icon = '', end = ICON.chevron) => `<li><button type="button" class="row" data-do="${act}">${icon}<span class="grow">${title}</span>${end}</button></li>`;

// The bank's own rows. Those that Bal has no answer to say so.
function moreView() {
  const out = ICON.out.replace('class="i"', 'class="i out"');
  return `<ul class="lines">${lineHtml('changes', 'Messages', ICON.messages)}${lineHtml('cannot', 'Apply &amp; Open', ICON.apply)}${lineHtml('personal', 'Personal Details', ICON.payees)}${lineHtml('settings', 'Settings', ICON.settings)}${lineHtml('cannot', 'Calculators', ICON.calculators)}</ul>
    <ul class="lines">${lineHtml('cannot', 'Help', '', out)}${lineHtml('cannot', 'Contact Us')}${lineHtml('cannot', 'Find a Branch or ATM')}${['Rates and Fees', 'Terms and Conditions', 'Privacy Policy'].map((name) => lineHtml('cannot', name, '', out)).join('')}</ul>`;
}

// What Bal itself needs, in lines like those of More.
function settingsView() {
  const s = settings();
  const source = !link.secret ? 'By hand' : link.checkedAt ? `Your database, checked ${when(link.checkedAt)}` : 'Your database, not checked yet';
  const version = updateLine || `Version ${VERSION.slice(0, 7)}${(keptPicture() || keptPicture('launch')) && !readyPictures() ? ', icon not ready yet' : ''}`;
  const notice = store.notice || (store.saved ? '' : 'Storage is blocked here: nothing is kept when Bal closes.');
  const group = (...rows) => `<ul class="lines">${rows.join('')}</ul>`;
  return group(rowHtml('hide-amounts', 'Hide amounts', '', '<span class="switch"></span>', ` role="switch" aria-checked="${s.hideAmounts}"`), ...(link.secret ? [] : [rowHtml('add', 'Add an account')]))
    + group(rowHtml('export', 'Export'), rowHtml('import', 'Import'), rowHtml('link', 'Data source', source))
    + (SINGLE ? '' : group(rowHtml('update', 'Check for updates', version)))
    + (notice ? group(`<li><div class="row"><span>${esc(notice)}</span></div></li>`) : '');
}
// With a link the initials come from the database, so they can't be changed here.
const personalView = () => `<ul class="lines">${link.secret ? factHtml('Initials', esc(settings().initials)) : rowHtml('initials', 'Initials', '', `<span class="end">${esc(settings().initials)}</span>`)}</ul>`;

const PAY = [['transfer', 'moves', 'Transfer money', 'between your accounts'], ['pay', 'payment', 'Make a payment', 'to a person or business'], ['future', 'future', 'Future payments', 'None in the next 7 days'],
  ['tax', 'tax', 'Pay tax', 'to Inland Revenue'], ['payees', 'payees', 'Manage payees', 'People you pay often'], ['debits', 'debits', 'Direct debits', 'Payments to businesses']];
const payView = () => `<ul class="grid">${PAY.map(([name, icon, title, small]) => `<li><button data-do="go" data-id="${name}">${ICON[icon]}${title}<small>${small}</small></button></li>`).join('')}</ul>`;

const tools = { esc, money, avail };
const payees = (view) => payeeGroups(store.state.payees, view.find);
const seen = (id) => M.visibleAccounts(store.state).find((a) => a.id === id);
const FULL = ['transfer', 'pay', 'tax']; // these lie over the tab bar too

const nameOfLinked = (id) => store.state.accounts.find((a) => a.sourceId === id)?.name ?? null;

// ---- Drawing a screen ----

const CHANGES = 50;
const TITLES = { ...TABS, changes: 'Latest changes', settings: 'Settings', personal: 'Personal Details', transfer: 'Transfer', pay: 'Pay', tax: 'Pay Tax', future: 'Future Payments', debits: 'Direct Debits', payees: 'Payees' };
const SCREENS = { accounts: accountsView, changes: () => '<div class="rows" role="list"></div>', moves: payView, cards: () => cardsHtml(store.state.cards, esc), more: moreView, settings: settingsView, personal: personalView,
  transfer: (view) => transferHtml(seen(view.from), seen(view.to), tools), pay: (view) => payHtml(seen(view.from), tools), tax: taxHtml, future: futureHtml, debits: debitsHtml, payees: (view) => payeesHtml(payees(view), esc) };
const big = (view) => Object.hasOwn(TABS, view.name);

function barHtml(view, title, small = '') {
  const button = (act, name, icon, more = '') => `<button class="round${more}" data-do="${act}" aria-label="${name}">${icon}</button>`;
  if (!big(view)) {
    return `<header class="bar small">${button('back', 'Back', ICON.back, ' back')}<h1 tabindex="-1">${esc(title)}</h1>${small}<div class="actions">
      ${view.name === 'account' ? `${view.part === 'past' ? button('search', 'Search', ICON.search) : view.part === 'detail' ? button('cannot', 'Share', ICON.share) : ''}<button class="round" data-do="menu" data-id="${esc(view.id)}" aria-label="Options">${ICON.more}</button>` : view.name === 'payees' ? '<button class="word" data-do="cannot">Add</button>' : ''}</div></header>`;
  }
  const actions = `${view.name === 'accounts' ? button('arrange', 'Arrange accounts', ICON.squares) + button('changes', 'Latest changes', ICON.bell) : ''}<button class="round initials" data-do="tab" data-id="more" aria-label="More">${esc(settings().initials) || ICON.person}</button>`;
  return `<header class="bar big"><div class="actions">${actions}</div><h1 tabindex="-1">${esc(title)}</h1></header>`;
}

function draw(view) {
  view.clear?.();
  view.clear = null;
  const account = view.name === 'account' && M.findAccount(store.state, view.id);
  const card = view.name === 'card' && store.state.cards.find((c) => c.id === view.id);
  if ((view.name === 'account' && !account) || (view.name === 'card' && !card)) { queueMicrotask(() => { if (stack.views().includes(view)) stack.drop(view); }); return; }
  const scroller = view.el.querySelector('.scroll');
  const kept = scroller?.scrollTop ?? view.scroll ?? 0;
  const title = (account || card)?.name ?? TITLES[view.name];
  const under = view.name === 'future' ? monthHtml(new Date()) : view.name === 'payees' ? payeeTop(view.find ?? '', esc) : view.name === 'account' ? `<div class="under"><p class="sum"><small>AVAIL:</small> <b>${money(account.available, account.currency)}</b></p><p class="sum2">BAL: ${money(account.balance, account.currency)}</p>${segHtml('part', PARTS, view.part, 'What to show')}</div>` : '';
  const body = account ? accountBody(view, account) : card ? cardHtml(card, esc, nameOfLinked) : SCREENS[view.name](view);
  const padded = view.name === 'accounts' ? ' pad' : '';
  const search = view.query === null || view.query === undefined ? '' : searchHtml(view);
  const html = account ? barHtml(view, title, `<p class="small-sum" aria-hidden="true">AVAIL: ${money(account.available, account.currency)}</p>`) : `${barHtml(view, title)}${under}${search}`;
  if (!scroller) {
    view.el.innerHTML = `<div class="head"></div><div class="scroll">${account ? '<div class="top"></div>' : ''}<div class="pull" aria-hidden="true">${SPINNER}</div>${big(view) ? `<div class="large-title" aria-hidden="true"><p>${esc(title)}</p></div>` : ''}<div class="view"></div></div>`;
    view.el.classList.add(`v-${view.name}`);
    if (FULL.includes(view.name)) view.el.classList.add('full');
    if (view.name === 'payees') bindIndex(view);
    bindPull(view);
    if (account) view.el.querySelector('.scroll').addEventListener('scroll', () => markUp(view), { passive: true });
  }
  view.el.querySelector('.head').innerHTML = html;
  if (account) {
    view.el.querySelector('.top').innerHTML = under + search;
    view.el.classList.toggle('searching', Boolean(search));
  }
  const inside = view.el.querySelector('.view');
  inside.className = `view${padded}`;
  inside.innerHTML = body;
  if (view.name === 'payees') view.el.querySelector('.index').innerHTML = indexHtml(payees(view), esc);
  if (inside.querySelector('.rows')) drawRows(view);
  view.el.querySelector('.scroll').scrollTop = kept;
  if (account) markUp(view);
  view.scroll = null;
}

const stack = createStack($('#screens'), {
  tabs: Object.keys(TABS), draw, leave: (view) => view.clear?.(), blocked: () => sheet.open, settled: (view) => { $('#tabs').inert = FULL.includes(view.name); },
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
// Saves and redraws after every change to the data. Says something only when a change by hand isn't kept.
function commit({ byHand = true } = {}) {
  store.save();
  render();
  if (byHand && !store.saved) toast('Not kept: storage is blocked here.');
}

// Only for a tap or a pull that came to nothing.
let toastTimer;
function toast(text, stays = false) {
  const el = $('#toast');
  // A modal sheet covers the page, so the message goes inside it while one is open.
  (slider.isOpen ? sheet : document.body).append(el);
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  if (!stays) toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// ---- Sheets ----

const sheet = $('#sheet');
const slider = createSheet(sheet);
let onSubmit = null;

function openSheet(title, body, submit = null) {
  onSubmit = submit;
  if (sheet.contains($('#toast'))) document.body.append($('#toast'));
  sheet.className = '';
  sheet.innerHTML = `<form novalidate><div class="sheet-top"><h2 id="sheet-title" tabindex="-1">${esc(title)}</h2><button type="button" data-do="close">Close</button></div>${body}</form>`;
  slider.open();
  sheet.scrollTop = 0;
  $('#sheet-title').focus({ preventScroll: true });
}
function closeSheet() {
  if (sheet.contains($('#toast'))) document.body.append($('#toast'));
  slider.close();
}
// The accounts to choose from, on a sheet of its own look.
function pick(side) {
  const view = stack.top();
  openSheet(side === 'from' ? 'From' : 'To', pickerHtml(M.visibleAccounts(store.state).filter((a) => side === 'from' || a.id !== view.from), tools));
  sheet.className = 'pick';
  Object.assign(sheet.querySelector('[data-do=close]'), { innerHTML: ICON.cross, ariaLabel: 'Close' });
  picking = side;
}
let picking = null;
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
  openSheet(M.findAccount(store.state, id).name, `<ul class="list">${rowHtml('edit', link.secret ? 'Change picture' : 'Edit', '', '', ` data-id="${esc(id)}"`)}${rowHtml('hide', 'Hide', '', '', ` data-id="${esc(id)}"`)}</ul>`);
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

function goalSheet(id) {
  const account = M.findAccount(store.state, stack.top().id), goal = store.state.goals.find((g) => g.id === id);
  openSheet(goal ? 'Edit goal' : 'Add a goal', `<label class="field"><span>Name</span><input name="name" maxlength="40" autocomplete="off" value="${esc(goal?.name ?? '')}"></label>${moneyField('target', 'Amount', goal?.target ?? null, false)}
    ${ERROR}<button class="main">Save</button>${goal ? `<button type="button" class="danger" data-do="delete-goal" data-id="${esc(id)}">Delete goal</button>` : ''}`, (form) => {
    const target = readMoney('target'), name = form.get('name').trim();
    if (!name) return fail('Give the goal a name.');
    if (!(target > 0)) return fail('Enter an amount above zero.');
    if (goal) Object.assign(goal, { name, target });
    else store.state.goals.push({ id: M.newId(), accountId: account.id, name, target });
    closeSheet();
    commit();
  });
}

function initialsSheet() {
  openSheet('Your initials', `<label class="field"><span>Initials</span><input name="initials" maxlength="3" autocomplete="off" autocapitalize="characters" value="${esc(settings().initials)}"></label><button class="main">Save</button>`, (form) => {
    settings().initials = form.get('initials').trim().toUpperCase();
    closeSheet();
    commit();
  });
}

function linkSheet() {
  if (SINGLE) return openSheet('Data source', '<p>By hand</p>');
  if (link.secret) {
    return openSheet('Data source', `      <button type="button" class="main" data-do="refresh-now">Refresh now</button><button type="button" class="danger" data-do="disconnect">Disconnect</button>`);
  }
  openSheet('Private link', `<label class="field"><span>Link</span><input name="link" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://…"></label>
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
    const mark = snapshots.findLast((s) => s.launch !== undefined)?.launch;
    if (mark !== undefined && keepIcon(mark, 'launch')) keepMark().catch(() => {});
    findAddress(vault).then((found) => { if (secret === link.secret) { if (found) reloadForIcon(); else sayReady(); } });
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
    if (!refreshing) endStart();
  }
}

// Safari collects a page's icons while it loads. So after the first fetch of a picture the page loads once more, with it.
// An icon that is already on the Home Screen never changes: it has to be added again.
const atLoad = SINGLE ? '' : readyPictures()?.join();
let said = false;
// In Safari, before Bal is added: iOS takes the pictures at that moment, from the links as they were when the page loaded. So this is
// said only once the newest pictures have been asked for and every one of them was linked to from the start.
function sayReady() {
  const ready = readyPictures();
  if (STANDALONE || said || !ready || ready.join() !== atLoad) return;
  said = true;
  toast(ready.length > 1 ? 'Your own icon and launch picture are ready. You can add Bal now.' : `Your own ${ready[0] === 'icon' ? 'icon' : 'launch picture'} is ready. You can add Bal now.`, true);
}
async function reloadForIcon() {
  if (STANDALONE) return;
  while (sheet.open) await new Promise((done) => setTimeout(done, 300));
  location.reload();
}

function connect(secret) {
  if (!link.connect(secret)) return;
  keepIcon(null);
  keepIcon(null, 'launch');
  prepareIcon(link, STANDALONE);
  render();
  refresh();
}

// ---- Updates ----

let touching = false, lastMove = 0, updateNow = false;
for (const type of ['touchstart', 'touchend', 'touchcancel']) addEventListener(type, (event) => { touching = event.touches.length > 0; lastMove = Date.now(); }, { passive: true, capture: true });
addEventListener('scroll', () => { lastMove = Date.now(); }, { passive: true, capture: true });

const updates = SINGLE ? null : startUpdates({
  // A reload shows the start screen again, so it waits until Bal is in the background, unless it was asked for. The next start has the new version anyway.
  isBusy: () => sheet.open || refreshing || (!document.hidden && (!updateNow || touching || Date.now() - lastMove < 600))
    || [...document.querySelectorAll('input:not([type=radio])')].some((input) => input.value || input === document.activeElement),
  getPlace: () => ({
    tab: stack.tab,
    stacks: Object.fromEntries(Object.entries(stack.all()).map(([name, views]) => [name, views.map(({ name: screen, id, part, from, to, el }) => ({ name: screen, id, part, from, to, scroll: el.querySelector('.scroll')?.scrollTop ?? 0 }))])),
  }),
});

const ANSWERS = { newest: 'Newest version', new: 'New version, opening…', incomplete: 'New version, not complete yet', unreachable: 'No connection', unsupported: 'Load the page again to update' };
let updateLine = '';
async function checkForUpdate() {
  updateNow = true;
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
  if (!['accounts', 'cards', 'account'].includes(view.name)) return;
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

// ---- The letters beside the payees: a tap or a finger going along them ----

const toLetter = (view, letter) => {
  const scroller = view.el.querySelector('.scroll'), head = [...scroller.querySelectorAll('.letter')].find((h) => h.dataset.letter === letter);
  if (head) scroller.scrollTop += head.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
};
function bindIndex(view) {
  const index = Object.assign(document.createElement('div'), { className: 'index' });
  index.addEventListener('touchmove', (event) => {
    event.preventDefault();
    const { clientY } = event.touches[0];
    const letter = [...index.children].find((b) => clientY < b.getBoundingClientRect().bottom) ?? index.lastElementChild;
    if (letter) toLetter(view, letter.dataset.id);
  }, { passive: false });
  view.el.append(index);
}

// ---- Taps ----

const ACTIONS = {
  tab: selectTab,
  back: () => stack.back(),
  detail: (id) => open({ name: 'account', id, part: 'past' }),
  changes: () => open({ name: 'changes' }),
  settings: () => open({ name: 'settings' }),
  personal: () => open({ name: 'personal' }),
  card: (id) => open({ name: 'card', id }),
  cannot: () => toast(CANNOT),
  go: (name) => open({ name }),
  from: () => pick('from'),
  to: () => pick('to'),
  picked: (id) => {
    const view = stack.top();
    view[picking] = id;
    if (view.to === view.from) view.to = null;
    closeSheet();
    draw(view);
  },
  letter: (letter) => toLetter(stack.top(), letter),
  part: (id, button) => {
    const view = stack.top();
    if (view.part === id) return;
    Object.assign(view, { part: id, query: null, opened: null });
    chooseSeg(button);
    toTop(view);
    const seg = button.parentElement;
    draw(view);
    // The control that was touched stays, so its thumb can slide.
    view.el.querySelector('.under .seg').replaceWith(seg);
  },
  search: () => {
    const view = stack.top();
    view.query = typeof view.query === 'string' ? null : '';
    draw(view);
    view.el.querySelector('[name=search]')?.focus({ preventScroll: true });
  },
  fold: (id) => stack.top().fold(id),
  copy: async (key) => {
    try { await navigator.clipboard.writeText(M.findAccount(store.state, stack.top().id).details[key]); } catch { toast('This couldn’t be copied.'); }
  },
  goal: (id) => goalSheet(id),
  'delete-goal': (id) => { store.state.goals = store.state.goals.filter((g) => g.id !== id); closeSheet(); commit(); },
  menu: menuSheet,
  add: () => accountSheet(null),
  edit: accountSheet,
  initials: initialsSheet,
  update: checkForUpdate,
  link: linkSheet,
  'refresh-now': () => { closeSheet(); refresh(); },
  disconnect: () => confirmSheet('Disconnect?', 'The amounts stay as they are now and you change them by hand. To connect again you need the private link.', 'Disconnect', () => {
    link.disconnect();
    keepIcon(null);
    keepIcon(null, 'launch');
    history.replaceState(null, '', location.pathname + location.search);
    prepareIcon(link, STANDALONE);
    commit();
  }),
  export: exportData,
  import: importData,
  close: closeSheet,
  'hide-amounts': () => { settings().hideAmounts = !settings().hideAmounts; commit(); },
  arrange: arrangeSheet,
  up: (id) => { M.moveAccount(store.state, id, -1); arranged('up', id); },
  down: (id) => { M.moveAccount(store.state, id, 1); arranged('down', id); },
  hide: (id) => { M.findAccount(store.state, id).hidden = true; closeSheet(); commit(); },
  'hide-here': (id) => { M.findAccount(store.state, id).hidden = true; arranged('show', id); },
  show: (id) => { M.findAccount(store.state, id).hidden = false; arranged('hide-here', id); },
  delete: (id) => confirmSheet('Delete account?', `${M.findAccount(store.state, id).name} and its history go from this device for good.`, 'Delete', () => { M.removeAccount(store.state, id); commit(); }),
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
  if (act === 'hide-amounts' && !document.contains(button)) document.querySelector(`[data-do="${act}"]`)?.focus({ preventScroll: true });
});
$('#screens').addEventListener('input', ({ target }) => {
  const view = stack.top();
  if (target.name === 'payee') {
    view.find = target.value;
    view.el.querySelector('.view').innerHTML = SCREENS.payees(view);
    view.el.querySelector('.index').innerHTML = indexHtml(payees(view), esc);
    view.el.querySelector('.scroll').scrollTop = 0;
    return;
  }
  if (target.name !== 'search' || typeof view.query !== 'string') return;
  view.query = target.value;
  toTop(view);
  drawRows(view);
});
$('#screens').addEventListener('keydown', (event) => { if (event.key === 'Enter' && ['search', 'payee'].includes(event.target.name)) event.target.blur(); });
sheet.addEventListener('submit', (event) => {
  event.preventDefault();
  onSubmit?.(new FormData(event.target));
});
addEventListener('storage', () => { try { store.reload(); render(); } catch { /* another tab wrote something unreadable: keep what we have */ } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!sheet.open) render(); refresh({ quiet: true }); } }); // "today" may have become "yesterday"
// At midnight today becomes yesterday, also while the app stays open.
(function atMidnight() {
  const now = new Date();
  setTimeout(() => { render(); atMidnight(); }, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1) - now);
})();
fitScreen(STANDALONE);
startScreen();
const place = SINGLE ? null : takePlace();
startCover(Boolean(place));
for (const [name, views] of Object.entries(place?.stacks ?? {})) {
  if (!Object.hasOwn(TABS, name)) continue;
  stack.all()[name][0].scroll = views[0]?.scroll;
  for (const view of views.slice(1)) if (['account', 'card'].includes(view.name) || (Object.hasOwn(SCREENS, view.name) && !Object.hasOwn(TABS, view.name))) stack.add(view, name);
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
if (store.state.accounts.length || !refreshing) endStart();
if (!SINGLE) {
  navigator.storage?.persist?.().catch(() => {});
}
