// Amounts are whole cents everywhere; these are the only places that turn them into text and back.
const DOLLARS = { NZD: '$', AUD: 'A$', USD: 'US$' };

export function formatCents(cents, currency = 'NZD') {
  const abs = Math.abs(cents);
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+$)/g, ',');
  const sign = cents < 0 ? '-' : '';
  return `${sign}${DOLLARS[currency] ?? `${currency} `}${whole}.${String(abs % 100).padStart(2, '0')}`;
}

export function formatDelta(cents, currency) {
  return (cents > 0 ? '+' : '') + formatCents(cents, currency);
}

// Returns whole cents, or null when the text isn't an amount. Never goes through floating point.
export function parseCents(text) {
  let s = String(text).trim().replace(/[\s$]/g, '').replace(/^[−–]/, '-');
  // Some iPhone regions have a comma as the decimal key: "6,35".
  if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  const m = /^(-?)(\d{1,3}(?:,\d{3})+|\d*)(?:\.(\d{0,2}))?$/.exec(s);
  if (!m || (!m[2] && !m[3])) return null;
  const cents = Number((m[2] || '0').replace(/,/g, '')) * 100 + Number((m[3] || '').padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return null;
  return m[1] && cents ? -cents : cents;
}
