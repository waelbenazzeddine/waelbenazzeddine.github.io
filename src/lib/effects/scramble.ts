const DURATION = 260;
const STEP = 34;
const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-';
export function initScrambles() {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    '[data-scramble]',
  )) {
    if (link.dataset.ready) continue;
    const label = link.querySelector<HTMLElement>('[data-label]');
    const overlay = link.querySelector<HTMLElement>('.alter');
    if (!label || !overlay) continue;
    link.dataset.ready = 'true';
    const original = label.textContent ?? '';
    let frame = 0,
      last = -Infinity;
    function reset() {
      cancelAnimationFrame(frame);
      link.removeAttribute('data-active');
      overlay!.textContent = '';
    }
    function start() {
      reset();
      if (!fine.matches || reduced.matches) return;
      const began = performance.now();
      last = -Infinity;
      link.dataset.active = '';
      function render(now: number) {
        const progress = Math.min(1, (now - began) / DURATION);
        if (progress === 1) return reset();
        if (now - last >= STEP) {
          last = now;
          overlay!.textContent = Array.from(original)
            .map((char, index) => {
              if (char === ' ' || index / original.length < progress)
                return char;
              if (Math.random() < 0.18) return char;
              return glyphs[Math.floor(Math.random() * glyphs.length)];
            })
            .join('');
        }
        frame = requestAnimationFrame(render);
      }
      frame = requestAnimationFrame(render);
    }
    link.addEventListener('pointerenter', start);
    link.addEventListener('pointerleave', reset);
    reduced.addEventListener('change', reset);
    window.addEventListener('pagehide', reset);
  }
}
