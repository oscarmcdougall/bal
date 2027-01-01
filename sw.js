// Offline use, and updates that are whole. VERSION and the SHA-256 of every file come from scripts/stamp.mjs.
// A new version is only taken when each file is exactly the one it was built with: right after publishing, the host can
// still hand out some old files. Then the install fails, the old version stays, and js/update.js tries again later.
const VERSION = 'da535fcb9533';
const FILES = {
  'index.html': 'bb52ab1b70ac84390dd5e93c343a129fed5a5aac456af0e86f1e9bcfb7e35083',
  'app.css': '0e34c5f47e621cf0874d005906a822276e180882259653a7c1f30ab55fdcdbce',
  'manifest.webmanifest': '8c32b418b7aee1d9cca45e948bc67b463122fbdc5dbddd4b48938f581b221c56',
  'fonts/Outfit.woff2': '92684e4acde79ef07758cd09380b7e01e9824d8b061eddeda046f78c166d7b12',
  'fonts/Jost-caps.woff2': 'ca11273d4c881260583c32b5ccfb9a99f0c930e84d09196fca234289679c08fc',
  'js/account.js': '838ac5a5f6dc4c8bd6584340472ed0e2f74f2d590c7421a73af444deebb3d8f7',
  'js/app.js': '0b8ba1cdbba03a4a6c44c96062fde4bc012dd0b0d0b1917ab37ee7d79e27c774',
  'js/art.js': '18c4e1c1f1166c33d30d122ff50b72330c7990e1645a6fe8b202d31e23647869',
  'js/cards.js': 'aa50c192953c34b128c506818e8ba060edbd7514063f539a348b8a4d990c4d05',
  'js/config.js': 'c1f5f07070bcec9c1a13b7da9f3d96fa640dd9defae75f338b53c32687df648a',
  'js/cover.js': 'bbfe63f845702192fc2afe5b9d7504f62875e6e40c6da9a2772fc73ed1700faa',
  'js/fold.js': '839d8cef2f1033e8a372440e8bf134fa9fa2ca3dc1b80f4fc8129b6861afd5d4',
  'js/icon.js': 'c2b7cd4bfb63c4555c38d43be363e3143f97cae11c9bbf2a9c151d8eee771b72',
  'js/link.js': 'a9088060a8c52991295d84c580cad36e6fe881047070a1e8e01c3939c211d5d2',
  'js/model.js': '9e4fe2c3507b3e65dc14b8a8e26306163a0ae9963a69693ae3b4015d8aa4b9f2',
  'js/money.js': 'af8db3d35d074c71fcb95bc38f7ea011bedaeb5e5bc438cac197dd20aad14ebb',
  'js/moves.js': '38fa408ad665c527897249a0921fabc955f062e0cc49ceeb9b89d116c38705d7',
  'js/pay.js': '6c7eae5f42d04119a631dba87c976e9b383860c74ed9d1b62be34ff906425aab',
  'js/rows.js': 'f11dbee3f8372c7f96e72f93971eae18433e5f8a707daa16440b2d07013c30ab',
  'js/seed.js': '38e9626e4c99326f75075a27fe819ec5928883189054280d1d824eaa55b9f8d0',
  'js/sheet.js': '29d207bebc7c60e3cfc5252e3083ce596f57a74b2b03e77de0a11ef09eb1d705',
  'js/sources.js': 'c06d04832ba96a5513cdb4c7cc01b5177988a586d4eafb8632032bc72657b9c8',
  'js/stack.js': '685060b7c79070875631b31d256ebfb74fc92a973916cda6e24170724915f4a3',
  'js/start.js': '8c48ea73e8bd92d9e82423dad8d018c8014235c683f5fc390d86e77f60d35a5a',
  'js/store.js': '6a8fe9ace00fa78eaed30f8e43b81184c5b516d777aa33c199f1d3a21a0e6b1c',
  'js/update.js': '4354df60a9b81b3338ad1970d89b1ce48d44556005571dfb6b1d476af19c01af',
  'js/vault.js': '1ad0dce062a8656c3faa805632ad775acc230565e096cc06026f873525bf1c9b',
  'js/viewport.js': '6a3fe93a15e290b5063dbc072c14f334dc92992c5b5d163f4262868743db143d',
  'icons/plain.svg': '072617bf7612511e3935684be2c522820b5a71af5a1e532fc2fa60b8a2dc9eee',
  'icons/plain-180.png': '7d63446178c2cbb6ccac86e7e6567bd65b7b247bac1b2a05346a2040c246a755',
  'icons/plain-192.png': 'b2bbdc6fec8fc318eedc06886cf4f7e65b5cd200f0ddcb5eed03e83a2428ca23',
  'icons/plain-512.png': '000ea7974fec63533a846b72fe42fc88ae4f2f0c7b75a00b052bbeed2aab8109',
  'icons/launch-plain-1179x2556.png': '383ded1a152a942fc3c164dbb23c3e6213732a43e076c417adc2502890cb3e64',
  'js/version.js': 'd22503a9e925e10ce6786775b9e58161578e83f0853832e16b39dfb70cb9eb74',
};
const CACHE = `bal-${VERSION}`;
const address = (file) => new URL(file, self.registration.scope).href;
const OWN = new Set(['./', ...Object.keys(FILES)].map(address));

async function install() {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(Object.entries(FILES).map(async ([file, wanted]) => {
      // The added text makes sure that no cache on the way answers with an older copy.
      const response = await fetch(`${address(file)}?${VERSION}-${Date.now()}`, { cache: 'reload' });
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      const body = await response.arrayBuffer();
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].map((b) => b.toString(16).padStart(2, '0')).join('');
      if (hash !== wanted) throw new Error(`${file} is from another version`);
      const copy = () => new Response(body, { headers: { 'Content-Type': response.headers.get('Content-Type') ?? '' } });
      await cache.put(address(file), copy());
      if (file === 'index.html') await cache.put(address('./'), copy());
    }));
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
  await self.skipWaiting();
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => (key.startsWith('bal-') && key !== CACHE) || key === 'own-icon').map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', (event) => { if (event.data === 'version') event.ports[0]?.postMessage(VERSION); });
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  url.search = url.hash = '';
  if (event.request.method !== 'GET' || !OWN.has(url.href)) return;
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(url.href)).then((hit) => hit ?? fetch(event.request)));
});
