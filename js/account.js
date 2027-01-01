// What an account shows besides its list: an opened movement, Detail, and the screens with nothing in them. As in the owner's screenshots; rows that
// Bal has no data for are left out. Nothing here can pay, close or send anything ("cannot").
import { GLASS, ICON, tileSvg } from './art.js';
import { asDate } from './moves.js';

export const emptyHtml = (text) => `<div class="empty">${GLASS}<p>${text}</p></div>`;

// "Sat, 26 September 2026"
export const longDay = (day) => { const date = asDate(day); return `${date.toLocaleDateString('en-NZ', { weekday: 'short' })}, ${date.toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric' })}`; };

// Under the line of an opened movement.
export function openedHtml(entry, title, esc) {
  const fact = (name, value) => `<p class="fact"><span>${name}</span><span>${value}</span></p>`;
  return `${fact('Date', longDay(entry.date))}${entry.their ? fact('Their account name', esc(entry.their)) : ''}
    ${/^transfer to /i.test(title) ? '<p class="again"><button data-do="cannot">Repeat transfer</button></p>' : ''}<p class="send"><button data-do="cannot" aria-label="Share">${ICON.share}</button></p>`;
}

export function detailHtml(account, { esc, money }) {
  const { owner, number, product, delivery } = account.details ?? {};
  const line = (name, value, end = '') => `<li><div class="row"><span class="grow">${name}</span><span class="end">${value}</span>${end}</div></li>`;
  const copied = (name, value, key) => `<li><div class="row two"><span class="grow">${name}<small>${esc(value)}</small></span><button class="copy" data-do="copy" data-id="${key}" aria-label="Copy ${name.toLowerCase()}">${ICON.copy}</button></div></li>`;
  return `<div class="picture"><span class="tile">${tileSvg(account.tile)}</span><button data-do="edit" data-id="${esc(account.id)}" aria-label="Change picture">${ICON.camera}</button></div>
    <ul class="facts">${line('Account name', esc(account.name))}${owner ? copied('Account owner', owner, 'owner') : ''}${number ? copied('Account number', number, 'number') : ''}
      ${product ? line('Product type', esc(product)) : ''}${line('Balance', money(account.balance, account.currency))}${line('Available funds', money(account.available, account.currency))}
      ${delivery ? `<li><button class="row" data-do="cannot"><span class="grow">Statement delivery</span><span class="end">${esc(delivery)}</span>${ICON.chevron}</button></li>` : ''}</ul>
    <ul class="facts close"><li><button class="row" data-do="cannot"><span class="grow">Close Account</span>${ICON.chevron}</button></li></ul>`;
}

// A goal that is set has no screenshot: a line as the movements have.
export function goalHtml(goals, account, { esc, money }) {
  if (goals.length) return `<ul class="list">${goals.map((g) => `<li><button class="row" data-do="goal" data-id="${esc(g.id)}"><span class="grow">${esc(g.name)}</span><span>${money(g.target, account.currency)}</span></button></li>`).join('')}</ul>`;
  return '<div class="aim"><p>Aiming for something?</p><p>Set yourself a goal and keep track of your savings progress.</p><button data-do="goal">Add a goal</button></div>';
}
