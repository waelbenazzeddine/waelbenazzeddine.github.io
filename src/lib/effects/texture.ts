export function initTexture() {
  const el = document.querySelector<HTMLElement>('[data-texture]');
  if (!el) return;
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let x = -400,
    y = -400,
    px = x,
    py = y,
    level = 0,
    target = 0,
    raf = 0,
    last = 0,
    timeout = 0;
  function paint(now: number) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const f = 1 - Math.exp(-dt / 0.025);
    px += (x - px) * f;
    py += (y - py) * f;
    level +=
      (target - level) * (1 - Math.exp(-dt / (target > level ? 0.055 : 0.13)));
    if (Math.abs(level - target) < 0.003) level = target;
    el!.style.transform = `translate3d(${px - 150}px,${py - 150}px,0)`;
    el!.style.opacity = level.toFixed(3);
    if (
      Math.abs(px - x) > 0.1 ||
      Math.abs(py - y) > 0.1 ||
      Math.abs(level - target) > 0.003
    )
      raf = requestAnimationFrame(paint);
  }
  function wake() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(paint);
  }
  const fade = () => {
    target = 0;
    clearTimeout(timeout);
    wake();
  };
  function reset() {
    cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(timeout);
    level = target = 0;
    el!.style.opacity = '0';
  }
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!fine.matches || reduced.matches || e.pointerType === 'touch') return;
      if (level < 0.005) {
        px = e.clientX;
        py = e.clientY;
      }
      x = e.clientX;
      y = e.clientY;
      // In reading and media areas reveal only a faint grain; keep foreground legible.
      const dense = (e.target as Element | null)?.closest(
        'p, article, .project-media, .lunar-stage, nav, a, button',
      );
      target = dense?.matches('article, .project-media, .lunar-stage')
        ? 0
        : dense
          ? 0.045
          : 0.19;
      wake();
      clearTimeout(timeout);
      timeout = window.setTimeout(fade, 220);
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', fade);
  window.addEventListener('scroll', fade, { passive: true });
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);
  reduced.addEventListener('change', reset);
  fine.addEventListener('change', reset);
}
