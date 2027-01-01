// The owner's own picture for the Home Screen. iOS fetches a touch icon outside the page, so it needs a real address: a
// function in the owner's database that gives this one picture (db/002_bal_icon.sql). Its token comes from the private
// link's secret but opens nothing else. Only an app with the private link knows the address; the page itself has a plain dark square.
// The picture itself also comes encrypted with the amounts, which tells the app that there is one.
import { DATABASE } from './config.js';

const KEY = 'bal.icon', ADDRESS = 'bal.icon-address';

export const isIcon = (value) => typeof value === 'string' && value.length <= 44000 && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]{100,}={0,2}$/.test(value);
export const iconAddress = (token) => `${DATABASE.icon}?p_token=${token}&apikey=${DATABASE.key}`;

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
export function keptPicture() { const value = read(KEY); return isIcon(value) ? value : null; }
export function keptAddress() { const value = read(ADDRESS); return value?.startsWith(`${DATABASE.icon}?`) ? value : null; }

// Runs before the page's load event, when WebKit collects the icons. One link only, so nothing else can be preferred.
export function showIcon() {
  for (const old of document.querySelectorAll('link[rel=apple-touch-icon]')) old.remove();
  document.head.append(Object.assign(document.createElement('link'), { rel: 'apple-touch-icon', sizes: '180x180', href: keptAddress() ?? 'icons/plain-180.png' }));
}

// icon: the picture that came with the amounts, or null for none. Returns whether it is another one than before.
export function keepIcon(icon) {
  if (icon === keptPicture()) return false;
  try {
    localStorage.removeItem(ADDRESS);
    if (icon) localStorage.setItem(KEY, icon); else localStorage.removeItem(KEY);
  } catch { return false; }
  showIcon();
  return true;
}

// Whether the address gives a picture of the right size. The answer is kept for a minute at most (Cache-Control).
export const givesPicture = (address) => new Promise((done) => {
  const image = new Image();
  image.onload = () => done(image.naturalWidth === 180 && image.naturalHeight === 180);
  image.onerror = () => done(false);
  setTimeout(() => done(false), 15000);
  image.src = address; // as it is: the database takes every parameter for an argument and refuses unknown ones
});

// Once there is a picture: finds its address, and keeps it only when it works. Returns whether it is new.
export async function findAddress(vault) {
  if (!keptPicture() || keptAddress()) return false;
  const address = iconAddress((await vault.icon()).token);
  if (!await givesPicture(address) || !keptPicture()) return false;
  try { localStorage.setItem(ADDRESS, address); } catch { return false; }
  showIcon();
  return true;
}
