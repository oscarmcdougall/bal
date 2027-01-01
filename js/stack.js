// The screens of each tab lie on each other, as in an iPhone app: a new one comes in from the right, and goes back with
// the arrow or by pulling from the left edge. Tabs keep their screens and how far those were scrolled.
const EASE = 'cubic-bezier(.32, .72, 0, 1)';
const TIME = 400, BEHIND = 30; // ms, and how far (%) the screen below moves along
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// draw(view) fills view.el; leave(view) is called when a screen is taken away; blocked() stops the edge swipe; settled(view) is told which screen lies on top.
export function createStack(host, { tabs, draw, leave, blocked, settled }) {
  const boxes = {};
  let tab = tabs[0], running = [];
  for (const name of tabs) {
    const box = Object.assign(document.createElement('div'), { className: 'tab' });
    const shade = Object.assign(document.createElement('div'), { className: 'shade' });
    box.append(shade);
    host.append(box);
    boxes[name] = { box, shade, views: [], stale: true };
  }
  const views = () => boxes[tab].views;
  const top = () => views().at(-1);

  function settle() {
    for (const [name, { box, views: list }] of Object.entries(boxes)) {
      box.classList.toggle('away', name !== tab);
      box.inert = name !== tab;
      list.forEach((view, i) => {
        view.el.classList.toggle('away', i < list.length - 1);
        view.el.inert = i < list.length - 1;
      });
    }
    settled?.(top());
  }
  function finish() { for (const a of running) a.finish(); running = []; }
  // Moves the top screen from one place to another (0 = in place, 100 = out on the right) with what lies below.
  function slide(upper, lower, from, to, time, done) {
    finish();
    lower.el.classList.remove('away');
    const { box, shade } = boxes[tab];
    box.insertBefore(shade, upper.el);
    const options = { duration: still() ? 0 : time, easing: EASE, fill: 'both' };
    const go = (el, frames) => el.animate(frames, options);
    running = [
      go(upper.el, [{ transform: `translateX(${from}%)` }, { transform: `translateX(${to}%)` }]),
      go(lower.el, [{ transform: `translateX(${(from - 100) * BEHIND / 100}%)` }, { transform: `translateX(${(to - 100) * BEHIND / 100}%)` }]),
      go(shade, [{ opacity: 1 - from / 100 }, { opacity: 1 - to / 100 }]),
    ];
    const mine = running;
    mine[0].onfinish = () => { done?.(); settle(); for (const a of mine) a.cancel(); if (running === mine) running = []; };
  }
  function add(view, name = tab) {
    view.el = Object.assign(document.createElement('section'), { className: 'screen' });
    boxes[name].box.append(view.el);
    boxes[name].views.push(view);
  }
  function remove(view) {
    const list = boxes[tab].views;
    list.splice(list.indexOf(view), 1);
    leave(view);
    view.el.remove();
  }

  const stack = {
    get tab() { return tab; },
    top, views,
    all: () => Object.fromEntries(tabs.map((name) => [name, boxes[name].views])),
    add,
    open(view) {
      finish();
      const below = top();
      add(view);
      draw(view);
      settle();
      slide(view, below, 100, 0, TIME);
    },
    back(from = 0, time = TIME) {
      finish();
      if (views().length < 2) return;
      const view = top(), below = views().at(-2);
      draw(below);
      view.el.inert = true;
      slide(view, below, from, 100, time, () => remove(view));
    },
    // Without movement, for when a screen's subject has gone.
    drop(view) { finish(); remove(view); settle(); },
    select(name) {
      finish();
      if (name === tab) return;
      tab = name;
      if (boxes[tab].stale) stack.render();
      settle();
    },
    render() {
      for (const name of tabs) boxes[name].stale = name !== tab;
      for (const view of [...views()]) draw(view);
      settle();
    },
  };

  // ---- Pulling back from the left edge ----
  let drag = null;
  host.addEventListener('touchstart', (e) => {
    const touch = e.touches[0];
    if (drag || e.touches.length > 1 || touch.clientX - host.getBoundingClientRect().left > 24 || views().length < 2 || running.length || blocked()) return;
    drag = { x: touch.clientX, y: touch.clientY, on: false, view: top(), below: views().at(-2), width: host.clientWidth, last: [[e.timeStamp, touch.clientX]] };
  }, { passive: true });
  host.addEventListener('touchmove', (e) => {
    if (!drag) return;
    const touch = e.touches[0];
    const dx = touch.clientX - drag.x, dy = touch.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (dx <= Math.abs(dy)) { drag = null; return; }
      drag.on = true;
      drag.below.el.classList.remove('away');
      boxes[tab].box.insertBefore(boxes[tab].shade, drag.view.el);
    }
    if (e.cancelable) e.preventDefault();
    drag.part = Math.max(0, Math.min(1, dx / drag.width));
    drag.last = [...drag.last.slice(-4), [e.timeStamp, touch.clientX]];
    drag.view.el.style.transform = `translateX(${drag.part * 100}%)`;
    drag.below.el.style.transform = `translateX(${(drag.part - 1) * BEHIND}%)`;
    boxes[tab].shade.style.opacity = 1 - drag.part;
  }, { passive: false });
  const end = (e) => {
    if (!drag) return;
    const { on, view, below, part, last, width } = drag;
    drag = null;
    if (!on) return;
    for (const el of [view.el, below.el]) el.style.transform = '';
    boxes[tab].shade.style.opacity = '';
    const speed = (last.at(-1)[1] - last[0][1]) / Math.max(1, last.at(-1)[0] - last[0][0]); // points per ms
    const away = e.type === 'touchend' && (speed > 0.3 || (part > 0.5 && speed > -0.3));
    const left = (away ? 1 - part : part) * width;
    const time = Math.max(160, Math.min(TIME, speed > 0.3 ? (left / speed) * 2 : TIME));
    if (away) stack.back(part * 100, time);
    else slide(view, below, part * 100, 0, time);
  };
  host.addEventListener('touchend', end);
  host.addEventListener('touchcancel', end);
  return stack;
}
