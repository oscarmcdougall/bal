// The cards: the list and one card's page, as the owner's screenshots show them. They only show. Nothing here can block, change, order or
// pay, and it must never look as if it did: everything that would is answered with "Bal can't do this" (the action "cannot").
import { cardSvg, ICON } from './art.js';

const DOTS = '<span aria-hidden="true">••••</span>';
const ends = (card) => `aria-label="ends in ${card.digits}"`;

// esc: makes a text safe for HTML. More rows follow the owner's cards.
export function cardsHtml(cards, esc) {
  const own = cards.map((c) => `<li><button class="bank-card" data-do="card" data-id="${esc(c.id)}"><span class="art">${cardSvg(c.kind)}</span>
    <span class="text"><b>${esc(c.name)}</b><span ${ends(c)}>${DOTS} ${c.digits}</span><small>Expires ${c.expires}</small></span>${ICON.chevron}</button>
    ${c.wallet ? `<p class="wallet">${ICON.tick}${esc(c.wallet)}</p>` : ''}</li>`);
  const more = ['Order new Everyday Card', 'Apply for a Credit Card'].map((text) => `<li><button class="bank-card" data-do="cannot"><span class="art">${ICON.plus}</span><span class="text"><b>${text}</b></span>${ICON.chevron}</button></li>`);
  return `<ul class="bank-cards">${own.join('')}${more.join('')}</ul>`;
}

// accountName(id) gives the name of a linked account, or null.
export function cardHtml(card, esc, accountName) {
  const number = `<text x="17.6" y="196.4" font-family="-apple-system, system-ui, sans-serif" font-size="17" fill="#fff"><tspan>•••• ${card.digits}</tspan><tspan x="103.6">${card.expires}</tspan></text>`;
  const row = (icon, title, small = '', end = ICON.chevron) => `<li><button class="row" data-do="cannot">${icon}<span class="grow">${title}${small && `<small>${small}</small>`}</span>${end}</button></li>`;
  const links = card.links.map(({ label, account }) => `<li><button class="row" data-do="cannot"><span class="grow">${esc(label)}</span><span class="end">${esc(account && accountName(account) || 'None')}</span>${ICON.chevron}</button></li>`);
  return `<div class="card-page"><div class="art large" role="img" aria-label="${esc(card.name)}, ends in ${card.digits}, expires ${card.expires}">${cardSvg(card.kind, number)}</div>
    <h2>Card security</h2><ul class="block">${row(ICON.block, 'Block this card', 'Put a temporary block on this card', '<span class="switch"></span>')}${row(ICON.pin, 'Change PIN', 'Set a new PIN')}</ul>
    <h2>Manage card</h2><ul class="block">${row(ICON.cards, 'Replace this card', 'Replace a lost, stolen or damaged card')}${row(ICON.bin, 'Cancel this card')}</ul>
    <p>If you have lost your card or believe it has been stolen, you can block, replace or cancel it by selecting an option above. If unauthorised transactions have been made please <button data-do="cannot">contact us</button>.</p>
    ${links.length ? `<h2>Linked accounts</h2><ul class="block plain">${links.join('')}</ul>` : ''}</div>`;
}
