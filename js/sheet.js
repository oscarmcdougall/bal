// The sheet at the bottom: comes up, goes down, and follows a finger that pulls it down.
const EASE = 'cubic-bezier(.32, .72, 0, 1)', TIME = 380;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// closed(): called once the sheet has gone.
export function createSheet(sheet) {
  let leaving = null;
  const backdrop = (frames, options) => { try { return sheet.animate(frames, { ...options, pseudoElement: '::backdrop' }); } catch { return null; } };
  function move(from, to, time) {
    const options = { duration: still() ? 0 : time, easing: EASE, fill: 'both' };
    const shade = backdrop([{ opacity: 1 - from }, { opacity: 1 - to }], options);
    const main = sheet.animate([{ transform: `translateY(${from * 100}%)` }, { transform: `translateY(${to * 100}%)` }], options);
    return [main, shade].filter(Boolean);
  }
  function open() {
    if (leaving) { leaving.forEach((a) => a.cancel()); leaving = null; }
    if (sheet.open) return;
    sheet.showModal();
    const all = move(1, 0, TIME);
    all[0].onfinish = () => all.forEach((a) => a.cancel());
  }
  function close(from = 0, time = TIME * 0.8) {
    if (!sheet.open || leaving) return;
    const all = move(from, 1, time);
    leaving = all;
    all[0].onfinish = () => { leaving = null; sheet.close(); all.forEach((a) => a.cancel()); };
  }

  let drag = null;
  sheet.addEventListener('touchstart', (e) => {
    const touch = e.touches[0];
    drag = e.touches.length === 1 && !leaving && sheet.scrollTop <= 0 && !e.target.closest('input, select')
      ? { y: touch.clientY, x: touch.clientX, on: false, last: [[e.timeStamp, touch.clientY]], height: sheet.offsetHeight } : null;
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (!drag) return;
    const touch = e.touches[0], dy = touch.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dy) < 6 && Math.abs(touch.clientX - drag.x) < 6) return;
      if (dy <= Math.abs(touch.clientX - drag.x)) { drag = null; return; }
      drag.on = true;
    }
    if (e.cancelable) e.preventDefault();
    drag.part = Math.max(0, dy / drag.height);
    drag.last = [...drag.last.slice(-4), [e.timeStamp, touch.clientY]];
    sheet.style.transform = `translateY(${drag.part * 100}%)`;
  }, { passive: false });
  const end = (e) => {
    const d = drag;
    drag = null;
    if (!d?.on) return;
    sheet.style.transform = '';
    const speed = (d.last.at(-1)[1] - d.last[0][1]) / Math.max(1, d.last.at(-1)[0] - d.last[0][0]);
    if (e.type === 'touchend' && (speed > 0.5 || (d.part > 0.4 && speed > -0.2))) return close(d.part, 240);
    const all = move(d.part, 0, 300);
    all[0].onfinish = () => all.forEach((a) => a.cancel());
  };
  sheet.addEventListener('touchend', end);
  sheet.addEventListener('touchcancel', end);
  return { open, close: () => close(), get isOpen() { return sheet.open && !leaving; } };
}
