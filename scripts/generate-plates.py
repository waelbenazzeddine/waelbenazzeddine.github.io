"""Deterministic procedural generator for Lunar Atlas secondary-page scientific plates.

Generates RGBA WebP plates (transparent obsidian void so the page #030304 ground
and WebGL2 cursor fluid remain seamless) into public/assets/:
  - All Works  : plate-orbital-{desktop,mobile}.webp  (3D confocal Keplerian trajectories)
  - CV         : plate-orion-{desktop,mobile}.webp    (Verified J2000 Orion's Belt Moffat PSF)
  - Laboratory : plate-landscape-{desktop,light2-desktop,mobile}.webp
                 (Ray-marched oblique relief + selective contours of analytical loss L(x, y))
"""

import math
import os
import time
import numpy as np
from PIL import Image, ImageFilter

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(REPO_ROOT, "public", "assets")
os.makedirs(OUT_DIR, exist_ok=True)


def save_rgba_webp(rgb: np.ndarray, alpha: np.ndarray, path: str, quality: int = 88):
    a = np.nan_to_num(np.clip(alpha, 0.0, 1.0), nan=0.0)
    rgb_c = np.nan_to_num(np.clip(rgb, 0.0, 1.0), nan=0.0)
    rgba = np.empty((a.shape[0], a.shape[1], 4), dtype=np.uint8)
    rgba[..., 0] = np.round(rgb_c[..., 0] * 255.0).astype(np.uint8)
    rgba[..., 1] = np.round(rgb_c[..., 1] * 255.0).astype(np.uint8)
    rgba[..., 2] = np.round(rgb_c[..., 2] * 255.0).astype(np.uint8)
    rgba[..., 3] = np.round(a * 255.0).astype(np.uint8)
    Image.fromarray(rgba, mode="RGBA").save(path, format="WEBP", quality=quality, method=6)
    kb = os.path.getsize(path) / 1024.0
    print(f"Saved {os.path.basename(path)} ({a.shape[1]}x{a.shape[0]}, {kb:.1f} kB)", flush=True)


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def edge_fade_mask(w: int, h: int, top=0.06, bottom=0.18, left=0.04, right=0.04):
    y = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    x = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    m = np.ones((h, w), dtype=np.float32)
    if top > 0:
        m *= smoothstep(0.0, top, y)
    if bottom > 0:
        m *= 1.0 - smoothstep(1.0 - bottom, 1.0, y)
    if left > 0:
        m *= smoothstep(0.0, left, x)
    if right > 0:
        m *= 1.0 - smoothstep(1.0 - right, 1.0, x)
    return m


def gaussian_blur_f32(arr: np.ndarray, radius: float) -> np.ndarray:
    img = Image.fromarray(np.clip(arr * 255.0, 0, 255).astype(np.uint8), mode="L")
    blurred = img.filter(ImageFilter.GaussianBlur(radius=radius))
    return np.asarray(blurred, dtype=np.float32) / 255.0


# =============================================================================
# 1. ALL WORKS — ORBITAL MECHANICS (Confocal 3D Keplerian Trajectories)
# =============================================================================
# Orbit 0 parameters are mirrored in src/lib/effects/orbital.ts for the whisper-slow
# Keplerian ephemeris marker (exact same projection & viewBox 1920x1140).
DESKTOP_ORBITS = [
    # (a, e, inc_deg, omega_deg, Omega_deg, width_px, peak_lum, phase_light, warm_bias)
    (0.56, 0.54, 62.0, 20.0, -27.0, 1.16, 0.88, 355.0, 0.14),
    (0.95, 0.74, 54.0, 6.0, -21.0, 1.04, 0.72, 12.0, -0.08),
    (1.52, 0.82, 67.0, 36.0, -33.0, 0.94, 0.62, 342.0, 0.06),
    (2.40, 0.87, 57.0, 15.0, -24.0, 0.88, 0.54, 4.0, -0.10),
    (3.20, 0.89, 63.0, 28.0, -29.0, 0.82, 0.44, 350.0, 0.02),
]


def sample_kepler_3d(a, e, inc_deg, omega_deg, Omega_deg, n_samples=3400):
    nu = np.linspace(0.0, 2.0 * np.pi, n_samples, endpoint=False, dtype=np.float64)
    p = a * (1.0 - e * e)
    r = p / (1.0 + e * np.cos(nu))
    x_orb = r * np.cos(nu)
    y_orb = r * np.sin(nu)

    inc = math.radians(inc_deg)
    om = math.radians(omega_deg)
    Om = math.radians(Omega_deg)

    cO, sO = math.cos(Om), math.sin(Om)
    co, so = math.cos(om), math.sin(om)
    ci, si = math.cos(inc), math.sin(inc)

    Px = cO * co - sO * so * ci
    Py = sO * co + cO * so * ci
    Pz = so * si
    Qx = -cO * so - sO * co * ci
    Qy = -sO * so + cO * co * ci
    Qz = co * si

    X = x_orb * Px + y_orb * Qx
    Y = x_orb * Py + y_orb * Qy
    Z = x_orb * Pz + y_orb * Qz
    return X, Y, Z, nu, r


def project_points(X, Y, Z, cam_dist, scale, fx, fy):
    persp = cam_dist / (cam_dist - Z)
    px = fx + X * scale * persp
    py = fy - Y * scale * persp
    return px, py, persp


def render_orbital_plate(w, h, focus_xy, scale, cam_dist, orbits, text_quiet_boxes, glints, edge_margins, seed):
    rng = np.random.default_rng(seed)
    intensity = np.zeros((h, w), dtype=np.float32)
    warmth = np.zeros((h, w), dtype=np.float32)

    fx = focus_xy[0] * w
    fy = focus_xy[1] * h

    for orb in orbits:
        a, e, inc, om, Om, width_px, peak_lum, phase_light, warm_bias = orb
        X, Y, Z, nu, r = sample_kepler_3d(a, e, inc, om, Om)
        px, py, persp = project_points(X, Y, Z, cam_dist, scale, fx, fy)

        dx = np.roll(px, -1) - px
        dy = np.roll(py, -1) - py
        ds = np.hypot(dx, dy)

        r_min = a * (1.0 - e)
        r_max = a * (1.0 + e)
        norm_r = np.clip((r - r_min) / max(r_max - r_min, 1e-6), 0.0, 1.0)
        peri_factor = 1.0 - 0.56 * (norm_r ** 0.68)
        ang_light = np.clip(0.52 + 0.48 * np.cos(nu - math.radians(phase_light)), 0.0, 1.0) ** 1.15
        depth_factor = np.clip(0.58 + 0.42 * (persp - 0.72) / 0.55, 0.22, 1.18)
        lum = (peak_lum * peri_factor * (0.18 + 0.82 * ang_light) * depth_factor).astype(np.float32)

        margin = 16
        vis = (px >= -margin) & (px < w + margin) & (py >= -margin) & (py < h + margin)
        idxs = np.nonzero(vis)[0]
        if len(idxs) == 0:
            continue

        sub_x, sub_y, sub_l = [], [], []
        max_jump = max(w, h) * 0.25
        for idx in idxs:
            seg_len = ds[idx]
            if seg_len <= 0.001 or seg_len > max_jump:
                continue
            nxt = (idx + 1) % len(px)
            steps = max(1, int(math.ceil(seg_len / 0.55)))
            t = np.linspace(0.0, 1.0, steps, endpoint=False, dtype=np.float32)
            sub_x.append(px[idx] + (px[nxt] - px[idx]) * t)
            sub_y.append(py[idx] + (py[nxt] - py[idx]) * t)
            sub_l.append(lum[idx] + (lum[nxt] - lum[idx]) * t)

        if not sub_x:
            continue
        sx, sy, sl = np.concatenate(sub_x), np.concatenate(sub_y), np.concatenate(sub_l)
        ix, iy = np.floor(sx).astype(np.int32), np.floor(sy).astype(np.int32)
        fx_loc, fy_loc = sx - ix, sy - iy

        sig_c = max(0.55, width_px * 0.64)
        inv2sc = 1.0 / (2.0 * sig_c * sig_c)

        for oy in (-1, 0, 1):
            yy = iy + oy
            valid_y = (yy >= 0) & (yy < h)
            dy2 = (oy - fy_loc) ** 2
            for ox in (-1, 0, 1):
                xx = ix + ox
                valid = valid_y & (xx >= 0) & (xx < w)
                if not np.any(valid):
                    continue
                d2 = (ox - fx_loc[valid]) ** 2 + dy2[valid]
                wgt = np.exp(-d2 * inv2sc) * sl[valid]
                np.maximum.at(intensity, (yy[valid], xx[valid]), wgt)
                if warm_bias != 0.0:
                    np.add.at(warmth, (yy[valid], xx[valid]), wgt * warm_bias * 0.35)

    halo = gaussian_blur_f32(intensity, radius=3.2) * 0.40 + gaussian_blur_f32(intensity, radius=11.0) * 0.14

    yy_grid, xx_grid = np.mgrid[0:h, 0:w].astype(np.float32)
    glint_layer = np.zeros((h, w), dtype=np.float32)
    for orb_idx, nu_deg, glint_lum in glints:
        a, e, inc, om, Om, *_ = orbits[orb_idx]
        X, Y, Z, _, _ = sample_kepler_3d(a, e, inc, om, Om, n_samples=720)
        k = int(round((nu_deg % 360.0) / 360.0 * 720)) % 720
        gx, gy, _ = project_points(X[k], Y[k], Z[k], cam_dist, scale, fx, fy)
        if 8 <= gx < w - 8 and 8 <= gy < h - 8:
            r2 = (xx_grid - gx) ** 2 + (yy_grid - gy) ** 2
            core = glint_lum * np.power(1.0 + r2 / (1.45 * 1.45), -2.8)
            aureole = glint_lum * 0.24 * np.power(1.0 + r2 / (7.5 * 7.5), -1.8)
            glint_layer = np.maximum(glint_layer, core + aureole)

    fine_grain = rng.normal(0.0, 1.0, (h, w)).astype(np.float32)
    fine_grain = 0.72 * fine_grain + 0.14 * np.roll(fine_grain, 1, axis=1) + 0.14 * np.roll(fine_grain, 1, axis=0)
    grain_mod = 1.0 + 0.28 * fine_grain * smoothstep(0.04, 0.36, intensity)

    combined = np.clip(intensity * grain_mod + halo * (1.0 + 0.18 * fine_grain) + glint_layer, 0.0, 1.0)
    x_norm, y_norm = xx_grid / w, yy_grid / h
    attenuation = edge_fade_mask(w, h, *edge_margins)
    for cx, cy, rx, ry, min_keep in text_quiet_boxes:
        d = np.hypot((x_norm - cx) / rx, (y_norm - cy) / ry)
        attenuation *= min_keep + (1.0 - min_keep) * smoothstep(0.55, 1.35, d)

    alpha = np.where(combined * attenuation > 0.004, np.clip(combined * attenuation, 0.0, 0.94), 0.0)
    w_t = np.clip(warmth, -0.35, 0.35)
    rgb = np.zeros((h, w, 3), dtype=np.float32)
    rgb[..., 0] = np.clip(0.85 + 0.08 * w_t + 0.08 * glint_layer, 0.0, 1.0)
    rgb[..., 1] = np.clip(0.88 + 0.04 * w_t + 0.07 * glint_layer, 0.0, 1.0)
    rgb[..., 2] = np.clip(0.94 - 0.05 * w_t + 0.05 * glint_layer, 0.0, 1.0)
    return rgb, alpha


def generate_orbital():
    quiet_d = [
        (0.23, 0.19, 0.24, 0.17, 0.16),
        (0.54, 0.68, 0.36, 0.34, 0.20),
    ]
    glints_d = [(1, 32.0, 0.68), (2, 298.0, 0.58)]
    rgb, a = render_orbital_plate(
        1920, 1140, (0.76, 0.25), 700.0, 6.0, DESKTOP_ORBITS, quiet_d, glints_d,
        edge_margins=(0.0, 0.24, 0.0, 0.0), seed=211,
    )
    save_rgba_webp(rgb, a, os.path.join(OUT_DIR, "plate-orbital-desktop.webp"), quality=90)

    orbits_m = [
        (0.56, 0.54, 62.0, 20.0, -27.0, 1.25, 0.96, 355.0, 0.14),
        (0.95, 0.74, 54.0, 6.0, -21.0, 1.12, 0.84, 12.0, -0.08),
        (1.52, 0.82, 67.0, 36.0, -33.0, 1.00, 0.72, 342.0, 0.06),
        (2.40, 0.87, 57.0, 15.0, -24.0, 0.92, 0.62, 4.0, -0.10),
    ]
    quiet_m = [
        (0.32, 0.36, 0.42, 0.22, 0.22),
        (0.50, 0.80, 0.52, 0.32, 0.18),
    ]
    rgb, a = render_orbital_plate(
        840, 900, (0.86, 0.20), 425.0, 6.0, orbits_m, quiet_m, [(0, 326.0, 0.92), (1, 24.0, 0.68)],
        edge_margins=(0.08, 0.28, 0.0, 0.0), seed=212,
    )
    save_rgba_webp(rgb, a, os.path.join(OUT_DIR, "plate-orbital-mobile.webp"), quality=90)


# =============================================================================
# 2. CV — ORION'S BELT (Verified J2000 Coordinates + Physical Moffat PSF)
# =============================================================================
# Hipparcos / Bright Star Catalogue J2000:
# Alnitak (ζ Ori): RA 05h40m45.5s (85.1897°), Dec -01°56'33" (-1.9426°), V = 1.77
# Alnilam (ε Ori): RA 05h36m12.8s (84.0534°), Dec -01°12'07" (-1.2019°), V = 1.69
# Mintaka (δ Ori): RA 05h32m00.4s (83.0017°), Dec -00°17'57" (-0.2991°), V = 2.23
ORION_J2000 = [
    ("Alnitak", 85.1897, -1.9426, 1.77, (0.89, 0.94, 1.00)),
    ("Alnilam", 84.0534, -1.2019, 1.69, (0.93, 0.96, 1.00)),
    ("Mintaka", 83.0017, -0.2991, 2.23, (0.84, 0.90, 0.99)),
]


def render_orion_plate(w, h, center_xy, span_px, tilt_deg, diffraction, halo_scale, seed):
    rng = np.random.default_rng(seed)
    ra0, dec0 = ORION_J2000[1][1], ORION_J2000[1][2]
    cos_dec0 = math.cos(math.radians(dec0))

    pts = [
        (name, -(ra - ra0) * cos_dec0, dec - dec0, vmag, tint)
        for name, ra, dec, vmag, tint in ORION_J2000
    ]
    ang_span = math.hypot(pts[2][1] - pts[0][1], pts[2][2] - pts[0][2])
    px_per_deg = span_px / ang_span

    rot = math.radians(tilt_deg)
    cr, sr = math.cos(rot), math.sin(rot)
    cx0, cy0 = center_xy[0] * w, center_xy[1] * h

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    grain = rng.normal(0.0, 1.0, (h, w)).astype(np.float32)
    grain = 0.74 * grain + 0.13 * np.roll(grain, 1, axis=1) + 0.13 * np.roll(grain, 1, axis=0)

    accum_rgb = np.zeros((h, w, 3), dtype=np.float32)
    accum_lum = np.zeros((h, w), dtype=np.float32)
    csp, ssp = math.cos(math.radians(15.0)), math.sin(math.radians(15.0))

    for _, dx_deg, dy_deg, vmag, tint in pts:
        sx = cx0 + (dx_deg * cr - dy_deg * sr) * px_per_deg
        sy = cy0 - (dx_deg * sr + dy_deg * cr) * px_per_deg

        rel_flux = 10.0 ** (-0.4 * (vmag - 1.69))
        core_amp = 1.06 + 0.18 * rel_flux
        core_rad = 1.50 * (0.84 + 0.22 * rel_flux)
        inner_rad = 5.8 * halo_scale * (0.78 + 0.26 * rel_flux)
        outer_rad = 29.0 * halo_scale * (0.74 + 0.30 * rel_flux)

        dx, dy = xx - sx, yy - sy
        r2 = dx * dx + dy * dy
        r = np.sqrt(r2)

        core = core_amp * np.power(1.0 + r2 / (core_rad * core_rad), -3.3)
        inner = 0.36 * rel_flux * np.power(1.0 + r2 / (inner_rad * inner_rad), -2.3)
        outer = 0.088 * rel_flux * np.power(1.0 + r2 / (outer_rad * outer_rad), -1.8)
        outer *= np.clip(1.0 + 0.28 * grain * smoothstep(2.0, 20.0, r), 0.58, 1.42)
        outer *= 1.0 - smoothstep(outer_rad * 2.4, outer_rad * 4.2, r)

        spikes = np.zeros_like(core)
        if diffraction > 0.0:
            u = dx * csp + dy * ssp
            v = -dx * ssp + dy * csp
            sp_len = (20.0 + 14.0 * rel_flux) * halo_scale
            w_perp = 0.58
            s1 = np.exp(-(v * v) / (2.0 * w_perp * w_perp)) * np.exp(-np.abs(u) / sp_len)
            s2 = np.exp(-(u * u) / (2.0 * w_perp * w_perp)) * np.exp(-np.abs(v) / sp_len)
            spike_env = smoothstep(2.0, 5.0, r) * (1.0 - smoothstep(sp_len * 1.3, sp_len * 2.4, r))
            spikes = diffraction * (rel_flux ** 1.25) * (s1 + s2) * spike_env

        star_i = core + inner + outer + spikes
        white_mix = smoothstep(0.28, 0.80, core)
        for c in range(3):
            accum_rgb[..., c] += star_i * (tint[c] * (1.0 - white_mix) + white_mix)
        accum_lum += star_i

    lum_out = 1.0 - np.exp(-accum_lum * 1.45)
    rgb = np.clip(accum_rgb / np.maximum(accum_lum, 1e-6)[..., None], 0.0, 1.0)
    alpha = np.where(lum_out > 0.004, lum_out, 0.0).astype(np.float32)
    alpha *= edge_fade_mask(w, h, top=0.04, bottom=0.08, left=0.04, right=0.04)
    return rgb, alpha


def generate_orion():
    # Proposition B (selected): wide quiet J2000 diagonal, pure Moffat optical PSF with zero diffraction spikes.
    rgb, a = render_orion_plate(1920, 840, (0.73, 0.47), span_px=575.0, tilt_deg=-8.0, diffraction=0.0, halo_scale=1.24, seed=411)
    save_rgba_webp(rgb, a, os.path.join(OUT_DIR, "plate-orion-desktop.webp"), quality=92)

    rgb, a = render_orion_plate(840, 320, (0.60, 0.50), span_px=310.0, tilt_deg=-16.0, diffraction=0.0, halo_scale=0.96, seed=412)
    save_rgba_webp(rgb, a, os.path.join(OUT_DIR, "plate-orion-mobile.webp"), quality=92)


# =============================================================================
# 3. LABORATORY — HYBRID OBLIQUE LOSS LANDSCAPE L(x, y)
# =============================================================================
def loss_function(x: np.ndarray, y: np.ndarray):
    """Explicit smooth C-infinity non-convex analytical loss function L(x, y):
    anisotropic curved trough, 3 distinct local minima (sharp, wide/flat, secondary),
    central saddle ridge, and flanking highland shoulders."""
    ravine = 0.14 * (y - 0.22 * x * x + 0.55) ** 2
    min_sharp = -1.25 * np.exp(-((x + 1.35) ** 2) / 0.72 - ((y + 0.35) ** 2) / 0.45)
    min_flat = -0.95 * np.exp(-((x - 1.55) ** 2) / 1.95 - ((y - 0.25) ** 2) / 1.35)
    min_pocket = -0.62 * np.exp(-((x - 0.15) ** 2) / 0.60 - ((y + 1.35) ** 2) / 0.45)
    ridge_center = 1.05 * np.exp(-((x + 0.08) ** 2) / 0.75 - ((y - 0.12) ** 2) / 0.85)
    ridge_west = 0.92 * np.exp(-((x + 2.45) ** 2) / 1.15 - ((y - 0.85) ** 2) / 0.95)
    ridge_east = 0.78 * np.exp(-((x - 2.65) ** 2) / 1.35 - ((y + 0.95) ** 2) / 1.10)
    ridge_back = 0.84 * np.exp(-((x - 0.85) ** 2) / 1.60 - ((y - 1.85) ** 2) / 1.15)
    bowl = 0.022 * (x * x + 1.25 * y * y)
    return ravine + min_sharp + min_flat + min_pocket + ridge_center + ridge_west + ridge_east + ridge_back + bowl


def trace_heightfield_geometry(w, h, cam_pos, cam_target, fov_deg):
    eye = np.array(cam_pos, dtype=np.float32)
    tgt = np.array(cam_target, dtype=np.float32)
    fwd = tgt - eye
    fwd /= np.linalg.norm(fwd)
    right = np.cross(fwd, np.array([0.0, 0.0, 1.0], dtype=np.float32))
    right /= np.linalg.norm(right)
    up = np.cross(right, fwd)

    aspect = w / float(h)
    tan_half = math.tan(math.radians(fov_deg) * 0.5)
    u = (np.linspace(-1.0, 1.0, w, dtype=np.float32) * aspect * tan_half)[None, :]
    v = (np.linspace(1.0, -1.0, h, dtype=np.float32) * tan_half)[:, None]

    rd_x = fwd[0] + right[0] * u + up[0] * v
    rd_y = fwd[1] + right[1] * u + up[1] * v
    rd_z = fwd[2] + right[2] * u + up[2] * v
    rd_len = np.sqrt(rd_x * rd_x + rd_y * rd_y + rd_z * rd_z)
    rd_x /= rd_len
    rd_y /= rd_len
    rd_z /= rd_len

    z_scale = 0.78
    height = lambda x, y: loss_function(x, y) * z_scale

    N = h * w
    rx, ry, rz = rd_x.ravel(), rd_y.ravel(), rd_z.ravel()
    t_min = np.full(N, 0.8, dtype=np.float32)
    t_max = np.full(N, 19.0, dtype=np.float32)
    for o, d, lo_b, hi_b in ((eye[0], rx, -5.8, 5.8), (eye[1], ry, -5.2, 5.2), (eye[2], rz, -1.6, 3.0)):
        safe_d = np.where(np.abs(d) > 1e-6, d, 1.0)
        inv_d = np.where(np.abs(d) > 1e-6, 1.0 / safe_d, 1e6)
        t1, t2 = (lo_b - o) * inv_d, (hi_b - o) * inv_d
        t_min = np.maximum(t_min, np.minimum(t1, t2))
        t_max = np.minimum(t_max, np.maximum(t1, t2))

    active_idx = np.nonzero(t_max > t_min)[0]
    t_cur = t_min[active_idx].copy()
    t_lim = t_max[active_idx].copy()
    t_prev = t_cur.copy()
    hit_mask = np.zeros(N, dtype=bool)
    hit_t = np.full(N, 19.0, dtype=np.float32)

    for step_i in range(72):
        if len(active_idx) == 0:
            break
        dt = 0.11 + 0.0028 * step_i
        px = eye[0] + rx[active_idx] * t_cur
        py = eye[1] + ry[active_idx] * t_cur
        pz = eye[2] + rz[active_idx] * t_cur
        crossed = pz <= height(px, py)
        if np.any(crossed):
            c_idx = active_idx[crossed]
            lo, hi = t_prev[crossed], t_cur[crossed]
            rxc, ryc, rzc = rx[c_idx], ry[c_idx], rz[c_idx]
            for _ in range(5):
                mid = 0.5 * (lo + hi)
                below = (eye[2] + rzc * mid) <= height(eye[0] + rxc * mid, eye[1] + ryc * mid)
                hi = np.where(below, mid, hi)
                lo = np.where(below, lo, mid)
            hit_t[c_idx] = 0.5 * (lo + hi)
            hit_mask[c_idx] = True

        keep = (~crossed) & ((t_cur + dt) <= t_lim)
        active_idx = active_idx[keep]
        t_prev = t_cur[keep]
        t_cur = t_prev + dt
        t_lim = t_lim[keep]

    hit = hit_mask.reshape(h, w)
    t = hit_t.reshape(h, w)
    hx = np.zeros((h, w), dtype=np.float32)
    hy = np.zeros((h, w), dtype=np.float32)
    hz = np.zeros((h, w), dtype=np.float32)
    dhdx = np.zeros((h, w), dtype=np.float32)
    dhdy = np.zeros((h, w), dtype=np.float32)
    curv = np.zeros((h, w), dtype=np.float32)

    hi_y, hi_x = np.nonzero(hit)
    th = t[hi_y, hi_x]
    pxh, pyh = eye[0] + rd_x[hi_y, hi_x] * th, eye[1] + rd_y[hi_y, hi_x] * th
    pzh = height(pxh, pyh)
    eps = 0.015
    hxp, hxm = height(pxh + eps, pyh), height(pxh - eps, pyh)
    hyp, hym = height(pxh, pyh + eps), height(pxh, pyh - eps)
    hx[hi_y, hi_x], hy[hi_y, hi_x], hz[hi_y, hi_x] = pxh, pyh, pzh
    dhdx[hi_y, hi_x] = (hxp - hxm) / (2.0 * eps)
    dhdy[hi_y, hi_x] = (hyp - hym) / (2.0 * eps)
    curv[hi_y, hi_x] = (np.abs(hxp - 2.0 * pzh + hxm) + np.abs(hyp - 2.0 * pzh + hym)) / (eps * eps)

    return {
        "w": w, "h": h, "z_scale": z_scale, "hit": hit, "t": t,
        "hx": hx, "hy": hy, "hz": hz, "dhdx": dhdx, "dhdy": dhdy, "curv": curv,
        "rd_x": rd_x, "rd_y": rd_y, "rd_z": rd_z,
    }


def shade_heightfield(geom, light_az_deg, light_el_deg, contour_strength, text_quiet_boxes, seed):
    rng = np.random.default_rng(seed)
    w, h, z_scale = geom["w"], geom["h"], geom["z_scale"]
    hit, t = geom["hit"], geom["t"]
    hx, hy, hz = geom["hx"], geom["hy"], geom["hz"]
    dhdx, dhdy, curv = geom["dhdx"], geom["dhdy"], geom["curv"]
    rd_x, rd_y, rd_z = geom["rd_x"], geom["rd_y"], geom["rd_z"]
    L_val = hz / z_scale

    nx, ny, nz = -dhdx, -dhdy, np.ones_like(dhdx)
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx /= nlen
    ny /= nlen
    nz /= nlen

    az, el = math.radians(light_az_deg), math.radians(light_el_deg)
    lx, ly, lz = math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)

    shadow = np.ones((h, w), dtype=np.float32)
    hi_y, hi_x = np.nonzero(hit)
    pxh, pyh, pzh = hx[hi_y, hi_x], hy[hi_y, hi_x], hz[hi_y, hi_x]
    sh_val = np.ones_like(pxh)
    for s_i in range(1, 20):
        st = 0.08 * (s_i ** 1.15)
        sh_h = loss_function(pxh + lx * st, pyh + ly * st) * z_scale
        pen = np.clip((pzh + lz * st - sh_h) / (0.18 * st + 0.03), 0.0, 1.0)
        sh_val = np.minimum(sh_val, pen)
    sh_val = sh_val * sh_val * (3.0 - 2.0 * sh_val)
    shadow[hi_y, hi_x] = sh_val

    ndotl = np.clip(nx * lx + ny * ly + nz * lz, 0.0, 1.0)
    vx, vy, vz = -rd_x, -rd_y, -rd_z
    hvx, hvy, hvz = lx + vx, ly + vy, lz + vz
    hvlen = np.sqrt(hvx * hvx + hvy * hvy + hvz * hvz)
    ndoth = np.clip((nx * hvx + ny * hvy + nz * hvz) / np.maximum(hvlen, 1e-6), 0.0, 1.0)
    spec = (ndoth ** 14.0) * 0.22 * (0.35 + 0.65 * shadow)

    r_world = np.hypot(hx / 4.2, (hy - 0.15) / 3.4)
    dom_fade = 1.0 - smoothstep(0.52, 1.02, r_world)
    dist_fade = 1.0 - smoothstep(9.5, 16.0, t)
    elev_mask = smoothstep(-1.05, 0.85, L_val)

    u_tex = np.floor(hx * 95.0).astype(np.int64)
    v_tex = np.floor(hy * 95.0).astype(np.int64)
    world_grain = (((u_tex * 73856093) ^ (v_tex * 19349663)) & 0xFFFF).astype(np.float32) / 65535.0 - 0.5
    scr_grain = rng.normal(0.0, 0.5, (h, w)).astype(np.float32)
    scr_grain = 0.7 * scr_grain + 0.15 * np.roll(scr_grain, 1, axis=1) + 0.15 * np.roll(scr_grain, 1, axis=0)
    mineral_grain = 1.0 + 0.34 * (0.55 * world_grain + 0.45 * scr_grain)

    lit_face = (ndotl ** 1.38) * (0.22 + 0.78 * shadow)
    relief = (lit_face * 0.60 * (0.28 + 0.72 * elev_mask) + spec) * mineral_grain
    ndotv = np.clip(nx * vx + ny * vy + nz * vz, 0.0, 1.0)
    ridge_rim = ((1.0 - ndotv) ** 2.6) * smoothstep(0.06, 0.55, ndotl) * (0.3 + 0.7 * shadow) * 0.26
    relief = np.clip(relief + ridge_rim, 0.0, 1.0)

    dLy, dLx = np.gradient(L_val)
    dty, dtx = np.gradient(t)
    cont_valid = (np.hypot(dtx, dty) < 0.26) & hit
    g_scr = np.hypot(dLx, dLy)
    dist_c = (np.abs(np.sin(np.pi * L_val / 0.20)) * 0.20) / (np.pi * np.maximum(g_scr, 1e-5))
    line_c = np.exp(-((dist_c / 0.72) ** 2))
    dist_m = (np.abs(np.sin(np.pi * L_val / 0.60)) * 0.60) / (np.pi * np.maximum(g_scr, 1e-5))
    line_m = np.exp(-((dist_m / 0.94) ** 2))
    slope_mag = np.hypot(dhdx, dhdy)
    info_gate = smoothstep(0.14, 0.62, slope_mag + 0.42 * curv) * (0.24 + 0.76 * (ndotl ** 0.65) * (0.35 + 0.65 * shadow))
    contours = np.where(cont_valid, np.maximum(line_c * 0.44, line_m * 0.84) * info_gate * contour_strength, 0.0)
    contours *= 1.0 + 0.16 * scr_grain

    total = np.where(hit, (relief + contours) * dom_fade * dist_fade, 0.0)

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    xn, yn = xx / w, yy / h
    # Generous top & bottom obsidian feather so terrain dissolves completely before plate bounds
    att = edge_fade_mask(w, h, top=0.16, bottom=0.32, left=0.05, right=0.05)
    for cx, cy, rx, ry, min_keep in text_quiet_boxes:
        d = np.hypot((xn - cx) / rx, (yn - cy) / ry)
        att *= min_keep + (1.0 - min_keep) * smoothstep(0.45, 1.25, d)

    alpha = np.where(total * att > 0.004, np.clip(total * att, 0.0, 0.94), 0.0)
    lit_mix = smoothstep(0.10, 0.56, relief)
    rgb = np.zeros((h, w, 3), dtype=np.float32)
    rgb[..., 0] = np.clip(0.76 + 0.16 * lit_mix + 0.07 * contours, 0.0, 1.0)
    rgb[..., 1] = np.clip(0.79 + 0.14 * lit_mix + 0.07 * contours, 0.0, 1.0)
    rgb[..., 2] = np.clip(0.86 + 0.08 * lit_mix + 0.08 * contours, 0.0, 1.0)
    return rgb, alpha


def generate_landscape():
    geom_d = trace_heightfield_geometry(
        1480, 860, cam_pos=(-0.25, -6.35, 3.95), cam_target=(0.05, 0.20, -0.05), fov_deg=38.0
    )
    quiet_d = [
        (0.22, 0.10, 0.24, 0.12, 0.20),
        (0.54, 0.27, 0.33, 0.17, 0.30),
    ]
    rgb, a = shade_heightfield(geom_d, 144.0, 22.5, 0.88, quiet_d, seed=711)
    save_rgba_webp(rgb, a, os.path.join(OUT_DIR, "plate-landscape-desktop.webp"), quality=84)

    rgb2, a2 = shade_heightfield(geom_d, 118.0, 19.0, 0.62, quiet_d, seed=711)
    save_rgba_webp(rgb2, a2, os.path.join(OUT_DIR, "plate-landscape-light2-desktop.webp"), quality=82)

    geom_m = trace_heightfield_geometry(
        780, 880, cam_pos=(-0.30, -5.85, 3.85), cam_target=(-0.05, 0.15, -0.10), fov_deg=46.0
    )
    quiet_m = [
        (0.46, 0.14, 0.48, 0.14, 0.22),
        (0.48, 0.30, 0.50, 0.16, 0.28),
    ]
    rgb, a = shade_heightfield(geom_m, 144.0, 22.5, 0.90, quiet_m, seed=712)
    save_rgba_webp(rgb, a, os.path.join(OUT_DIR, "plate-landscape-mobile.webp"), quality=84)


if __name__ == "__main__":
    t0 = time.time()
    generate_orbital()
    generate_orion()
    generate_landscape()
    print(f"All production plates generated in {time.time() - t0:.1f}s.")
