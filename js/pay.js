// What the tiles of Pay & Transfer open, as in the owner's screenshots. They only show: an account can be chosen, but no amount can be typed, nothing can be
// sent or paid, and no tax number is asked for. "Make transfer" and "Make payment" are off in every state; the rest is answered with "Bal can't do this" ("cannot").
import { CARDS, ICON, PAYEE, tileSvg } from './art.js';
import { emptyHtml } from './account.js';

const dash = (amount) => amount.replace(/^-/, '–'); // these screens write a minus so

// An account as its box and the pickers show it.
const linesHtml = (a, { esc, money, avail }) => `<span class="text"><span class="name">${esc(a.name)}</span><span class="avail">${dash(avail(a.available, a.currency))} <small>AVAIL</small></span><span class="bal">${dash(money(a.balance, a.currency))} BAL</span></span>`;
const boxHtml = (act, label, account, empty, tools, off = false) => `<div class="side${off ? ' off' : ''}"><p>${label}</p><button class="box" data-do="${act}" aria-label="${label}: ${account ? tools.esc(account.name) : empty[1]}"${off ? ' disabled' : ''}>${account ? `<span class="tile">${tileSvg(account.tile)}</span>${linesHtml(account, tools)}` : `${empty[0]}<span class="ask">${empty[1]}</span>`}</button></div>`;
const choose = [CARDS, 'Select an account'];
const two = (title, small) => `<button class="more" data-do="cannot"><span>${title}<small>${small}</small></span>${ICON.chevron}</button>`;
const amountHtml = '<div class="amount"><p>Amount</p><p class="zero">$0.00</p></div>';
const formHtml = (from, to, button) => `<div class="form${from.includes('class="tile"') ? ' chosen' : ''}"><div class="sides">${from}${to}</div>
  <div class="panel">${amountHtml}${two('Date &amp; Frequency', 'Today')}${two('Statement details', 'Optional')}</div></div><button class="make" disabled>${button}</button>`;

// from, to: accounts or undefined. tools: { esc, money, avail }.
export const transferHtml = (from, to, tools) => formHtml(boxHtml('from', 'From', from, choose, tools), boxHtml('to', 'To', to, choose, tools, !from), 'Make transfer');
export const payHtml = (from, tools) => formHtml(boxHtml('from', 'From', from, choose, tools), boxHtml('cannot', 'To', null, [PAYEE, 'Choose who to pay'], tools), 'Make payment');

export function taxHtml() {
  const line = (title, end, off = false) => `<li><button class="row" ${off ? 'disabled' : 'data-do="cannot"'}><span class="grow">${title}</span><span class="end">${end}</span>${off ? '' : ICON.chevron}</button></li>`;
  return `<div class="tax"><div class="side"><p>From</p><button class="box" data-do="cannot">${CARDS}<span class="ask">Select an account</span></button></div>
    <ul class="facts">${line('IRD Number', 'Required')}${line('Tax type', 'Select tax type')}</ul>
    <ul class="facts"><li>${amountHtml}</li>${line('Statement details', 'Optional')}${line('Date &amp; frequency', 'Optional', true)}</ul></div><button class="make" disabled>Make payment</button>`;
}

export const pickerHtml = (accounts, tools) => `<ul class="cards">${accounts.map((a) => `<li class="card"><button type="button" class="open" data-do="picked" data-id="${tools.esc(a.id)}"><span class="tile">${tileSvg(a.tile)}</span>${linesHtml(a, tools)}</button></li>`).join('')}</ul>`;

// Nothing in Bal has a date ahead, so there is nothing to look at in another month either.
export const monthHtml = (now) => `<button class="ahead" data-do="cannot"><span><b>${now.toLocaleDateString('en-NZ', { month: 'long', year: 'numeric' })}</b><br><b>$0.00</b> total to go out</span>${ICON.chevron}</button>`;
export const futureHtml = () => emptyHtml('You have no payments scheduled');
export const debitsHtml = () => emptyHtml('You have no direct debits');

// ---- Payees ----

const letterOf = (name) => { const first = name.trim().normalize('NFD')[0].toUpperCase(); return /\p{L}/u.test(first) ? first : '#'; };
// [[letter, payees]] of those with all the words in them, by name.
export function payeeGroups(payees, query = '') {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean), groups = new Map();
  for (const payee of payees.filter((p) => words.every((w) => `${p.name} ${p.line ?? ''}`.toLowerCase().includes(w))).sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))) {
    const letter = letterOf(payee.name);
    groups.set(letter, [...(groups.get(letter) ?? []), payee]);
  }
  return [...groups];
}
export const payeeTop = (query, esc) => `<div class="payee-top"><label>${ICON.search}<input type="search" name="payee" placeholder="Search payee" aria-label="Search payee" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(query)}"></label><button data-do="cannot">Sort by Name${ICON.fold}</button></div>`;
export const payeesHtml = (groups, esc) => groups.map(([letter, payees]) => `<h2 class="letter" data-letter="${esc(letter)}">${esc(letter)}</h2><ul class="payees">${payees.map((p) => `<li><button class="payee${p.line ? ' two' : ''}" data-do="cannot">${ICON.payees}<span>${esc(p.name)}${p.line ? `<small>${esc(p.line)}</small>` : ''}</span></button></li>`).join('')}</ul>`).join('');
export const indexHtml = (groups, esc) => groups.map(([letter]) => `<button data-do="letter" data-id="${esc(letter)}" aria-label="To ${esc(letter)}">${esc(letter)}</button>`).join('');
