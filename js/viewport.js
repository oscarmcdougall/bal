// The Home Screen app on iOS can get a viewport that is short by exactly the status bar, although the page is drawn from
// the very top: everything that hangs on the bottom then ends that much too high. --short is what is missing.

export function shortfall({ standalone, portrait, screenHeight, innerHeight, topInset, typing, previous = 0 }) {
  if (!standalone || !portrait) return 0;
  const missing = screenHeight - innerHeight;
  if (Math.abs(missing - topInset) <= 1 && topInset >= 20) return missing;
  // Something else (a keyboard, say) changed the height: that is no news about the bottom of the screen.
  return typing && missing > 1 ? previous : 0;
}

const typing = () => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '');

const measure = (className) => document.body.appendChild(Object.assign(document.createElement('div'), { className }));

// One line to read off the phone when something doesn't reach the edge.
export function screenLine(standalone) {
  const height = (className) => { const el = measure(className); const px = Math.round(el.getBoundingClientRect().height * 10) / 10; el.remove(); return px; };
  const short = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--short')) || 0;
  return `Window ${innerWidth} × ${innerHeight}, screen ${screen.width} × ${screen.height}, root ${document.documentElement.offsetHeight}, 100vh ${height('inset-probe vh')}, `
    + `top ${height('inset-probe raw-top')}, bottom ${height('inset-probe raw-bottom')}, short ${short}, ${standalone ? 'Home Screen app' : 'browser'}`;
}

export function fitScreen(standalone) {
  const root = document.documentElement;
  root.classList.toggle('installed', standalone);
  const probe = measure('inset-probe');
  let short = 0;
  const fit = () => {
    short = shortfall({
      standalone, portrait: innerHeight > innerWidth, screenHeight: Math.max(screen.height, screen.width), innerHeight,
      topInset: probe.offsetHeight, typing: typing(), previous: short,
    });
    const covered = visualViewport ? innerHeight - visualViewport.height : 0;
    root.style.setProperty('--short', `${short}px`);
    // Where sheets stand: on the keyboard, or on the bottom of the screen.
    root.style.setProperty('--lift', `${covered > 80 && typing() ? covered : -short}px`);
  };
  for (const type of ['resize', 'orientationchange', 'pageshow']) addEventListener(type, fit);
  document.addEventListener('visibilitychange', fit);
  document.addEventListener('focusout', () => setTimeout(fit, 50));
  visualViewport?.addEventListener('resize', fit);
  fit();
}
