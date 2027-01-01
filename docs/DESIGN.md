# Lunar Atlas implementation notes

- The sphere is an orthographic ray/sphere intersection in an original WebGL fragment shader. Surface coordinates rotate in three dimensions; the fixed light does not rotate. The spherical texture is deterministic original noise, fine grain and subtle crater-like basins. It does not use or reproduce the reference illustrations. A static render from the same material is provided without JavaScript or WebGL.
- The rails vary length and local contrast, using a bounded distance field and exponential damping (52 ms rise time constant, 102 ms fall). Radius 145 CSS px, max added length 29 px, 1 px stroke; rendered in a separate canvas with a static CSS fallback.
- The action character substitution takes 260 ms, retains a real accessible label and has a reserved mono-width layer.
- Cursor matter uses a small original correlated grain image behind content with a soft local mask and decaying opacity. Intensity is reduced in reading areas and disabled over project media and the astre.
- The sphere can be dragged using a mouse. Touch preserves scroll gestures; use Pause to stop the automatic movement. Offscreen documents suspend drawing; reduced motion uses the poster and keeps both rails static.
- Local fonts: Space Grotesk and IBM Plex Mono, installed from Fontsource, bundled without remote requests. Their licenses are in `docs/licenses/`.
- External links were sourced from the owner's public GitHub profile README and Taharri repository. The public Taharri hosted preview responded with HTTP 200 on 2027-01-01. The image is a screenshot taken from a local production build of Taharri v3, dark mode and reduced motion.
- No ranking or unapproved private contact details are displayed. CV and email are intentionally optional.
