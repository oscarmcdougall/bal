import { formatCents } from './money.js';

// points: [{ time, value }], oldest first. One stepped line: an amount holds until the next change, so nothing is drawn that wasn't entered.
const W = 329, H = 168, L = 2, R = 72, TOP = 12, BOTTOM = 24;

const dayLabel = (t, sameDay) => new Date(t).toLocaleString('en-NZ', sameDay ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short' });

function layout(points) {
  const times = points.map((p) => p.time);
  const values = points.map((p) => p.value);
  const t0 = times[0], t1 = times[times.length - 1];
  const low = Math.min(...values), high = Math.max(...values);
  let lo = low, hi = high;
  const pad = Math.max(1, (hi - lo) * 0.12);
  lo -= pad; hi += pad;
  const x = (t) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (v) => TOP + ((hi - v) / (hi - lo)) * (H - TOP - BOTTOM);
  return { times, xs: times.map(x), ys: values.map(y), low, high, y, zero: lo < 0 && hi > 0 ? y(0) : null };
}

export function chartHtml(points, label, currency) {
  const { times, xs, ys, low, high, y, zero } = layout(points);
  const path = xs.map((x, i) => (i ? `H${x.toFixed(1)}V${ys[i].toFixed(1)}` : `M${x.toFixed(1)} ${ys[i].toFixed(1)}`)).join('');
  const n = xs.length - 1;
  const sameDay = new Date(times[0]).toDateString() === new Date(times[n]).toDateString();
  const base = H - BOTTOM;
  const edge = W - R + 10;
  // The highest and lowest amount stand beside the line, so its scale is readable without touching it.
  const marks = [...new Set([high, low])].map((v) => `<text x="${W}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${formatCents(v, currency)}</text>`).join('');
  const showZero = zero !== null && Math.min(Math.abs(zero - y(high)), Math.abs(zero - y(low))) > 14;
  return `<div class="chart" data-chart role="img" aria-label="${label}">
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <path class="axis" d="M0 ${base}H${edge}"/>
      ${zero === null ? '' : `<path class="axis zero" d="M0 ${zero.toFixed(1)}H${edge}"/>${showZero ? `<text x="${W}" y="${(zero + 4).toFixed(1)}" text-anchor="end">${formatCents(0, currency)}</text>` : ''}`}
      ${marks}
      <path class="line" d="${path}"/>
      <path class="cross" d="M0 ${TOP - 6}V${base}" hidden/>
      <circle class="dot" cx="${xs[n].toFixed(1)}" cy="${ys[n].toFixed(1)}" r="4.5"/>
      <text x="0" y="${H - 5}">${dayLabel(times[0], sameDay)}</text>
      <text x="${edge}" y="${H - 5}" text-anchor="end">${dayLabel(times[n], sameDay)}</text>
    </svg></div>`;
}

// Slide a finger along the line: show(point) for the nearest change, show(null) when let go.
export function bindChart(element, points, show) {
  const { xs, ys } = layout(points);
  const cross = element.querySelector('.cross'), dot = element.querySelector('.dot');
  const place = (i) => { dot.setAttribute('cx', xs[i]); dot.setAttribute('cy', ys[i]); cross.setAttribute('transform', `translate(${xs[i]} 0)`); };
  const move = (event) => {
    const box = element.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * W;
    let best = 0;
    xs.forEach((x, i) => { if (Math.abs(x - at) <= Math.abs(xs[best] - at)) best = i; });
    cross.removeAttribute('hidden');
    place(best);
    show(points[best]);
  };
  const end = () => { cross.setAttribute('hidden', ''); place(xs.length - 1); show(null); };
  element.addEventListener('pointerdown', move);
  element.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) element.addEventListener(type, end);
}
