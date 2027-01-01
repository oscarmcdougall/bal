// Offline use, and updates that are whole. VERSION and the SHA-256 of every file come from scripts/stamp.mjs.
// A new version is only taken when each file is exactly the one it was built with: right after publishing, the host can
// still hand out some old files. Then the install fails, the old version stays, and js/update.js tries again later.
const VERSION = 'f0778a71d401';
const FILES = {
  'index.html': 'b67a92804a48a66f3e10d7a6f39e0d267be79585a618ee1fc25df0e9a42fa568',
  'app.css': '238f6e86f0585bb9eae5909a479b07f1b47289d0e5f20ed8b8f990fb574b99fe',
  'manifest.webmanifest': '05872ac8a74bfc5859b10f1009fa8e953b6595f51257f9bb562f66bc871f9f53',
  'fonts/Jost.woff2': '870145b6a67b1b0972ddafb56ecb8c4b366328d0c7111dc5c364ca7053129df8',
  'js/app.js': 'f3dedc57f58fdd61420d77b747255c16fd6b3be19ad47ffec50593cdce156310',
  'js/art.js': 'be47f21a96aef59764f773d7b15403f4dbccbdbbdf771d356e0068243ee6dfbc',
  'js/chart.js': '7402d70eee38664bc5cd82851a3392ed2a1261b0a94f6e299bc31ef4cc8dd5d4',
  'js/config.js': '006d294ac18bbcdfbd3fe931aecf12deae62c799396139c91c297b96b067b27a',
  'js/icon.js': '164b2ae5fde4471b7ed70b2a55b49ef9b8b9522da645ea2a2d06bf413c7fe3ac',
  'js/link.js': '7e754ffa295b6cf7a5ca855be9d9bd8fc0ff3fcb5f993f7f4aef0310fb7ad8f8',
  'js/model.js': '81112cc2d0f2e0c2b243fb17db920a73cf1d93b046ff79f65fad87b424db6736',
  'js/money.js': '9f5e6f34b718baf18995da36c05b3a26dbd337682ddf12add514c68d160e5191',
  'js/seed.js': '38e9626e4c99326f75075a27fe819ec5928883189054280d1d824eaa55b9f8d0',
  'js/sources.js': '08271963adb18a57757d70fe607b422616f895d721a12cc8fbc184eb5158e017',
  'js/store.js': '33248cbbf3fb122ba63d07a0ca7b9f2b742e7e709e1ae060b0a528c28e4ade1d',
  'js/update.js': '4354df60a9b81b3338ad1970d89b1ce48d44556005571dfb6b1d476af19c01af',
  'js/vault.js': '1154fe57676dc1e3d922a48094cab5cd197c4162e42109b40076f5c1e24d82c3',
  'js/viewport.js': 'bc2bdf3e73cd62a87a844ea1acb885acb7ed00e3378efd4a9f73770588c6fa22',
  'icons/icon.svg': '0884414d980579306535409fc134ff44010eaf53f663a3e518b0d2641bfb0ab1',
  'icons/icon-180.png': 'f6060dcc998bca425381915e792894012f0dde79f936e85f61c806420c1ce100',
  'icons/own.png': 'f6060dcc998bca425381915e792894012f0dde79f936e85f61c806420c1ce100',
  'icons/icon-192.png': 'a7bb1e5fae32a3a8305d2bebe7449b25b4f9bdbbb1aca9925d622b0a0c9e901b',
  'icons/icon-512.png': '2db05d7701f8944735c02d7edc3d929247694aa86a7e5ac7eb9054a51c3ed264',
  'icons/icon-maskable-512.png': 'c19bd0b103ce8b212f5c109b6505a7e08b51ca90323647b174fd6af2fb8a5687',
  'icons/launch-1179x2556.png': '7d9e80c21f34f285a293dd44de98fee8085d2ded88e38c97519278762eea78ab',
  'js/version.js': 'ca69c20dccc3dff01b8b9decafbb933268598ab6b236314636b3b17c4d2a91e2',
};
const CACHE = `bal-${VERSION}`;
const address = (file) => new URL(file, self.registration.scope).href;
const ICON = address('icons/own.png'); // answered with the owner's picture, if there is one (js/icon.js)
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
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('bal-') && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', (event) => { if (event.data === 'version') event.ports[0]?.postMessage(VERSION); });
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  url.search = url.hash = '';
  if (event.request.method !== 'GET' || !OWN.has(url.href)) return;
  const own = url.href === ICON ? caches.open('own-icon').then((cache) => cache.match(ICON)) : Promise.resolve();
  event.respondWith(own.then((picture) => picture ?? caches.open(CACHE).then((cache) => cache.match(url.href)).then((hit) => hit ?? fetch(event.request))));
});
