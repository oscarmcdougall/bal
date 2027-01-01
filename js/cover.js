// Hides the amounts while the app is in the background, so the app switcher doesn't show them: what was on the screen, blurred and
// dark, with the owner's picture or else Bal's mark in the middle. It goes away with a short fade.
import { keptPicture } from './icon.js';

let cover = null, drawn = null;

// The picture is drawn rather than linked to: no address is needed, so it is there offline too.
async function mark() {
  const picture = keptPicture();
  if (drawn === (picture ?? '')) return;
  const own = cover.querySelector('canvas'), normal = cover.querySelector('img');
  if (picture) {
    const bytes = Uint8Array.from(atob(picture.split(',')[1]), (c) => c.charCodeAt(0));
    try { own.getContext('2d').drawImage(await createImageBitmap(new Blob([bytes])), 0, 0, 180, 180); } catch { return; }
  }
  own.hidden = !picture;
  normal.hidden = Boolean(picture);
  drawn = picture ?? '';
}

export function startCover() {
  cover = Object.assign(document.createElement('div'), { id: 'cover', popover: 'manual', ariaHidden: 'true' });
  cover.setAttribute('popover', 'manual'); // above an open sheet
  cover.append(Object.assign(document.createElement('canvas'), { width: 180, height: 180, hidden: true }), Object.assign(new Image(), { src: document.querySelector('link[rel=icon]').href, alt: '' }));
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
