// What Bal shows first, on top of everything: the same ground and mark as the launch picture of iOS, now with the bands and a spinner, as in the
// owner's screenshot. It stands in index.html with its own style and script, so that it is the page's very first frame. It stays while the first
// amounts are fetched and fades into the app; when they are here already, it only fades.
import { keptPicture } from './icon.js';

const FADE = 300; // ms
const SIZE = 300; // pixels of the mark, 100 points
const KEY = 'bal.mark'; // the mark as runs of equal pixels, for the script in index.html; js/icon.js removes it with the picture
const layer = document.getElementById('start');
let ready = null, ending = false;

// Each run is five characters, each 32 more than what it says: red, green, blue, alpha and how many pixels.
export function runsOf(data) {
  const most = 0xd000;
  let out = '';
  for (let i = 0; i < data.length;) {
    let n = 1;
    while (n < most && i + n * 4 < data.length && [0, 1, 2, 3].every((k) => data[i + n * 4 + k] === data[i + k])) n++;
    out += String.fromCharCode(data[i] + 32, data[i + 1] + 32, data[i + 2] + 32, data[i + 3] + 32, n + 32);
    i += n * 4;
  }
  return out;
}

// Draws the private mark and keeps it for the next start, also when it has only just come.
export async function keepMark() {
  const picture = keptPicture('launch');
  if (!picture) return;
  const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture.split(',')[1]), (c) => c.charCodeAt(0))]));
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE }), pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0, SIZE, SIZE);
  const pixels = pen.getImageData(0, 0, SIZE, SIZE), shown = layer?.querySelector('canvas');
  if (shown && !('drawn' in shown.dataset)) { shown.getContext('2d').putImageData(pixels, 0, 0); shown.dataset.drawn = ''; }
  if (picture === keptPicture('launch')) try { localStorage.setItem(KEY, runsOf(pixels.data)); } catch { /* next time */ }
}

export function startScreen() {
  const there = 'drawn' in (layer?.querySelector('canvas').dataset ?? {});
  ready = there ? null : Promise.race([keepMark().catch(() => {}), new Promise((done) => setTimeout(done, 500))]);
}

// The app behind it is ready.
export async function endStart() {
  if (ending || !layer) return;
  ending = true;
  if (ready) await ready;
  const gone = () => layer.remove();
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { gone(); return; }
  setTimeout(gone, FADE + 1000); // in case the animation never runs
  // Two frames later, so that the app behind it has been painted.
  requestAnimationFrame(() => requestAnimationFrame(() => { layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE, fill: 'forwards' }).onfinish = gone; }));
}
