# QA, 2027-01-01

Production build tested locally using Chromium headless with software ANGLE/WebGL. No physical mobile device, Safari, Firefox or public Pages deployment was tested; responsive mobile and pointer modes are emulated. The public site will need field measurements after approval.

## Automated checks

- `npm run check`: 22 files, zero errors, warnings or hints.
- `npm run lint`: Prettier check passed.
- `npm run build`: three generated pages, sitemap contains only home and Taharri.
- Playwright: 16 tests; the second visual iteration adds a pixel-level cursor wake check. Tests include seven viewport widths (320–1920 CSS px), nav and project detail, image loading, both rails returning exactly to baseline, character animation semantics, lunar movement and pause, reduced motion, no JS and unavailable WebGL, animated cursor wake, axe checks on both pages, and published-route filtering. Pause uses pixel tolerance to ignore insignificant compositor dithering.
- Axe WCAG A/AA tag set: no automated violations on home and project in reduced-motion mode. This is not a WCAG certification.

## Visual check

Compared actual browser captures against the Lunar Atlas mockup and the supplied three recordings. Fixed missing font glyphs by using CSS arrow/pause icons; moved the internship status into the first screen; kept impact of pointer texture low over text; verified a real dark-version screenshot of Taharri. Recorded the rails, hover, local iridescent wake and surface rotation/drag from the real built page at 1280×720. The video is a 10 fps sampling of the browser interaction, not a frame-rate benchmark.

## Visual iteration 2

The revised sphere uses an original periodic halftone phase field (approximately 825 kB WebP), with stippled dark areas and illuminated organic labyrinth ridges. Desktop and mobile Chromium captures were inspected at 1440, 390 and 320 CSS px. The cursor effect was replaced with a movement-driven interference wake; its screenshot changed actual pixels and returned to baseline when idle. The extra WebGL shader draws only in the bounds of the recent pointer path, caps canvas size and skips coarse pointers and reduced motion. The prior material and grain resource are no longer used.

These are unthrottled local Chromium software-rendered checks, not real GPU or field-performance benchmarks. The original LCP sample no longer applies to the revised assets. Real Safari/Firefox/device checks and real-world performance measurements remain desirable.

## Visual iteration 3 — fluid refraction

The owner-provided recording exposed an opaque, rectangular coloured wake on the deployed site. The segment/interference shader has been removed. The new fluid engine uses recurrent velocity, pressure and dye fields; the resulting displacement map is applied natively to the live DOM in a cropped backdrop lens. The optical overlay uses explicit premultiplied alpha. Chromium captures show advection and softened iridescent contours, real deformation/colour splitting of the heading and a full return to baseline at rest. The regression test isolates the refraction from the coloured canvas and checks unchanged remote pixels. No Safari, Firefox or physical GPU performance claim is made.

## Visual iteration 4 — no foreground displacement

Owner clarification: the fluid should flow behind content, without deforming text or images. The SVG backdrop filter, channel displacement and displacement-map readback were removed entirely; the physical simulation and iridescent optical shader are unchanged. The updated regression test checks visible fluid movement behind the typography, intact opaque glyph pixels, unchanged remote pixels, and a return to the original appearance at rest.

## Visual iteration 5 — multi-page architecture, obsidian black, Orion's Belt, and meniscus fluid

Started from `main` commit `f84c0a2` (preserving all rights notices, AI crawler exclusions in `robots.txt`, `tdmrep.json`, `llms.txt`, `rights.txt`, and meta tags) on working branch `feat/lunar-atlas-refinement`.

- **Architecture & navigation:** Added dedicated static routes `/works/` (All works) and `/laboratory/` (Laboratory, Incoming state) with `aria-current="page"` and active section indicator. Introduced independent `featured: z.boolean().default(false)` in `src/content.config.ts` and shared filtering helpers in `src/lib/content.ts`. Home keeps only curated Selected work (Taharri) plus a link to `/works/`. Verified end-to-end by temporarily adding a published `featured: false` Markdown project: omitted from `/`, rendered on `/works/`, generated at `/projects/<slug>/`, included in `sitemap-0.xml`, and cleanly removed afterwards.
- **Obsidian black palette & contrast:** Deepened background from `#09090b` to `#030304`, scoped the subtle radial lunar glow to Home only, and refined borders/surfaces (`--rule: #212228`, `--control: #5d606b`, notice `#0b090e`). Measured WCAG contrast ratios on `#030304`: `--text` (`#eeeeeb`) 17.73:1, `--accent` (`#d4dce8`) 14.92:1, `--paper` (`#d2d4da`) 13.91:1, `--muted` (`#989aa3`) 7.35:1, `--control` (`#5d606b`) 3.29:1.
- **Orion's Belt:** Placed a single static decorative SVG (`aria-hidden="true"`) of Alnitak, Alnilam and Mintaka in J2000 relative sky offsets inside the quiet upper-right sky of `.lunar-stage` (removing the prior stray single orbit dot).
- **Iridescent meniscus fluid:** Upgraded `src/lib/effects/texture.ts` (`14.51 kB` / `5.63 kB` gzipped) to decoupled half-float grids (compact laminar velocity/pressure grid advecting a higher-resolution liquid sheet with native `RGBA16F` linear filtering), a 3×3 Scharr meniscus extraction pass, and a 3-tap display-resolution chromatic dispersion & oblique moonlight optics pass. Eliminated prior coarse-grid bilinear faceting and murky fog while keeping interiors clear and 0/3,241 opaque foreground glyph interior pixels modified.
- **Automated checks:** `npm run check` (25 files, 0 errors/warnings/hints), `npm run lint` (Prettier clean), `npm run build` (5 pages; sitemap contains `/`, `/works/`, `/laboratory/`, `/projects/taharri/`), `npm test` (17/17 Playwright tests passed in Chromium headless with software ANGLE/SwiftShader, including 7 widths 320–1920 px across `/`, `/works/`, `/laboratory/`, reduced motion, no JS, unavailable WebGL, rails, scramble, lunar rotation/pause, fluid pixel & idle-clear regression, axe WCAG 2.0/2.1/2.2 A/AA on all four pages, and AI rights signal preservation).
- **Untested environments:** Physical GPU frame pacing, Safari/WebKit, Firefox, and physical mobile devices were not tested locally; responsive views and pointer interactions are emulated in Chromium software rendering. Final artistic approval remains with the owner.

## Visual iteration 6 — dedicated CV page & PDF, expandable Selected work, school logos, and enriched profile

- **Dedicated `/cv/` route & PDF download:** Built `/cv/` from `src/data/cv.ts` in the Lunar Atlas obsidian layout with Education, Research & technical projects, Experience, Technical skills & languages, and direct `Download PDF` links to `/assets/Wael_Benazzeddine_Resume_EN.pdf` (PDF metadata sanitized to remove application-specific `MBZUAI` tags while preserving page layout identically). Extended `public/robots.txt` and `public/.well-known/tdmrep.json` with `/cv`.
- **Expandable Selected work:** Converted featured cards on Home into semantic native `<details>` disclosures showing Taharri's vector logo (`taharri-logo.svg`), title, and subtitle initially, expanding cleanly (including with JavaScript disabled) to reveal the description, scholarly-review note, `View project` link, and screenshot.
- **School logos & enriched profile:** Added official dark-mode adapted emblems for HKU, ENSAI, and Lycée Paul Cézanne next to the three schools on Home and `/cv/`. Updated About, Academic journey, and incoming summaries with verified English terminology from Wael's CV and LinkedIn while keeping the Year 1 academic ranking off public HTML pages.
- **Automated checks:** `npm run check` (27 files, 0 errors/warnings/hints), `npm run lint`, `npm run build` (6 static pages; sitemap includes `/`, `/works/`, `/cv/`, `/laboratory/`, `/projects/taharri/`), and 18/18 Playwright tests covering `/cv/`, PDF HTTP 200 & metadata sanitization, Year 1 ranking display, clean Technical skills & Languages certification scores (`TOEIC 990/990`, `IELTS 7.5`), collapsed/expanded Selected work with 360° emblem rotation (and no-JS expansion), all 3 school logos, click-triggered radial fluid halo & idle return, 7 responsive widths (320–1920 px across 4 routes), and axe WCAG A/AA/2.1/2.2 across all 5 public pages.

## Visual iteration 7 — secondary-page art direction quartet & rail/fluid refinement

- **Reactive rails & fluid handoff:** Doubled resting (`16 px`) and peak (`74 px` inside an `80 px` canvas) rail tick lengths, tripled proximity radius (`435 px`), and eliminated abrupt fluid wiping upon entering the top/bottom 80 px rail zones so active plumes fade naturally while stopping new momentum injection.
- **Quartet artistic identity:** Removed Orion dots from Home so the Moon remains exclusive to `/` (*matter & volume*), and added three independent, reproducible RGBA WebP plates (`scripts/generate-plates.py`) for secondary routes with zero new WebGL engines:
  - `/works/` (*Orbital mechanics*): `OrbitalPlate.astro` + whisper-slow Keplerian ephemeris marker (`orbital.ts`, desktop-only, `prefers-reduced-motion` safe).
  - `/cv/` (*Orion's Belt*): `OrionPlate.astro` static J2000 wide-diagonal pure Moffat optical plate (Proposition B, zero diffraction spikes) with dedicated tablet/mobile dark-sky band above `Curriculum Vitae`.
  - `/laboratory/` (*Loss landscape*): `LossLandscapePlate.astro` ray-marched oblique hybrid relief + selective contours of explicit non-convex $L(x, y)$ with subtle CSS-only desktop raking-light crossfade; Laboratory stays Incoming.
- **Automated & visual verification:** Inspected 2+ full-page compositions per secondary route (and all 3 Laboratory approaches: Topography, 3D Relief, Hybrid) on real site content at desktop and mobile, verified all 4 pages side-by-side on desktop (1440 px) and mobile (390 px), verified responsive layouts at 320, 375, 390, 768, 1024, 1440, and 1920 px, verified fluid cohabitation without foreground distortion, and confirmed all 18 Playwright tests + axe WCAG checks pass cleanly.

## Release gate

Main pushes publish after successful build and tests once GitHub Pages is configured to GitHub Actions. The portfolio should be checked at its public URL after the deployment completes. The owner has authorized the publication; the actual text remains editable and no unapproved CV or email has been published.
