const BASE_LENGTH = 16;
const RADIUS = 435;
const AMPLITUDE = 58;
const VISIBILITY_MARGIN = 460;
const smooth = (x: number) => x * x * (3 - 2 * x);
export function initRails() {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const rail of document.querySelectorAll<HTMLElement>('[data-rail]')) {
    if (rail.dataset.ready) continue;
    const canvas = rail.querySelector('canvas')!;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    const top = rail.dataset.rail === 'top';
    let width = 0,
      height = 0,
      dpr = 1,
      step = 12,
      values = new Float32Array();
    let pointer: { x: number; y: number } | null = null;
    let visible = true,
      raf = 0,
      last = 0;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;
      for (let i = 0; i < values.length; i++) {
        const x = (width - (values.length - 1) * step) / 2 + i * step;
        const shift = values[i];
        const xx = (Math.round(x * dpr) + 0.5) / dpr;
        const len = BASE_LENGTH + shift;
        ctx.strokeStyle = `rgba(205,211,224,${0.23 + (0.51 * shift) / AMPLITUDE})`;
        ctx.beginPath();
        ctx.moveTo(xx, top ? 0 : height);
        ctx.lineTo(xx, top ? len : height - len);
        ctx.stroke();
      }
    };
    const reset = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      values.fill(0);
      draw();
    };
    const resize = () => {
      width = rail.clientWidth;
      height = rail.clientHeight;
      dpr = Math.min(devicePixelRatio || 1, 2);
      step = width < 600 ? 10 : 12;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      values = new Float32Array(Math.max(1, Math.floor(width / step)));
      reset();
      rail.dataset.ready = 'true';
    };
    const update = (now: number) => {
      raf = 0;
      if (!visible || document.hidden || !fine.matches || reduced.matches)
        return reset();
      // Exponential relaxation is stable at arbitrary timesteps. Use elapsed
      // wall time so a delayed animation frame does not stretch the decay.
      const dt = Math.min(0.5, Math.max(0.001, (now - last) / 1000));
      last = now;
      const rect = rail.getBoundingClientRect();
      let moving = false;
      for (let i = 0; i < values.length; i++) {
        const x =
          rect.left + (width - (values.length - 1) * step) / 2 + i * step;
        const y = top ? rect.top + 8 : rect.bottom - 8;
        const distance = pointer
          ? Math.hypot(x - pointer.x, (y - pointer.y) * 1.12)
          : Infinity;
        const target = AMPLITUDE * smooth(Math.max(0, 1 - distance / RADIUS));
        const tau = target > values[i] ? 0.052 : 0.102;
        const diff = target - values[i];
        values[i] =
          Math.abs(diff) < 0.035
            ? target
            : values[i] + diff * (1 - Math.exp(-dt / tau));
        if (Math.abs(target - values[i]) > 0.035) moving = true;
        else values[i] = target;
      }
      draw();
      if (moving) raf = requestAnimationFrame(update);
    };
    function wake() {
      if (
        raf ||
        !visible ||
        document.hidden ||
        reduced.matches ||
        !fine.matches
      )
        return;
      last = performance.now();
      raf = requestAnimationFrame(update);
    }
    const clear = () => {
      pointer = null;
      wake();
    };
    window.addEventListener(
      'pointermove',
      (ev) => {
        if (ev.pointerType === 'touch' || !fine.matches || reduced.matches)
          return;
        const rect = rail.getBoundingClientRect(),
          edge = top ? rect.top : rect.bottom;
        if (
          rect.bottom >= -VISIBILITY_MARGIN &&
          rect.top <= innerHeight + VISIBILITY_MARGIN
        )
          visible = true;
        if (!visible) return;
        if (Math.abs(ev.clientY - edge) < RADIUS + 16)
          pointer = { x: ev.clientX, y: ev.clientY };
        else if (pointer) pointer = null;
        else return;
        wake();
      },
      { passive: true },
    );
    document.addEventListener('pointerleave', clear);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', () => {
      pointer = null;
      reset();
    });
    window.addEventListener('scroll', clear, { passive: true });
    reduced.addEventListener('change', () => {
      pointer = null;
      reset();
    });
    fine.addEventListener('change', () => {
      pointer = null;
      reset();
    });
    new ResizeObserver(resize).observe(rail);
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) {
          pointer = null;
          reset();
        }
      },
      { rootMargin: `${VISIBILITY_MARGIN}px` },
    ).observe(rail);
    resize();
  }
}
