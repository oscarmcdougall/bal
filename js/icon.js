// The owner's own picture for the Home Screen. It comes encrypted with the amounts, so it exists only on a phone that has
// the private link; the public file icons/own.png is Bal's normal icon.
// iOS up to 18 takes touch icons from http(s) addresses only, so the service worker answers icons/own.png with the
// picture. Safari 26 and later also takes a data: address. Both links are there; the larger size is preferred.
const KEY = 'bal.icon';
const CACHE = 'own-icon'; // also in sw.js
const FILE = 'icons/own.png';

export const isIcon = (value) => typeof value === 'string' && value.length <= 44000 && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]{100,}={0,2}$/.test(value);

function kept() {
  try { const value = localStorage.getItem(KEY); return isIcon(value) ? value : null; } catch { return null; }
}

// Runs before the page's load event: that is when WebKit collects the icons.
export function showIcon() {
  const icon = kept();
  for (const old of document.querySelectorAll('link[rel=apple-touch-icon]')) old.remove();
  const add = (href, sizes) => document.head.append(Object.assign(document.createElement('link'), { rel: 'apple-touch-icon', href, sizes }));
  if (!icon) return add('icons/icon-180.png', '180x180');
  add(FILE, '179x179');
  add(icon, '180x180');
}

// icon: a data: address, or null for none. Returns whether it is another one than before.
export async function keepIcon(icon) {
  if (icon === kept()) return false;
  const cache = await globalThis.caches?.open(CACHE);
  const address = new URL(FILE, document.baseURI).href;
  if (icon) {
    const [, type, body] = /^data:(image\/\w+);base64,(.+)$/.exec(icon);
    await cache?.put(address, new Response(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': type } }));
    try { localStorage.setItem(KEY, icon); } catch { return false; }
  } else {
    await cache?.delete(address);
    try { localStorage.removeItem(KEY); } catch { return false; }
  }
  showIcon();
  return true;
}
