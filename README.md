# Wael Benazzeddine — Portfolio

Personal portfolio built with Astro and TypeScript. The Lunar Atlas visual direction uses an original, procedurally generated sphere and three small pointer interactions. The site has no visitor analytics, backend or external font requests.

## Local development

Node.js 22.12+ and npm are required.

```sh
npm ci
npm run dev
```

Production checks:

```sh
npm run check
npm run lint
npm run build
npx playwright install chromium
npm test
npm run preview
```

Open the URL printed by Astro. Tests run against the built site. The preview is not a public deployment.

## Maintain the portfolio

- Edit `src/data/profile.ts` for introduction, education, internship status, and contact links. Review the HKU and summer 2027 wording when those dates change.
- Add a Markdown file in `src/content/projects/` with title, status and order. The filename is its stable URL slug. Include a verified summary, image (with dimensions and alternative text), repository/website links and limits when available.
- `draft` is excluded from public pages; `incoming` appears in the compact list only; `published` creates a card and detail page. Do not put private information in a public Git repository.
- Laboratory uses `src/content/experiments/`. The hidden template exists only to show the schema; published entries become real routes.
- To add a CV, approve a public PDF, put it in `public/assets/`, and set the profile's `cv` field. Set email only if explicitly approved for public display.
- Colors and spacing: `src/styles/global.css`. Components and separate effects: `src/components/`, `src/lib/effects/`. The original material and static poster are reproducible using `scripts/generate-art.py` (see its dependencies). Rendering parameters are in the individual effect modules.
- Content in the Taharri page comes from the repository documentation; the screenshot is a real dark-mode capture of the v3 source build. No calculation claims replace the documented scholarly-review warning.

## GitHub Pages

This repository is intended for `https://waelbenazzeddine.github.io/`. Build and tests run on pushes and pull requests. Publication is intentionally **manual**: after reviewing the site, in Settings → Pages select GitHub Actions as the source, then Actions → Build and publish → Run workflow (main). The workflow publishes only on manual dispatch. The existing Taharri project site remains separate at `/taharri/`.

To roll back, revert the problematic commit and dispatch the workflow again. Link the URL from the GitHub profile README and website field only after the site is approved and accessible.

## Credits and checks

See [docs/DESIGN.md](docs/DESIGN.md) and [docs/QA.md](docs/QA.md).
Space Grotesk and IBM Plex Mono are distributed under their respective SIL Open Font Licenses (see `docs/licenses/`).
