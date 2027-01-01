// Offline use, and updates that are whole. VERSION and the SHA-256 of every file come from scripts/stamp.mjs.
// A new version is only taken when each file is exactly the one it was built with: right after publishing, the host can
// still hand out some old files. Then the install fails, the old version stays, and js/update.js tries again later.
const VERSION = '25c39d7b1950';
const FILES = {
  'index.html': '86f34e58fb8e304950d7eda0ad1d90c2c29e1fc7db1d9d20c7f32fd46a808354',
  'app.css': '216ac23b560e103e7ee3b055cd89e85294caff3c8a60b26d1051b9944f2293d7',
  'manifest.webmanifest': '05872ac8a74bfc5859b10f1009fa8e953b6595f51257f9bb562f66bc871f9f53',
  'fonts/Jost.woff2': '870145b6a67b1b0972ddafb56ecb8c4b366328d0c7111dc5c364ca7053129df8',
  'js/app.js': 'bcdf104ba3b832aad33a5314fab1a53a20a59d348f101efdcab197fa8afd3c8c',
  'js/art.js': '1f8963da3fb955b221e7d35e8d7c4d1a535ef187806f28e5d9e8efd279b3e1b6',
  'js/config.js': 'c1f5f07070bcec9c1a13b7da9f3d96fa640dd9defae75f338b53c32687df648a',
  'js/cover.js': 'c279b7796c07db750fba3518b8b82ca16e379d4f5ad597447d110a380d05672f',
  'js/icon.js': '585e1d7825ee2152928ca17bf00415de016ba167985a9a1eb84de463928ea679',
  'js/link.js': '8824df1d9af53e7b4e9775e84b4bb90c0d20b883d824b5b6148c3593bca8a648',
  'js/model.js': '9512421176372061489814e15016ffacfc7ae3bd6ebbaf04b1137e59f51d6e66',
  'js/money.js': '9f5e6f34b718baf18995da36c05b3a26dbd337682ddf12add514c68d160e5191',
  'js/moves.js': 'c5e1c2b7a5afde33a419f510d5386c436d720c4d65fe5c492a3611285de25d9d',
  'js/rows.js': '8109bcc7bf3846bd9ed04e985e27a1351afd10ebadf89f4114cfaeab942a9ecc',
  'js/seed.js': '38e9626e4c99326f75075a27fe819ec5928883189054280d1d824eaa55b9f8d0',
  'js/sheet.js': '29d207bebc7c60e3cfc5252e3083ce596f57a74b2b03e77de0a11ef09eb1d705',
  'js/sources.js': '6f254c237b9f01641458657251567e68118c529d114b6a92f6917a7e0e077c14',
  'js/stack.js': '056a4b030f36f9176c31951c2343fd9a351761c9432e9c5cb94c09d3b4296580',
  'js/store.js': '6a8fe9ace00fa78eaed30f8e43b81184c5b516d777aa33c199f1d3a21a0e6b1c',
  'js/update.js': '4354df60a9b81b3338ad1970d89b1ce48d44556005571dfb6b1d476af19c01af',
  'js/vault.js': 'ba568e3fb0c6cb9108ac53f7970bed1f4dbaef595246937f030face175e94a6e',
  'js/viewport.js': '6a3fe93a15e290b5063dbc072c14f334dc92992c5b5d163f4262868743db143d',
  'icons/icon.svg': '0884414d980579306535409fc134ff44010eaf53f663a3e518b0d2641bfb0ab1',
  'icons/icon-180.png': 'f6060dcc998bca425381915e792894012f0dde79f936e85f61c806420c1ce100',
  'icons/icon-192.png': 'a7bb1e5fae32a3a8305d2bebe7449b25b4f9bdbbb1aca9925d622b0a0c9e901b',
  'icons/icon-512.png': '2db05d7701f8944735c02d7edc3d929247694aa86a7e5ac7eb9054a51c3ed264',
  'icons/icon-maskable-512.png': 'c19bd0b103ce8b212f5c109b6505a7e08b51ca90323647b174fd6af2fb8a5687',
  'icons/launch-1179x2556.png': '7d9e80c21f34f285a293dd44de98fee8085d2ded88e38c97519278762eea78ab',
  'js/version.js': '39100a38304b97a94eb9c0fe55549dfdef9d4f55c71b66f986554cafafff889b',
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
