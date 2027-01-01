// A list of any length: only the rows near the window are in the page. All heights are known, so the scroll bar is right.
const AHEAD = 1000; // points above and below that are ready before they are seen

// A height in points that is a whole number of the screen's pixels, so that no hairline falls between two.
export const snap = (points) => Math.max(1, Math.round(points * devicePixelRatio)) / devicePixelRatio;

// items: [{ height, html, head }], where a head begins a section and stays in sight while its rows pass beneath it (app.css), with html() called when the row is needed, and ready(box, i) once it stands in the page. Returns { clear() takes the list away,
// box(i) is the row if it is in the page, top(i) where it begins, resize(heights) gives rows, { i: points }, another height and moves those below }.
export function showRows(scroller, host, items, ready) {
  const tops = [0], heights = items.map((item) => item.height);
  const whole = (points) => Math.round(points * devicePixelRatio) / devicePixelRatio; // against small errors adding up
  function measure(from = 0) {
    for (let i = from; i < heights.length; i++) tops[i + 1] = whole(tops[i] + heights[i]);
    sections.forEach(({ el, start }, n) => { el.style.height = `${whole(tops[sections[n + 1]?.start ?? heights.length] - tops[start])}px`; });
  }
  function slot(i) {
    const box = Object.assign(document.createElement('div'), { className: items[i].head ? 'slot head-slot' : 'slot', innerHTML: items[i].html() });
    box.setAttribute('role', 'listitem');
    box.setAttribute('aria-posinset', i + 1);
    box.setAttribute('aria-setsize', items.length);
    return box;
  }
  // The heads are few, so they are all in the page.
  const sections = [], sectionOf = [];
  items.forEach((item, i) => {
    if (item.head || !i) {
      const el = Object.assign(document.createElement('div'), { className: 'section' });
      if (item.head) el.append(slot(i));
      sections.push({ el, start: i });
      host.append(el);
    }
    sectionOf[i] = sections[sections.length - 1];
  });
  measure();
  const shown = new Map();
  const at = (y) => { let a = 0, b = items.length; while (a < b) { const m = (a + b) >> 1; if (tops[m + 1] <= y) a = m + 1; else b = m; } return a; };
  const lay = (box, i) => { box.style.top = `${whole(tops[i] - tops[sectionOf[i].start])}px`; box.style.height = `${heights[i]}px`; };
  function place() {
    const box = scroller.getBoundingClientRect();
    const top = box.top - host.getBoundingClientRect().top;
    const from = at(top - AHEAD), to = Math.min(items.length, at(top + box.height + AHEAD) + 1);
    for (const [i, el] of shown) if (i < from || i >= to) { el.remove(); shown.delete(i); }
    const fresh = [];
    for (let i = from; i < to; i++) {
      if (shown.has(i) || items[i].head) continue;
      const box = slot(i), section = sectionOf[i];
      lay(box, i);
      // In the order of the list, for VoiceOver.
      let next = null;
      for (let j = i + 1; j < to && !next && sectionOf[j] === section; j++) next = shown.get(j) ?? null;
      section.el.insertBefore(box, next);
      shown.set(i, box);
      fresh.push([box, i]);
    }
    for (const [box, i] of fresh) ready(box, i);
  }
  let waiting = 0;
  const later = () => { waiting ||= requestAnimationFrame(() => { waiting = 0; place(); }); };
  scroller.addEventListener('scroll', later, { passive: true });
  addEventListener('resize', later);
  place();
  return {
    clear() { scroller.removeEventListener('scroll', later); removeEventListener('resize', later); cancelAnimationFrame(waiting); },
    box: (i) => shown.get(i),
    top: (i) => tops[i],
    resize(changed) {
      const rows = Object.keys(changed).map(Number);
      for (const i of rows) heights[i] = changed[i];
      measure(Math.min(...rows));
      for (const [i, box] of shown) lay(box, i);
      place();
    },
  };
}
