// Seals and opens snapshots. The same code runs in the app and in scripts/balances.mjs.
// One random 256-bit secret gives two independent keys (HKDF-SHA-256): one to be let in, one to read. Another book ('moves/1',
// 'moves/2'…) has its own two, and so its own rows in the same table.
const utf8 = new TextEncoder();

export const toB64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromB64u = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function openVault(secret, book = '') {
  const of = book && `/${book}`;
  if (!/^[A-Za-z0-9_-]{43}$/.test(secret)) throw new Error('That is not a Bal key.');
  const root = await crypto.subtle.importKey('raw', fromB64u(secret), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const derivation = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: utf8.encode('bal'), info: utf8.encode(info) });
  const token = toB64u(new Uint8Array(await crypto.subtle.deriveBits(derivation(`bal/access/v1${of}`), root, 256)));
  const key = await crypto.subtle.deriveKey(derivation(`bal/data/v1${of}`), root, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const hashOf = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', utf8.encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const hash = await hashOf(token);
  const params = (iv, n) => ({ name: 'AES-GCM', iv, additionalData: utf8.encode(`bal/snapshot/v1/${n}`) });
  return {
    book: (name) => openVault(secret, name),
    token, // shown to the database to be let in
    hash, // what the database keeps of it
    // For the address of a picture that iOS fetches, 'icon' or 'launch', which others get to see: opens that picture and nothing else.
    async icon(name = 'icon') {
      const own = toB64u(new Uint8Array(await crypto.subtle.deriveBits(derivation(`bal/${name}/v1`), root, 256)));
      return { token: own, hash: await hashOf(own) };
    },
    async seal(n, value) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = new Uint8Array(await crypto.subtle.encrypt(params(iv, n), key, utf8.encode(JSON.stringify(value))));
      const all = new Uint8Array(12 + body.length);
      all.set(iv);
      all.set(body, 12);
      return toB64u(all);
    },
    async open(n, ct) {
      const all = fromB64u(ct);
      return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(params(all.slice(0, 12), n), key, all.slice(12))));
    },
  };
}
