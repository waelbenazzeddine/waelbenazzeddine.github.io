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

## Release gate

Main pushes publish after successful build and tests once GitHub Pages is configured to GitHub Actions. The portfolio should be checked at its public URL after the deployment completes. The owner has authorized the publication; the actual text remains editable and no unapproved CV or email has been published.
