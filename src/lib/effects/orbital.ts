// Whisper-slow Keplerian orbital ephemeris marker synced to Orbit 0 of plate-orbital-desktop.webp.
// Solves Kepler's equation M = E - e sin(E) via Newton-Raphson so angular speed obeys Kepler's 2nd law.
export function initOrbitalBeacon(root: HTMLElement) {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dot = root.querySelector<SVGCircleElement>('[data-beacon-core]');
  const glow = root.querySelector<SVGCircleElement>('[data-beacon-glow]');
  if (!dot || !glow) return;

  // Exact Orbit 0 projection constants matching scripts/generate-plates.py (1920x1140)
  const a = 0.56,
    e = 0.54,
    inc = (62 * Math.PI) / 180,
    om = (20 * Math.PI) / 180,
    Om = (-27 * Math.PI) / 180;
  const camDist = 6.0,
    scale = 700,
    fx = 0.76 * 1920,
    fy = 0.25 * 1140;
  const cO = Math.cos(Om),
    sO = Math.sin(Om),
    co = Math.cos(om),
    so = Math.sin(om),
    ci = Math.cos(inc),
    si = Math.sin(inc);
  const Px = cO * co - sO * so * ci,
    Py = sO * co + cO * so * ci,
    Pz = so * si;
  const Qx = -cO * so - sO * co * ci,
    Qy = -sO * so + cO * co * ci,
    Qz = co * si;
  const periodMs = 88000;
  const phase0 = 5.45; // Start near bright periapsis sweep

  let raf = 0,
    visible = true;
  const start = performance.now();

  function positionAt(elapsedMs: number) {
    const M = (phase0 + (elapsedMs / periodMs) * Math.PI * 2) % (Math.PI * 2);
    let E = M;
    for (let i = 0; i < 4; i++) {
      E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    }
    const xOrb = a * (Math.cos(E) - e);
    const yOrb = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const X = xOrb * Px + yOrb * Qx;
    const Y = xOrb * Py + yOrb * Qy;
    const Z = xOrb * Pz + yOrb * Qz;
    const persp = camDist / (camDist - Z);
    const px = fx + X * scale * persp;
    const py = fy - Y * scale * persp;
    const r = a * (1 - e * Math.cos(E));
    const peri = 1 - 0.55 * ((r - a * (1 - e)) / (2 * a * e));
    const opacity = Math.max(0.18, Math.min(0.92, peri));
    dot!.setAttribute('cx', px.toFixed(2));
    dot!.setAttribute('cy', py.toFixed(2));
    dot!.setAttribute('opacity', opacity.toFixed(3));
    glow!.setAttribute('cx', px.toFixed(2));
    glow!.setAttribute('cy', py.toFixed(2));
    glow!.setAttribute('opacity', (opacity * 0.45).toFixed(3));
  }

  function tick(now: number) {
    raf = 0;
    if (!visible || document.hidden || reduced.matches || !fine.matches) return;
    positionAt(now - start);
    raf = requestAnimationFrame(tick);
  }

  function sync() {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    positionAt(0);
    if (visible && !document.hidden && !reduced.matches && fine.matches) {
      raf = requestAnimationFrame(tick);
    }
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(root);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  fine.addEventListener('change', sync);
  sync();
}
