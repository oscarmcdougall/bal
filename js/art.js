// The drawings: circles, quarters and bars in mint, deep green and soft pink. Tiles are 99.4 x 62.5.
const M = '#1AE480', G = '#268752', P = '#FFB3AC';
export const TILE_NAMES = { figure: 'Figure', lock: 'Padlock', coin: 'Coin', sprout: 'Sprout', house: 'House', island: 'Island', steps: 'Steps', moon: 'Moon' };

const TILE = {
  // Ring head, arms in a V, two legs running out of the tile.
  figure: `<circle cx="18.2" cy="12.2" r="6.8" fill="none" stroke="${M}" stroke-width="5.5"/><path d="M0 15.1 17.4 32.6H12.6Q9.8 32.6 8 30.8L0 22.8z" fill="${G}"/><path d="M18.2 32.6 40.7 9.8l3.9 3.9L27.7 30.6Q25.7 32.6 22.9 32.6z" fill="${M}"/><path d="M7.7 39.7h6.2V63H7.7z" fill="${P}"/><path d="M21.7 39.7h6.1V63h-6.1z" fill="${G}"/>`,
  // Padlock: shackle cut off by the top edge, body by the right and bottom.
  lock: `<path d="M60.8 10.6a13 13 0 0 1 26 0h-6.3a6.7 6.7 0 0 0-13.4 0z" fill="${G}"/><path d="M51.8 16.7 56.4 12Q57.8 10.6 60.6 10.6H100V56.7H93.7V16.7z" fill="${M}"/><path d="M51.8 16.7V56.5H93.7V63H45.8V25Q45.8 22.7 47.2 21.3z" fill="${G}"/><circle cx="72.8" cy="32.6" r="4.1" fill="${P}"/><path d="M69.7 33h6.1v11.6h-6.1z" fill="${P}"/>`,
  // A coin above a slot, its halves in two greens.
  coin: `<path d="M8 24a18 18 0 0 1 36 0z" fill="${M}"/><path d="M44 27a18 18 0 0 1-36 0z" fill="${G}"/><circle cx="26" cy="25.5" r="5" fill="#000"/><path d="M0 52h20v11H0z" fill="${P}"/><path d="M32 52h20v11H32z" fill="${M}"/>`,
  // Two quarter-circle leaves on a stem.
  sprout: `<path d="M23 31V31A23 23 0 0 0 0 8V31z" fill="${G}"/><path d="M29 24A22 22 0 0 1 51 2V24z" fill="${M}"/><path d="M23 31h6v32h-6z" fill="${M}"/><circle cx="40" cy="42" r="6" fill="${P}"/>`,
  // A half-moon roof over two walls and a door.
  house: `<path d="M0 27 27 0l27 27z" fill="${M}"/><path d="M6 31h12v32H6z" fill="${G}"/><path d="M36 31h12v32H36z" fill="${M}"/><path d="M22 63V46a5 5 0 0 1 10 0v17z" fill="${P}"/>`,
  // Sun going down behind a hill, water in front.
  island: `<circle cx="76" cy="20" r="12" fill="${P}"/><path d="M44 46a25 25 0 0 1 50 0z" fill="${G}"/><path d="M69 46a25 25 0 0 1 25-25V46z" fill="${M}"/><path d="M36 50h64v5H36z" fill="${M}"/><path d="M52 58h48v5H52z" fill="${G}"/>`,
  steps: `<path d="M52 47h12v16H52z" fill="${P}"/><path d="M68 31h12v32H68z" fill="${G}"/><path d="M84 15h16v48H84z" fill="${M}"/><circle cx="58" cy="36" r="5" fill="${M}"/>`,
  moon: `<path d="M74 6a25 25 0 1 0 0 50z" fill="${M}"/><path d="M78 6a25 25 0 0 1 0 50z" fill="${G}"/><circle cx="62" cy="31" r="6" fill="${P}"/>`,
};

export const tileSvg = (key) =>
  `<svg viewBox="0 0 99.4 62.5" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${TILE[key] ?? TILE.coin}</svg>`;

const icon = (body, size = 24) => `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
// Eight spokes; the brightest goes round clockwise and the ones behind it fade.
// The bands behind the start screen, measured in the owner's screenshot (738 x 1600): two shapes, and the same two turned round the middle.
const band = (id, stops, y1, y2) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y1}" y2="${y2}">${stops.map(([at, o]) => `<stop offset="${at}" stop-color="#1AE480" stop-opacity="${o}"/>`).join('')}</linearGradient>`;
const UPPER = 'M249.5 -400V0L243.5 677L440 480Q500 420 500 335L503 0V-400Z', SIDE = 'M-400 678L243.5 675L52 869Q-8 929 -93 929H-400Z', TURN = 'transform="rotate(180 369 799.7)"';
export const BANDS = `<svg class="bands" viewBox="0 0 738 1600" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${band('b1', [[0, .135], [1, .088]], 0, 677)}${band('b2', [[0, .174], [1, .128]], 677, 905)}${band('b3', [[0, .128], [1, .174]], 677, 905)}${band('b4', [[0, 0], [.35, .027], [1, .053]], 99.4, 677)}</defs>
  <path fill="url(#b1)" d="${UPPER}"/><path fill="url(#b2)" d="${SIDE}"/><path fill="url(#b3)" d="${SIDE}" ${TURN}/><path fill="url(#b4)" d="${UPPER}" ${TURN}/></svg>`;
export const SPINNER = `<svg class="spinner" viewBox="0 0 35 35" aria-hidden="true">${[1, .72, .55, .4, .27, .27, .27, .27].map((o, i) => `<rect x="15" y="0" width="5" height="12.7" rx="2.5" opacity="${o}" transform="rotate(${45 - i * 45} 17.5 17.5)"/>`).join('')}</svg>`;

const DOLLAR = '<path stroke-width="1.7" d="M14.7 9.5Q14.3 8 12.1 8T9.5 9.9Q9.5 11.4 12.1 11.9T14.8 13.9Q14.8 15.8 12.1 15.8T9.3 14.1M12.1 6.8V8M12.1 15.8V17"/>';

// An empty glass with a straw.
export const GLASS = `<svg width="76" height="88" viewBox="0 0 76 88" aria-hidden="true"><g fill="none" stroke="#fff"><path d="M4.9 20.3 9.8 79.5M47.2 20.3 42.1 79.5" stroke="#d0d0d0" stroke-width="1"/><path d="M4.9 19.8A21.1 6 0 0 1 47.2 19.8" stroke-width="1.5"/></g>
  <path d="M9.6 78.6V80.3C10.5 84 17 85.6 26 85.6S41.5 84 42.4 80.3V78.6C40.5 81.8 34 83.2 26 83.2S11.5 81.8 9.6 78.6z" fill="#fff"/><ellipse cx="26.4" cy="76.8" rx="12.9" ry="4.2" fill="#484848"/>
  <g fill="none" stroke-linejoin="round"><path d="M13.3 77.2 45.3 15.6Q51.2 3.4 60.6 8.9L70.7 15.9" stroke="${M}" stroke-width="4.5"/><path d="M13.9 76.1 45.3 15.6Q51.2 3.4 60.6 8.9L69.7 15.2" stroke="#000" stroke-width="2.5"/></g>
  <path d="M4.9 19.8A21.1 6 0 0 0 47.2 19.8" fill="none" stroke="#fff" stroke-width="1.2"/></svg>`;

// Two cards, and a building with a person; in quarters of a pixel of the screenshot, 7.51 to a point.
const WIN = [156, 210, 264].flatMap((x) => [125, 188, 251, 314].map((y) => `M${x} ${y}h28v36h-28z`)).join('');
export const CARDS = '<svg class="draw" width="76.4" height="58.5" viewBox="50 55.5 574 439" aria-hidden="true"><path d="M59.5 139H540V238H59.5z" fill="var(--band)"/><rect x="59.5" y="64.5" width="480" height="315" rx="52" fill="none" stroke="#fff" stroke-width="15"/><rect x="134.5" y="170" width="480" height="315" rx="52" fill="var(--box)" stroke="#fff" stroke-width="15"/><rect x="186" y="243" width="76" height="62" rx="11" fill="var(--mint)"/><path d="M186 380h82M284 380h82M381.5 380h82M479.5 380h82M186 425h181" stroke="#fff" stroke-width="16"/></svg>';
export const PAYEE = `<svg class="draw" width="66.6" height="60.1" viewBox="87 48 500 451" aria-hidden="true"><path d="${WIN}" fill="var(--band)"/><path d="M194 372h54v68h-54z" fill="var(--mint)"/><path d="M112 440V97L331 49V364L315 381V69L127 110V440H294V464H88V440z" fill="#fff"/>
  <g fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"><path d="M386 242V290C386 335 414 377 450 377S514 335 514 290V242M392 227C392 190 420 168 455 168M451 218C452 195 470 179 494 178M483 227C484 210 496 199 512 198M321 491V455C321 400 358 362 402 357M498 357C542 362 579 400 579 455V493"/><path d="M384 276C372 276 370 284 372 297S377 315 385 315M516 276C528 276 530 284 528 297S523 315 515 315" stroke-width="6"/></g>
  <path d="M346 480V455C346 420 368 393 400 385Q424 406 450 406T500 385C532 393 554 420 554 455V480" fill="none" stroke="var(--band)" stroke-width="6"/></svg>`;

export const ICON = {
  fold: icon('<path d="m5 8.5 7 7 7-7"/>', 24),
  cross: icon('<path d="M4 4 20 20M20 4 4 20"/>'),
  // Four squares, the first with a round corner and the last with its corner taken out; and a bell.
  squares: icon('<path d="M2.85 10H10V2.85H4.9Q2.85 2.85 2.85 4.9zM14 2.85H21.15V10H14zM2.85 14H10V21.15H2.85zM21.15 20.1V14H14V21.15H20.1"/>'),
  bell: icon('<path stroke-linejoin="round" d="M2.95 16.95H21.05C19.3 15.3 18.1 12.6 18.1 9V7.95A6.1 6.1 0 0 0 5.9 7.95V9C5.9 12.6 4.7 15.3 2.95 16.95z"/><path d="M9.7 20.2C10.2 21.5 11 22.1 12 22.1S13.8 21.5 14.3 20.2"/>'),
  up: icon('<path d="M12 21V4M5 11l7-7 7 7"/>', 20),
  down: icon('<path d="M12 3v17M5 13l7 7 7-7"/>', 20),
  // Tab icons, in points from the top left of their 24 pt box.
  accounts: icon('<path d="M20.6 21V8.9L11.6 1.85 3.4 8.3Q2.65 8.9 2.65 9.9V21.9H19.6M8.53 21.9v-10h6.07v10"/>'),
  moves: icon('<path d="M.4 5.9H21.7M16.96 1.16 21.7 5.9l-4.74 4.74M22.8 17.95H1.6M6.3 13.25 1.6 17.95l4.7 4.7"/>'),
  cards: icon('<path d="M23.08 19V3.9H2.6Q1.08 3.9 1.08 5.4V19.9H22.04M4.9 12h5.3"/>'),
  more: '<svg class="i dots" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="4" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="20" cy="12" r="2"/></svg>',
  cardDots: '<svg width="20" height="4.4" viewBox="0 0 20 4.4" aria-hidden="true"><circle cx="2.2" cy="2.2" r="2.1"/><circle cx="10" cy="2.2" r="2.1"/><circle cx="17.8" cy="2.2" r="2.1"/></svg>',
  person: icon('<circle cx="12" cy="8" r="4.5"/><path d="M3.5 21.5a8.5 8.5 0 0 1 17 0"/>'),
  back: icon('<path d="M22.2 12.35H3.6M11.1 4.85l-7.5 7.5 7.5 7.5"/>'),
  search: icon('<circle cx="9.5" cy="9" r="7"/><path d="m14.6 14 8 8"/>'),
  share: icon('<path d="M7.1 6.5 12.05 1.55 17 6.5M12.05 1.7V16M4.15 10.7V22H19M20.2 21V10.7"/>').replace('class="i"', 'class="i share"'),
  copy: icon('<path d="M15.2 6.3V1.9H4.2Q2.2 1.9 2.2 3.9V15.1H6.3M22.3 21V9H11.3Q9.3 9 9.3 11V21.9H21.2"/>'),
  camera: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="11" fill="#1AE480"/><path d="M5.3 6.3H7.2L8.4 5H13.1L14.3 6.3H16.7Q18.2 6.3 18.2 7.8V14.5Q18.2 16 16.7 16H5.3Q3.8 16 3.8 14.5V7.8Q3.8 6.3 5.3 6.3z" fill="#000"/><circle cx="10.9" cy="11.1" r="2.9" fill="none" stroke="#1AE480" stroke-width="1"/><circle cx="15.6" cy="8.8" r=".8" fill="#1AE480"/></svg>',
  chevron: icon('<path d="m9 5 7 7-7 7"/>', 18),
  // More
  messages: icon('<path d="M21.95 18.7V3.65H3.6Q1.75 3.65 1.75 5.5V19.85H20.7M2.2 5.2 11.85 12.7 21.9 5.2"/>'),
  apply: icon('<path d="M21.95 19.5V2.35H3.6Q1.75 2.35 1.75 4.2V20.65H20.7M6.5 11.65H16.8M11.65 6.6V16.7"/>'),
  payees: icon('<circle cx="11.8" cy="6.55" r="4"/><path d="M3.7 21.9V19.2Q3.7 14.75 8.2 14.75H19.75V21.9"/>'),
  settings: icon('<path d="M21.61 10.09A2 2 0 0 1 21.61 13.91A2 2 0 0 0 20.15 17.44A2 2 0 0 1 17.44 20.15A2 2 0 0 0 13.91 21.61A2 2 0 0 1 10.09 21.61A2 2 0 0 0 6.56 20.15A2 2 0 0 1 3.85 17.44A2 2 0 0 0 2.39 13.91A2 2 0 0 1 2.39 10.09A2 2 0 0 0 3.85 6.56A2 2 0 0 1 6.56 3.85A2 2 0 0 0 10.09 2.39A2 2 0 0 1 13.91 2.39A2 2 0 0 0 17.44 3.85A2 2 0 0 1 20.15 6.56A2 2 0 0 0 21.61 10.09z"/><circle cx="12" cy="12" r="2.9"/>'),
  calculators: icon('<path d="M21.95 20.5V1.15H3.6Q1.75 1.15 1.75 3V21.65H20.7M1.75 9.45H21.95M4.7 15.5H10.7M7.7 12.5V18.5M12.7 15.5H18.7"/>'),
  out: icon('<path d="M11.9 6.1H5Q3.05 6.1 3.05 8V21.15H16.8M17.95 20.1V11.9M9.9 14.2 20.9 3.2M13.8 3.05H20.85V9.9"/>'),
  // Pay & Transfer
  payment: icon('<path d="M23.05 19.8V3.05H3.1Q1.15 3.05 1.15 5V21.15H22"/>' + DOLLAR),
  tax: icon('<path d="M1.15 16V4.7Q1.15 2.75 3.1 2.75H23.05V19.6M22 20.85H8.1M1.5 22.8 5 18.9"/>' + DOLLAR + '<g fill="currentColor" stroke="none"><circle cx="1.2" cy="18.8" r="1.05"/><circle cx="5.1" cy="22.8" r="1.05"/></g>'),
  future: icon('<path d="M20.9 20.7V3.75H4.7Q2.8 3.75 2.8 5.6V21.75H19.85M2.8 9.8H20.9M7.75.7V6.8M15.65.7V6.8"/>'),
  debits: icon('<path d="M7.3 22V3.8Q7.3 1.9 9.2 1.9H17.1V22M7.3 12H3.3V22H20.3M17.1 8.8H21.1V20.9M10.2 5.7h4M10.2 9.8h4M10.2 13.8h4M10.2 17.8h4"/>'),
  // A card's page
  block: icon('<path d="M23 8.7V3.9H2.9Q1.08 3.9 1.08 5.7V19.9H12.1M5.3 11.7H10"/><circle cx="19.1" cy="15.8" r="3.9" fill="currentColor"/><path d="M16.3 15.8H21.9" stroke="var(--bar)" stroke-width="1.7"/>'),
  pin: icon('<path d="M23.08 19V3.9H2.9Q1.08 3.9 1.08 5.7V19.9H22.04"/><path d="M5.1 12.3h14" stroke-dasharray="2 1.85" stroke-width="1.9"/>'),
  bin: icon('<path d="M2.1 6.5H22.3M7.5 6.5V4.6Q7.5 2.5 9.6 2.5H17V6.5M19.1 21V6.5M5.1 6.5V22.3H17.9M10 10.8v7.6M14 10.8v7.6"/>'),
  tick: '<svg class="i" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M11 1.65A6.95 6.95 0 1 0 15.1 7.65M5.7 7.25 8 9.35 15 2.55"/></svg>',
  plus: '<svg class="i" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M0 9H18M9 0V18"/></svg>',
};

// The owner's cards, drawn: no name, mark or logo on them. kind: 'eftpos' (green) or 'debit' (grey, with a chip).
const LOOK = { eftpos: [M, '#2E8653', '#268752', 'EFTPOS', 48.5], debit: ['#2b2b2b', '#1b1b1b', '#202020', 'DEBIT', 35.5] };
export function cardSvg(kind, line = '') {
  const [bright, corner, band, word, wide] = LOOK[kind] ?? LOOK.debit;
  return `<svg viewBox="0 0 344.5 217.5" aria-hidden="true"><defs><linearGradient id="band-${kind}" gradientUnits="userSpaceOnUse" x1="0" y1="217.5" x2="0" y2="38"><stop stop-color="${band}" stop-opacity=".88"/><stop offset="1" stop-color="${band}" stop-opacity="0"/></linearGradient></defs>
    <rect width="344.5" height="217.5" fill="#000"/><path d="M-9.5 217.5 170 38H282.7L206.5 114.2H188L90 217.5z" fill="url(#band-${kind})"/>
    <path d="M55.8 217.5 133 140.3Q159 114.2 196 114.2H270.1L166.8 217.5z" fill="${bright}"/><path d="M270.1 114.2 373.4 217.5H166.8z" fill="#000"/><path d="M270.1 114.2H344.5V188.6z" fill="${corner}"/>
    ${kind === 'debit' ? '<rect x="40.3" y="77" width="45.7" height="34.8" rx="4" fill="#b9b9b9"/><path d="M40.3 88.6H56V100.2H40.3M56 77V111.8M71 77V88.6H86M71 111.8V100.2H86M71 88.6V100.2" fill="none" stroke="#7d7d7d" stroke-width="2"/>' : ''}
    <text x="63.1" y="35.2" text-anchor="middle" textLength="${wide}" font-family="Title, Futura, sans-serif" font-weight="500" font-size="13.5" fill="#fff">${word}</text>${line}</svg>`;
}
