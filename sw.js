// Offline use, and updates that are whole. VERSION and the SHA-256 of every file come from scripts/stamp.mjs.
// A new version is only taken when each file is exactly the one it was built with: right after publishing, the host can
// still hand out some old files. Then the install fails, the old version stays, and js/update.js tries again later.
const VERSION = 'f33fe459f360';
const FILES = {
  'index.html': '86f34e58fb8e304950d7eda0ad1d90c2c29e1fc7db1d9d20c7f32fd46a808354',
  'app.css': '0adced49afd42e0a68d4c578e215f16012e051ffb6768f51bb39543832ba1c87',
  'manifest.webmanifest': '05872ac8a74bfc5859b10f1009fa8e953b6595f51257f9bb562f66bc871f9f53',
  'fonts/Outfit.woff2': '92684e4acde79ef07758cd09380b7e01e9824d8b061eddeda046f78c166d7b12',
  'fonts/Jost-caps.woff2': 'ca11273d4c881260583c32b5ccfb9a99f0c930e84d09196fca234289679c08fc',
  'js/account.js': '838ac5a5f6dc4c8bd6584340472ed0e2f74f2d590c7421a73af444deebb3d8f7',
  'js/app.js': '624c44c6616a95da5e48b6db537f17bc83cb15fe708a2ec72d4d96c10df3f32d',
  'js/art.js': '99a2fd6714c3869e413432662bb98910ce31f1f27b925ff7cfbbb7177155bcb8',
  'js/cards.js': 'aa50c192953c34b128c506818e8ba060edbd7514063f539a348b8a4d990c4d05',
  'js/config.js': 'c1f5f07070bcec9c1a13b7da9f3d96fa640dd9defae75f338b53c32687df648a',
  'js/cover.js': '997f9adf450fd34c4d9d24c9ee17819b4aac5d1da0647986b7600446f08f8d41',
  'js/icon.js': '585e1d7825ee2152928ca17bf00415de016ba167985a9a1eb84de463928ea679',
  'js/link.js': 'd992b8800932493c19f0543387335ef5f6a60bb44209c9c8453305348bf15be8',
  'js/model.js': '9e4fe2c3507b3e65dc14b8a8e26306163a0ae9963a69693ae3b4015d8aa4b9f2',
  'js/money.js': 'af8db3d35d074c71fcb95bc38f7ea011bedaeb5e5bc438cac197dd20aad14ebb',
  'js/moves.js': 'cb2896f565547c459cb6d75a57dc69876e768c694b668f25f28fc69828b18ce4',
  'js/pay.js': '6c7eae5f42d04119a631dba87c976e9b383860c74ed9d1b62be34ff906425aab',
  'js/rows.js': '5b6f903db4d61fe0433b706a80a989e9e06e75121919c873eaeaf5e4359a1578',
  'js/seed.js': '38e9626e4c99326f75075a27fe819ec5928883189054280d1d824eaa55b9f8d0',
  'js/sheet.js': '29d207bebc7c60e3cfc5252e3083ce596f57a74b2b03e77de0a11ef09eb1d705',
  'js/sources.js': 'd7ae4fa106b73c360068f2ffba8374465eb6284246aa64204ac8fa3ecf881dcd',
  'js/stack.js': '685060b7c79070875631b31d256ebfb74fc92a973916cda6e24170724915f4a3',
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
  'js/version.js': '4a482f9b5311e9f3751a1003783ef5e4680a73fd35065c51f3b3718f9530ef1a',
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
