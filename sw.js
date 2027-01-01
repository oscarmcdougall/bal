// Offline use, and updates that are whole. VERSION and the SHA-256 of every file come from scripts/stamp.mjs.
// A new version is only taken when each file is exactly the one it was built with: right after publishing, the host can
// still hand out some old files. Then the install fails, the old version stays, and js/update.js tries again later.
const VERSION = 'dd1f2e5a10c5';
const FILES = {
  'index.html': '88ce3461ba5d86524385b7536deab62b7d4f0fecbc6d9a276c581819555444db',
  'app.css': '71257ed472be0b30a5c4622a03f4ff3874b072badd9aecd994affbd0d3af5f8b',
  'manifest.webmanifest': '05872ac8a74bfc5859b10f1009fa8e953b6595f51257f9bb562f66bc871f9f53',
  'fonts/Jost.woff2': '870145b6a67b1b0972ddafb56ecb8c4b366328d0c7111dc5c364ca7053129df8',
  'js/app.js': '170e27b8bff72ff2805700fd99be6bda5578ff436caed77c4a8e8c4d4e0fbb4f',
  'js/art.js': 'be47f21a96aef59764f773d7b15403f4dbccbdbbdf771d356e0068243ee6dfbc',
  'js/chart.js': '7402d70eee38664bc5cd82851a3392ed2a1261b0a94f6e299bc31ef4cc8dd5d4',
  'js/config.js': 'c1f5f07070bcec9c1a13b7da9f3d96fa640dd9defae75f338b53c32687df648a',
  'js/icon.js': '9e88018123922625737d57c68da26cbcd4c3ccc896a89e67c238e6fb922fb1de',
  'js/link.js': '7e754ffa295b6cf7a5ca855be9d9bd8fc0ff3fcb5f993f7f4aef0310fb7ad8f8',
  'js/model.js': '81112cc2d0f2e0c2b243fb17db920a73cf1d93b046ff79f65fad87b424db6736',
  'js/money.js': '9f5e6f34b718baf18995da36c05b3a26dbd337682ddf12add514c68d160e5191',
  'js/seed.js': '38e9626e4c99326f75075a27fe819ec5928883189054280d1d824eaa55b9f8d0',
  'js/sources.js': '08271963adb18a57757d70fe607b422616f895d721a12cc8fbc184eb5158e017',
  'js/store.js': '33248cbbf3fb122ba63d07a0ca7b9f2b742e7e709e1ae060b0a528c28e4ade1d',
  'js/update.js': '4354df60a9b81b3338ad1970d89b1ce48d44556005571dfb6b1d476af19c01af',
  'js/vault.js': 'ce8c5d03a8e9dcdde974397340d222f2fa6d2d8f0dfc4e345522211e9c939410',
  'js/viewport.js': 'dcf964d72739a525fb497d6e6f6c32ceaac4fcfef0b8e2c5282f40cfdca3dd70',
  'icons/icon.svg': '0884414d980579306535409fc134ff44010eaf53f663a3e518b0d2641bfb0ab1',
  'icons/icon-180.png': 'f6060dcc998bca425381915e792894012f0dde79f936e85f61c806420c1ce100',
  'icons/icon-192.png': 'a7bb1e5fae32a3a8305d2bebe7449b25b4f9bdbbb1aca9925d622b0a0c9e901b',
  'icons/icon-512.png': '2db05d7701f8944735c02d7edc3d929247694aa86a7e5ac7eb9054a51c3ed264',
  'icons/icon-maskable-512.png': 'c19bd0b103ce8b212f5c109b6505a7e08b51ca90323647b174fd6af2fb8a5687',
  'icons/launch-1179x2556.png': '7d9e80c21f34f285a293dd44de98fee8085d2ded88e38c97519278762eea78ab',
  'js/version.js': 'e14f80bc801c62c7e9ad7777b0ee29f9d01597f962241eb78bd48ba62f85325c',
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
