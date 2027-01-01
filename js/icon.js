// The owner's own picture for the Home Screen. iOS fetches a touch icon outside the page, so it needs a real address: a
// function in the owner's database that gives this one picture (db/002_bal_icon.sql). Its token comes from the private
// link's secret but opens nothing else. Only an app with the private link knows the address; the page itself has a plain dark square.
// The picture itself also comes encrypted with the amounts, which tells the app that there is one. The same goes for the launch picture,
// which iOS shows while Bal starts: a token of its own, and with the amounts comes the mark in it.
import { DATABASE } from './config.js';

const KINDS = {
  icon: { key: 'bal.icon', address: 'bal.icon-address', size: [180, 180], most: 44000 },
  launch: { key: 'bal.launch', address: 'bal.launch-address', size: [1179, 2556], most: 20000 },
};

const isPicture = (value, most) => typeof value === 'string' && value.length <= most && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]{100,}={0,2}$/.test(value);
export const isIcon = (value) => isPicture(value, KINDS.icon.most);
export const isMark = (value) => isPicture(value, KINDS.launch.most);
export const iconAddress = (token) => `${DATABASE.icon}?p_token=${token}&apikey=${DATABASE.key}`;

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
export function keptPicture(kind = 'icon') { const value = read(KINDS[kind].key); return isPicture(value, KINDS[kind].most) ? value : null; }
export function keptAddress(kind = 'icon') { const value = read(KINDS[kind].address); return value?.startsWith(`${DATABASE.icon}?`) ? value : null; }

// Runs before the page's load event, when WebKit collects the icons. One link of each, so nothing else can be preferred.
export function showIcon() {
  for (const old of document.querySelectorAll('link[rel=apple-touch-icon], link[rel=apple-touch-startup-image]')) old.remove();
  const add = (values) => document.head.append(Object.assign(document.createElement('link'), values));
  add({ rel: 'apple-touch-icon', sizes: '180x180', href: keptAddress() ?? 'icons/plain-180.png' });
  add({ rel: 'apple-touch-startup-image', media: '(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)', href: keptAddress('launch') ?? 'icons/launch-plain-1179x2556.png' });
}

// Which pictures of the owner's an added Bal would have now: 'icon', 'launch', both, or null while one of them has no address yet.
export function readyPictures() {
  const own = Object.keys(KINDS).filter((kind) => keptPicture(kind));
  return own.length && own.every((kind) => keptAddress(kind)) ? own : null;
}

// picture: what came with the amounts, or null for none. Returns whether it is another one than before.
export function keepIcon(picture, kind = 'icon') {
  if (picture === keptPicture(kind)) return false;
  const { key, address } = KINDS[kind];
  try {
    localStorage.removeItem(address);
    if (kind === 'launch') localStorage.removeItem('bal.mark'); // js/start.js
    if (picture) localStorage.setItem(key, picture); else localStorage.removeItem(key);
  } catch { return false; }
  showIcon();
  return true;
}

// Whether the address gives a picture of the right size. The answer is kept for a minute at most (Cache-Control).
export const givesPicture = (address, [width, height] = KINDS.icon.size) => new Promise((done) => {
  const image = new Image();
  image.onload = () => done(image.naturalWidth === width && image.naturalHeight === height);
  image.onerror = () => done(false);
  setTimeout(() => done(false), 15000);
  image.src = address; // as it is: the database takes every parameter for an argument and refuses unknown ones
});

// Once there is a picture: finds its address, and keeps it only when it works. Returns whether one is new.
export async function findAddress(vault) {
  let found = false;
  for (const [kind, { address: key, size }] of Object.entries(KINDS)) {
    const picture = keptPicture(kind);
    if (!picture || keptAddress(kind)) continue;
    const address = iconAddress((await vault.icon(kind)).token);
    if (!await givesPicture(address, size) || keptPicture(kind) !== picture) continue;
    try { localStorage.setItem(key, address); found = true; } catch { /* next time */ }
  }
  if (found) showIcon();
  return found;
}
