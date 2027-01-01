// Opening and shutting a movement: a drawer that comes out from under its line. The sums only; js/app.js draws, js/rows.js moves the rows.
// A fold is { p, to, from, since }: p is how far it is open now (0 to 1), to where it goes, from and since where and when it last turned.
export const TIME = 320; // ms, all the way
const ease = (t) => 1 - (1 - t) ** 3; // off at once, then slowing down, as a list on the iPhone

export const startFold = (open) => ({ p: open ? 1 : 0, to: open ? 1 : 0, from: open ? 1 : 0, since: null });
// The other way, from where it is; also halfway.
export function turnFold(fold, open) { Object.assign(fold, { to: open ? 1 : 0, from: fold.p, since: null }); }
// To the moment `now`; the first one after a turn starts the clock. still: no movement, it is there at once. Returns whether it has arrived.
export function stepFold(fold, now, still = false) {
  fold.since ??= now;
  const t = still || fold.from === fold.to ? 1 : Math.min(1, Math.max(0, (now - fold.since) / TIME));
  fold.p = t === 1 ? fold.to : fold.from + (fold.to - fold.from) * ease(t);
  return t === 1;
}

// How far the list has to scroll back while a row that is `top` points from the window's upper edge shuts and loses `less` points: as much
// as it loses above that edge. So nothing jumps, and the row that was touched doesn't leave the window. Nothing when the row lies in view.
export const scrollBack = (top, less) => Math.min(less, Math.max(0, -top));
