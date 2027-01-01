// Hides the amounts while the app is in the background, so the app switcher doesn't show them: what was on the screen, blurred and
// dark, with the owner's picture or else Bal's mark in the middle. It goes away with a short fade.
import { keptPicture } from './icon.js';

const SIZE = 512; // pixels, for 100 points
let cover = null, drawn = null;

// A black ground goes, so that the mark stands free; its own colours are all brighter than that and stay as they are.
// Returns the square around the mark, or null when the ground isn't black.
function free(pixels) {
  const { data } = pixels;
  if (data[3] < 255 || Math.max(data[0], data[1], data[2]) > 8) return null;
  let left = SIZE, top = SIZE, right = 0, bottom = 0;
  for (let i = 0; i < data.length; i += 4) {
    const part = Math.min(1, Math.max(data[i], data[i + 1], data[i + 2]) / 64);
    for (let k = 0; k < 3; k++) data[i + k] = part && data[i + k] / part;
    data[i + 3] = part * 255;
    if (part < 0.5) continue;
    const x = (i / 4) % SIZE, y = Math.floor(i / 4 / SIZE);
    left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  const side = Math.max(right - left, bottom - top);
  return side > 0 ? { x: (left + right - side) / 2, y: (top + bottom - side) / 2, side } : null;
}

// The picture is drawn rather than linked to: no address is needed, so it is there offline too.
async function mark() {
  const picture = keptPicture();
  if (drawn === (picture ?? '')) return;
  const pen = cover.querySelector('canvas').getContext('2d');
  try {
    let image;
    if (picture) image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture.split(',')[1]), (c) => c.charCodeAt(0))]));
    else { image = Object.assign(new Image(SIZE, SIZE), { src: document.querySelector('link[rel=icon]').href }); await image.decode(); }
    const sketch = new OffscreenCanvas(SIZE, SIZE), draft = sketch.getContext('2d', { willReadFrequently: true });
    draft.drawImage(image, 0, 0, SIZE, SIZE);
    const pixels = draft.getImageData(0, 0, SIZE, SIZE), box = free(pixels);
    pen.clearRect(0, 0, SIZE, SIZE);
    if (box) {
      draft.putImageData(pixels, 0, 0);
      pen.drawImage(sketch, box.x, box.y, box.side, box.side, 0, 0, SIZE, SIZE);
    } else pen.drawImage(sketch, 0, 0);
    drawn = picture ?? '';
  } catch { /* the cover does its work without a mark too */ }
}

export function startCover() {
  cover = Object.assign(document.createElement('div'), { id: 'cover', popover: 'manual', ariaHidden: 'true' });
  cover.setAttribute('popover', 'manual'); // above an open sheet
  cover.append(Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE }));
  document.body.append(cover);
  mark();
  const show = () => { cover.getAnimations().forEach((a) => a.cancel()); try { cover.showPopover(); } catch { /* shown already, or an iOS without popovers */ } cover.classList.add('on'); };
  const hide = () => {
    mark();
    if (!cover.classList.contains('on')) return;
    const done = () => { cover.classList.remove('on'); try { cover.hidePopover(); } catch { /* as above */ } };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
    cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, easing: 'ease-out' }).onfinish = done;
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? show() : hide()));
  addEventListener('pagehide', show);
  addEventListener('pageshow', () => { if (!document.hidden) hide(); });
}
