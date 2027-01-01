# QA, 2027-01-01

Production build tested locally using Chromium headless with software ANGLE/WebGL. No physical mobile device, Safari, Firefox or public Pages deployment was tested; responsive mobile and pointer modes are emulated. The public site will need field measurements after approval.

## Automated checks

- `npm run check`: 22 files, zero errors, warnings or hints.
- `npm run lint`: Prettier check passed.
- `npm run build`: three generated pages, sitemap contains only home and Taharri.
- Playwright: 16/16 passed (18.2 s). Tests include seven viewport widths (320–1920 CSS px), nav and project detail, image loading, both rails returning exactly to baseline, character animation semantics, lunar movement and pause, reduced motion, no JS and unavailable WebGL, cursor grain, axe checks on both pages, and published-route filtering. Pause uses pixel tolerance to ignore insignificant compositor dithering.
- Axe WCAG A/AA tag set: no automated violations on home and project in reduced-motion mode. This is not a WCAG certification.

## Visual check

Compared actual browser captures against the Lunar Atlas mockup and the supplied three recordings. Fixed missing font glyphs by using CSS arrow/pause icons; moved the internship status into the first screen; kept impact of pointer texture low over text; verified a real dark-version screenshot of Taharri. Recorded the rails, hover, local grain and surface rotation/drag from the real built page at 1280×720. The video is a 10 fps sampling of the browser interaction, not a frame-rate benchmark.

## Local performance sample

Unthrottled local HTTP, one run per viewport; not Lighthouse or real-user field data. Response body sizes exclude the HTML navigation response. Initial essential assets (CSS, poster, entry script, three local fonts, cursor grain on fine pointer) total approximately 147 kB uncompressed on desktop; the HTML adds a small inline script and the page markup. Deferred 3-D module ~5.6 kB uncompressed (2.6 kB gzip), material image ~209 kB compressed WebP, lazy Taharri capture ~63 kB. The material and lazy project image account for most total resources.

| Viewport | LCP (local) | CLS | Subresource transfer |
|---|---:|---:|---:|
| 1440 × 900 | 276 ms | 0.0016 | 427 kB |
| 390 × 844 | 100 ms | 0 | 390 kB |
| 320 × 800 | 80 ms | 0 | 390 kB |

Desktop software rendering reported 225 ms total long-task duration during this short load sample; mobile emulation reported zero. This environment cannot certify hardware GPU cost or INP. The renderer is lazy, resolution-capped, suspended outside the viewport or a visible tab, and optional because a static poster is always available. Lighthouse mobile 3-run verification and real hardware/browser review remain for the release gate.

## Release gate

Owner approval of visual effects and public texts, verification of approved CV and email if they are to be displayed, real-device/browser testing, Pages deployment permission and public URL check. Initial source commit does not dispatch the deploy workflow.
