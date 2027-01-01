# Wael Benazzeddine — Portfolio

Personal portfolio built with Astro and TypeScript. The Lunar Atlas visual direction uses an original, procedurally generated sphere and three small pointer interactions. The site has no visitor analytics, backend or external font requests.

## Rights and reuse

**All rights reserved. This is a personal portfolio, not an open-source site template.** No permission to reproduce its protected code, original design, assets, animations or text (including via generative AI) is granted by public access. Text/data mining and AI training rights are expressly reserved. See [LICENSE](LICENSE) and [AGENTS.md](AGENTS.md). Applicable law, GitHub's terms, third-party licenses and work expressly authorized by the owner remain unaffected.

The deployed site publishes the rights notice, a TDM reservation, and targeted AI crawler exclusions. The rules apply to this portfolio's paths; ordinary search indexing and independent project sites remain available. When adding new portfolio routes, extend both `public/robots.txt` and `public/.well-known/tdmrep.json` as appropriate. These are rights and crawler preference signals, not access controls.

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

- Edit `src/data/profile.ts` for introduction, education (with school logos), internship status, and contact links. Edit `src/data/cv.ts` for the structured `/cv/` page content and replace `public/assets/Wael_Benazzeddine_Resume_EN.pdf` when updating the downloadable PDF resume. Review the HKU and summer 2027 wording when those dates change.
- Add a Markdown file in `src/content/projects/` with `title`, `status`, `order`, optional `featured` (`false` by default), and optional `logo`. The filename is its stable URL slug. Include a verified summary, image (with dimensions and alternative text), repository/website links and limits when available.
- `draft` is excluded from public pages; `incoming` appears on `/works/` under Incoming only (no detail route); `published` appears on `/works/` and creates `/projects/<slug>/`. Set `featured: true` on a published project to feature it as an expandable entry in Selected work on the home page. Do not put private information in a public Git repository.
- Laboratory lives on `/laboratory/` and reads from `src/content/experiments/`. The hidden draft template exists only to show the schema; published entries appear in the Laboratory index and generate `/laboratory/<slug>/`.
- Shared collection filtering lives in `src/lib/content.ts`.
- Institutional marks (`logo-hku.png`, `logo-ensai.svg`, `logo-cezanne.svg`) are included solely to identify attended schools and remain the property of their respective institutions.
- Colors and spacing: `src/styles/global.css` (`#030304` obsidian base). Components and separate effects: `src/components/`, `src/lib/effects/`. The original material and static poster are reproducible using `scripts/generate-art.py` (see its dependencies). Rendering parameters are in the individual effect modules.
- Content in the Taharri page comes from the repository documentation; the screenshot is a real dark-mode capture of the v3 source build. No calculation claims replace the documented scholarly-review warning.

## GitHub Pages

This repository is intended for `https://waelbenazzeddine.github.io/`. Build and tests run on pushes and pull requests. Publication runs automatically after successful build and tests on main pushes (and can also be started manually). In Settings → Pages select GitHub Actions as the source. The existing Taharri project site remains separate at `/taharri/`.

To roll back, revert the problematic commit on main. Link the URL from the GitHub profile README and website field only after the site is approved and accessible.

## Credits and checks

See [docs/DESIGN.md](docs/DESIGN.md) and [docs/QA.md](docs/QA.md).
Space Grotesk and IBM Plex Mono are distributed under their respective SIL Open Font Licenses (see `docs/licenses/`).
