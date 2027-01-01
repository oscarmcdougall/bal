// What Bal shows first, on top of everything: the same ground and mark as the launch picture of iOS, now with the bands and a spinner, as in the
// owner's screenshot. It stays while the first amounts are fetched and fades into the app; when they are here already, it only fades.
import { BANDS, SPINNER } from './art.js';
import { keptPicture } from './icon.js';

const FADE = 300; // ms
const SIZE = 300; // pixels of the mark, 100 points
let layer = null, ending = false;

// The private mark, drawn rather than linked to: no address is needed. null before it is known.
async function mark() {
  const picture = keptPicture('launch');
  if (!picture) return null;
  const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture.split(',')[1]), (c) => c.charCodeAt(0))]));
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  canvas.getContext('2d').drawImage(image, 0, 0, SIZE, SIZE);
  return canvas;
}

// Until the mark is ready nothing else may be seen (html.starting in app.css): iOS keeps its launch picture until the page has something to show.
export async function startScreen() {
  const drawn = await Promise.race([mark().catch(() => null), new Promise((done) => setTimeout(done, 1000, null))]);
  layer = Object.assign(document.createElement('div'), { id: 'start', ariaHidden: 'true', innerHTML: BANDS + SPINNER });
  layer.setAttribute('aria-hidden', 'true');
  if (drawn) layer.append(drawn);
  document.body.append(layer);
  document.documentElement.classList.remove('starting');
  if (ending) fade();
}

// The app behind it is ready.
export function endStart() {
  if (ending) return;
  ending = true;
  if (layer) fade();
}

function fade() {
  const gone = () => layer.remove();
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return gone();
  setTimeout(gone, FADE + 1000); // in case the animation never runs
  // Two frames later, so that it has been seen whole.
  return requestAnimationFrame(() => requestAnimationFrame(() => { layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE, fill: 'forwards' }).onfinish = gone; }));
}
