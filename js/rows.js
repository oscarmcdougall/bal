// A list of any length: only the rows near the window are in the page. Heights are fixed, so the scroll bar is right.
const AHEAD = 1000; // points above and below that are ready before they are seen

// A height in points that is a whole number of the screen's pixels, so that no hairline falls between two.
export const snap = (points) => Math.max(1, Math.round(points * devicePixelRatio)) / devicePixelRatio;

// items: [{ height, html }] with html() called when the row is needed, and ready(box) once it stands in the page. Returns a function that takes the list away.
export function showRows(scroller, host, items, ready) {
  const tops = [0];
  const whole = (points) => Math.round(points * devicePixelRatio) / devicePixelRatio; // against small errors adding up
  for (const item of items) tops.push(whole(tops[tops.length - 1] + item.height));
  host.style.height = `${tops[tops.length - 1]}px`;
  const shown = new Map();
  const at = (y) => { let a = 0, b = items.length; while (a < b) { const m = (a + b) >> 1; if (tops[m + 1] <= y) a = m + 1; else b = m; } return a; };
  function place() {
    const box = scroller.getBoundingClientRect();
    const top = box.top - host.getBoundingClientRect().top;
    const from = at(top - AHEAD), to = Math.min(items.length, at(top + box.height + AHEAD) + 1);
    for (const [i, el] of shown) if (i < from || i >= to) { el.remove(); shown.delete(i); }
    const fresh = [];
    for (let i = from; i < to; i++) {
      if (shown.has(i)) continue;
      const box = document.createElement('div');
      box.className = 'slot';
      box.setAttribute('role', 'listitem');
      box.setAttribute('aria-posinset', i + 1);
      box.setAttribute('aria-setsize', items.length);
      box.innerHTML = items[i].html();
      box.style.top = `${tops[i]}px`;
      box.style.height = `${items[i].height}px`;
      // In the order of the list, for VoiceOver.
      let next = null;
      for (let j = i + 1; j < to && !next; j++) next = shown.get(j) ?? null;
      host.insertBefore(box, next);
      shown.set(i, box);
      fresh.push(box);
    }
    fresh.forEach(ready);
  }
  let waiting = 0;
  const later = () => { waiting ||= requestAnimationFrame(() => { waiting = 0; place(); }); };
  scroller.addEventListener('scroll', later, { passive: true });
  addEventListener('resize', later);
  place();
  return () => { scroller.removeEventListener('scroll', later); removeEventListener('resize', later); cancelAnimationFrame(waiting); };
}
