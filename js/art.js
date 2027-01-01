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
export const SPINNER = `<svg class="spinner" viewBox="0 0 35 35" aria-hidden="true">${[1, .72, .55, .4, .27, .27, .27, .27].map((o, i) => `<rect x="15" y="0" width="5" height="12.7" rx="2.5" opacity="${o}" transform="rotate(${45 - i * 45} 17.5 17.5)"/>`).join('')}</svg>`;

export const ICON = {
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
  chevron: icon('<path d="m9 5 7 7-7 7"/>', 18),
  bin: icon('<path d="M4.5 6.2V21.5H19.5V6.2M1.8 5.6H22.2M8 5.2V2.2H16V5.2M9.7 10.2V17.3M14.3 10.2V17.3"/>'),
  calendar: icon('<path d="M2.6 4.6H21.4V21.4H2.6zM2.6 10.2H21.4M7.6 1.4V7M16.4 1.4V7"/>'),
  into: icon('<path d="M12 2.4V15.6M6.6 10.4L12 15.8L17.4 10.4M2.6 15.2V21.4H21.4V15.2"/>'),
  outOf: icon('<path d="M12 16V2.8M6.6 8.2L12 2.8L17.4 8.2M2.6 15.2V21.4H21.4V15.2"/>'),
  eye: icon('<path d="M1.4 12C4 7.4 7.6 5.2 12 5.2S20 7.4 22.6 12C20 16.6 16.4 18.8 12 18.8S4 16.6 1.4 12z"/><circle cx="12" cy="12" r="3.1"/>'),
  camera: icon('<path d="M2 7H7.4L9.2 4.2H14.8L16.6 7H22V19.6H2z"/><circle cx="12" cy="13" r="3.6"/>', 13),
  refresh: icon('<path d="M20.5 12a8.5 8.5 0 1 1-2.5-6L21 9M21 3v6h-6"/>', 16),
};
