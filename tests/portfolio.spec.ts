import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
import { PNG } from 'pngjs';
import {
  selectFeaturedProjects,
  partitionCatalogProjects,
  selectPublishedExperiments,
  type ProjectItem,
  type ExperimentItem,
} from '../src/lib/content';

function changedFraction(
  a: Buffer,
  b: Buffer,
  region?: { x: number; y: number; width: number; height: number },
) {
  const A = PNG.sync.read(a);
  const B = PNG.sync.read(b);
  expect([A.width, A.height]).toEqual([B.width, B.height]);
  const area = region ?? { x: 0, y: 0, width: A.width, height: A.height };
  let changed = 0;
  for (let y = area.y; y < area.y + area.height; y++) {
    for (let x = area.x; x < area.x + area.width; x++) {
      const i = (y * A.width + x) * 4;
      if (
        Math.max(
          Math.abs(A.data[i] - B.data[i]),
          Math.abs(A.data[i + 1] - B.data[i + 1]),
          Math.abs(A.data[i + 2] - B.data[i + 2]),
        ) > 3
      )
        changed++;
    }
  }
  return changed / (area.width * area.height);
}

test('featured selection is independent from published catalog status', () => {
  const sampleProjects: ProjectItem[] = [
    {
      id: 'published-non-featured',
      data: {
        title: 'Published Non-Featured',
        status: 'published',
        featured: false,
        order: 2,
      },
    },
    {
      id: 'published-featured',
      data: {
        title: 'Published Featured',
        status: 'published',
        featured: true,
        order: 1,
      },
    },
    {
      id: 'incoming-even-if-flagged',
      data: {
        title: 'Incoming Flagged',
        status: 'incoming',
        featured: true,
        order: 3,
      },
    },
    {
      id: 'draft-secret',
      data: {
        title: 'Draft Secret',
        status: 'draft',
        featured: true,
        order: 0,
      },
    },
  ];
  const featured = selectFeaturedProjects(sampleProjects);
  expect(featured.map((p) => p.id)).toEqual(['published-featured']);

  const catalog = partitionCatalogProjects(sampleProjects);
  expect(catalog.published.map((p) => p.id)).toEqual([
    'published-featured',
    'published-non-featured',
  ]);
  expect(catalog.incoming.map((p) => p.id)).toEqual([
    'incoming-even-if-flagged',
  ]);

  const sampleExperiments: ExperimentItem[] = [
    { id: 'draft-exp', data: { title: 'Draft', status: 'draft', order: 1 } },
    {
      id: 'incoming-exp',
      data: { title: 'Incoming', status: 'incoming', order: 2 },
    },
    {
      id: 'pub-exp-b',
      data: { title: 'Published B', status: 'published', order: 4 },
    },
    {
      id: 'pub-exp-a',
      data: { title: 'Published A', status: 'published', order: 3 },
    },
  ];
  expect(
    selectPublishedExperiments(sampleExperiments).map((e) => e.id),
  ).toEqual(['pub-exp-a', 'pub-exp-b']);
});

test('home expandable selected work, school logos, CV page & PDF, All works, Laboratory, Orion and obsidian background', async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /Wael\s+Benazzeddine\./,
  );
  await expect(page.locator('#about .education')).toContainText(
    'Ranked 2nd out of 170',
  );
  await expect(page.locator('#work')).not.toContainText(
    'I keep incoming projects and the full archive',
  );

  // Deepened obsidian black background (#030304).
  const bg = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  expect(bg).toBe('rgb(3, 3, 4)');

  // Home holds the lunar sphere exclusively and never repeats Orion or secondary-page plates.
  await expect(page.locator('[data-lunar]')).toHaveCount(1);
  await expect(page.locator('svg.orion-belt')).toHaveCount(0);
  await expect(page.locator('[data-plate]')).toHaveCount(0);

  // All 3 school logos render and decode cleanly inside Academic journey.
  const schoolLogos = page.locator('.education .school-logo img');
  await expect(schoolLogos).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    const logo = schoolLogos.nth(i);
    await logo.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        logo.evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
      )
      .toBe(true);
  }

  // Home keeps Selected work distinct from full catalog & Laboratory.
  await expect(page.locator('#work .project-card')).toHaveCount(1);
  await expect(page.locator('.incoming-name')).toHaveCount(0);
  await expect(page.locator('#laboratory')).toHaveCount(0);
  await expect(page.locator('nav a[href*="#laboratory"]')).toHaveCount(0);

  // Selected work starts collapsed: logo, title & subtitle visible; body hidden.
  const disclosure = page.locator('#work details.project-disclosure').first();
  await expect(disclosure).not.toHaveAttribute('open', '');
  const taharriLogo = disclosure.locator('summary .project-logo img');
  await expect(taharriLogo).toBeVisible();
  await expect(disclosure.locator('summary')).toContainText('Taharri');
  await expect(disclosure.locator('summary')).toContainText(
    'Estimating missed zakat',
  );
  await expect(disclosure.locator('.disclosure-body')).toBeHidden();

  // Clicking expands to reveal description, View project link, real screenshot,
  // and rotates the Taharri blossom mark by 360 degrees.
  await disclosure.locator('summary').click();
  await expect(disclosure).toHaveAttribute('open', '');
  await expect(disclosure.locator('.disclosure-body')).toBeVisible();
  await expect(disclosure.locator('.description')).toBeVisible();
  await expect
    .poll(() => taharriLogo.evaluate((el) => getComputedStyle(el).transform))
    .not.toBe('none');
  await expect(
    disclosure.getByRole('link', { name: 'View project', exact: true }),
  ).toBeVisible();
  const homeShot = disclosure.locator('.project-media img');
  await homeShot.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      homeShot.evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      ),
    )
    .toBe(true);

  // Hero anchor still navigates smoothly to Selected work.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('link', { name: 'Explore my work' }).click();
  await expect(page).toHaveURL(/#work$/);

  // Navigate to dedicated CV page via nav and verify sections, school logos, and PDF download.
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'CV', exact: true })
    .click();
  await expect(page).toHaveURL(/\/cv\/$/);
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'CV', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Curriculum Vitae',
  );
  // Orion's Belt plate is exclusive to CV, decorative, and decodes cleanly.
  const orionPlate = page.locator('[data-plate="orion"]');
  await expect(orionPlate).toHaveCount(1);
  await expect(orionPlate).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('[data-lunar]')).toHaveCount(0);
  await expect
    .poll(() =>
      orionPlate
        .locator('img')
        .evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
    )
    .toBe(true);
  await expect(page.locator('.cv-page .school-mark img')).toHaveCount(3);
  await expect(page.locator('main')).toContainText('ENSAI');
  await expect(page.locator('main')).toContainText(
    'The University of Hong Kong (HKU)',
  );
  await expect(page.locator('main')).toContainText('Lycée Paul Cézanne');
  await expect(page.locator('main')).toContainText('Théorème Réussite');
  await expect(page.locator('main')).toContainText(
    'Ranked 2nd out of 170 students in Year 1.',
  );
  await expect(page.locator('main')).not.toContainText(
    'Avignon, France · ENSAI · HKU Spring 2027',
  );
  await expect(page.locator('[aria-labelledby="cv-skills"]')).not.toContainText(
    'TypeScript',
  );
  await expect(page.locator('.cert-score')).toHaveText([
    'TOEIC 990/990',
    'IELTS 7.5',
  ]);

  const pdfLink = page.getByRole('link', { name: 'Download PDF' }).first();
  await expect(pdfLink).toHaveAttribute(
    'href',
    '/assets/Wael_Benazzeddine_Resume_EN.pdf',
  );
  await expect(pdfLink).toHaveAttribute(
    'download',
    'Wael_Benazzeddine_Resume_EN.pdf',
  );
  const pdfRes = await request.get('/assets/Wael_Benazzeddine_Resume_EN.pdf');
  expect(pdfRes.status()).toBe(200);
  const pdfBytes = await pdfRes.body();
  expect(pdfBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdfBytes.includes(Buffer.from('MBZUAI'))).toBe(false);

  // Navigate to dedicated All works page via nav.
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'All works' })
    .click();
  await expect(page).toHaveURL(/\/works\/$/);
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'All works' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.published .project-card')).toHaveCount(1);
  // Orbital mechanics plate is exclusive to All works, decorative, and decodes cleanly.
  const orbitalPlate = page.locator('[data-plate="orbital"]');
  await expect(orbitalPlate).toHaveCount(1);
  await expect(orbitalPlate).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('[data-lunar]')).toHaveCount(0);
  await expect
    .poll(() =>
      orbitalPlate
        .locator('img')
        .evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
    )
    .toBe(true);
  await expect(page.locator('.incoming-name')).toHaveText([
    'Unspoil',
    'PISA',
    'Composites',
  ]);
  await expect(page.locator('.incoming a')).toHaveCount(0);

  // Reload & verify direct load works.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('All works');

  // Navigate to Taharri detail page from All works.
  await page.getByRole('link', { name: 'View project', exact: true }).click();
  await expect(page).toHaveURL(/\/projects\/taharri\/$/);
  const warning = page.getByRole('note');
  const openLink = page.getByRole('link', { name: 'Open Taharri' });
  await expect(warning).toContainText('not been independently reviewed');
  await expect(openLink).toHaveAttribute(
    'href',
    'https://waelbenazzeddine.github.io/taharri/',
  );
  const warnBox = await warning.boundingBox();
  const openBox = await openLink.boundingBox();
  expect(warnBox!.y).toBeLessThan(openBox!.y);
  const img = page.locator('figure img');
  await expect(img).toBeVisible();
  expect(
    await img.evaluate((el: HTMLImageElement) => el.naturalWidth),
  ).toBeGreaterThan(0);

  await page.getByRole('link', { name: 'Back to all works' }).click();
  await expect(page).toHaveURL(/\/works\/$/);

  // Navigate to dedicated Laboratory page via nav.
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Laboratory' })
    .click();
  await expect(page).toHaveURL(/\/laboratory\/$/);
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Laboratory' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Laboratory',
  );
  // Analytical loss landscape plate is exclusive to Laboratory, decorative, and decodes cleanly.
  const landscapePlate = page.locator('[data-plate="landscape"]');
  await expect(landscapePlate).toHaveCount(1);
  await expect(landscapePlate).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('[data-lunar]')).toHaveCount(0);
  await expect
    .poll(() =>
      landscapePlate
        .locator('.plate-primary img')
        .evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
    )
    .toBe(true);
  await expect(page.locator('main')).toContainText('Incoming');
  await expect(page.locator('main a[href^="/laboratory/"]')).toHaveCount(0);

  // Browser history back/forward works cleanly across dedicated pages.
  await page.goBack();
  await expect(page).toHaveURL(/\/works\/$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/laboratory\/$/);

  // About nav link from inner page returns to home About anchor.
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'About' })
    .click();
  await expect(page).toHaveURL(/\/#about$/);

  // 404 page remains accessible and useful.
  await page.goto('/404.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Page not found.',
  );
  await expect(page.getByRole('link', { name: 'Back home' })).toHaveAttribute(
    'href',
    '/',
  );

  expect(errors).toEqual([]);
});

for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
  test(`responsive at ${width}px across main pages`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: 'reduce' });

    for (const path of ['/', '/works/', '/cv/', '/laboratory/']) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const dims = await page.evaluate(() => ({
        viewport: innerWidth,
        scroll: document.documentElement.scrollWidth,
        heading: document.querySelector('h1')!.getBoundingClientRect().right,
        navRight: document.querySelector('nav')!.getBoundingClientRect().right,
      }));
      expect(dims.scroll).toBeLessThanOrEqual(dims.viewport);
      expect(dims.heading).toBeLessThanOrEqual(width + 1);
      expect(dims.navRight).toBeLessThanOrEqual(width + 1);
    }

    await page.goto('/');
    const disclosure = page.locator('#work details.project-disclosure').first();
    await disclosure.locator('summary').click();
    const image = disclosure.locator('.project-media img');
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        image.evaluate(
          (i: HTMLImageElement) => i.complete && i.naturalWidth > 0,
        ),
      )
      .toBe(true);
    await expect(page.locator('[data-rendered]')).toHaveCount(0);
  });
}

test('reduced motion and no JS keep usable navigation, expandable selected work, and CV', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    javaScriptEnabled: false,
    reducedMotion: 'reduce',
  });
  const pg = await ctx.newPage();
  await pg.goto('/');
  await expect(pg.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(pg.locator('.poster')).toBeVisible();

  // Native details disclosure expands cleanly even with JavaScript disabled.
  const disclosure = pg.locator('#work details.project-disclosure').first();
  await disclosure.locator('summary').click();
  await expect(disclosure).toHaveAttribute('open', '');
  await disclosure
    .getByRole('link', { name: 'View project', exact: true })
    .click();
  await expect(pg.getByRole('note')).toBeVisible();

  await pg.getByRole('link', { name: 'CV', exact: true }).first().click();
  await expect(pg).toHaveURL(/\/cv\/$/);
  await expect(
    pg.getByRole('link', { name: 'Download PDF' }).first(),
  ).toBeVisible();

  await pg.getByRole('link', { name: 'All works' }).first().click();
  await expect(pg).toHaveURL(/\/works\/$/);
  await pg.getByRole('link', { name: 'Laboratory' }).click();
  await expect(pg).toHaveURL(/\/laboratory\/$/);
  await expect(pg.locator('main')).toContainText('Incoming');
  await ctx.close();
});

test('rails react locally at 3x reach and return to baseline at both ends', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const rail = page.locator('[data-rail="top"] canvas');
  await expect(page.locator('[data-rail="top"]')).toHaveAttribute(
    'data-ready',
    'true',
  );
  const data = () => rail.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const baseline = await data();
  // Enlargement starts 3x farther away (radius 435px) before reaching the edge
  await page.mouse.move(640, 320);
  await expect.poll(data).not.toBe(baseline);
  await page.mouse.move(640, 5);
  await expect.poll(data).not.toBe(baseline);
  await page.mouse.move(640, 560);
  await expect.poll(data, { timeout: 2500 }).toBe(baseline);
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  const bottom = page.locator('[data-rail="bottom"] canvas');
  const bData = () => bottom.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const original = await bData();
  const box = await bottom.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(640, Math.min(899, box!.y + box!.height - 2));
  await expect.poll(bData).not.toBe(original);
  await page.mouse.move(640, 260);
  await expect.poll(bData, { timeout: 2500 }).toBe(original);
});

test('scramble preserves accessible name and stable dimensions', async ({
  page,
}) => {
  await page.goto('/');
  const link = page.getByRole('link', { name: 'Explore my work' });
  const box = await link.boundingBox();
  await link.hover();
  await expect(link).toHaveAttribute('data-active', '');
  await expect(link).toHaveAccessibleName('Explore my work');
  expect((await link.boundingBox())!.width).toBe(box!.width);
  await expect(link).not.toHaveAttribute('data-active', '', { timeout: 1500 });
  await expect(link).toHaveAccessibleName('Explore my work');
});

test('lunar texture moves, pause stops, reduced motion uses static poster', async ({
  page,
}) => {
  await page.goto('/');
  const stage = page.locator('[data-lunar]');
  await expect(stage).toHaveAttribute('data-rendered', '', { timeout: 12000 });
  const disc = stage.locator('.disc');
  const before = await disc.screenshot();
  await page.waitForTimeout(650);
  const after = await disc.screenshot();
  expect(changedFraction(before, after)).toBeGreaterThan(0.01);
  await page.getByRole('button', { name: 'Pause lunar rotation' }).click();
  await expect(
    page.getByRole('button', { name: 'Resume lunar rotation' }),
  ).toBeVisible();
  await page.mouse.move(20, 200);
  await page.waitForTimeout(900);
  const paused = await disc.screenshot();
  await page.waitForTimeout(350);
  expect(changedFraction(paused, await disc.screenshot())).toBeLessThan(0.0001);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(stage).not.toHaveAttribute('data-rendered', '');
  await expect(stage.locator('.poster')).toBeVisible();
});

test('WebGL unavailable leaves original poster', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (type.startsWith('webgl')) return null;
      return Reflect.apply(orig, this, [type, ...args]);
    } as typeof orig;
  });
  await page.goto('/');
  await expect(page.locator('.poster')).toBeVisible();
  await expect(page.locator('[data-rendered]')).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Explore my work' }),
  ).toBeVisible();
});

test('fluid moves behind typography without refracting it and clears at rest', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const tex = page.locator('[data-texture]');
  await page.evaluate(() => document.fonts.ready);
  await page
    .getByRole('button', { name: 'Pause lunar rotation' })
    .evaluate((el: HTMLButtonElement) => el.click());
  const clip = { x: 445, y: 306, width: 220, height: 106 };
  const background = { x: 420, y: 270, width: 320, height: 280 };
  const remote = { x: 80, y: 115, width: 185, height: 90 };
  const baseline = await page.screenshot();
  await page.evaluate(() => {
    for (const [x, y] of [
      [470, 290],
      [492, 310],
      [518, 325],
      [550, 341],
      [585, 358],
      [620, 384],
      [595, 400],
      [550, 420],
      [517, 392],
    ]) {
      document.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: x,
          clientY: y,
          pointerType: 'mouse',
          bubbles: true,
        }),
      );
    }
  });
  await expect
    .poll(() => tex.evaluate((el) => Number(getComputedStyle(el).opacity)), {
      timeout: 5000,
    })
    .toBeGreaterThan(0.03);
  const active = await page.screenshot();
  expect(changedFraction(baseline, active, background)).toBeGreaterThan(0.001);
  expect(changedFraction(baseline, active, remote)).toBeLessThan(0.001);
  // Fully opaque glyph interiors (#eeeeeb = rgb(238,238,235)) remain strictly
  // identical while the simulated fluid passes behind them (excluding semi-transparent
  // font anti-aliasing edges). Catches any foreground displacement, tint or RGB shift.
  const A = PNG.sync.read(baseline),
    B = PNG.sync.read(active);
  let white = 0,
    changed = 0;
  for (let y = clip.y; y < clip.y + clip.height; y++)
    for (let x = clip.x; x < clip.x + clip.width; x++) {
      const i = (y * A.width + x) * 4;
      if (Math.min(A.data[i], A.data[i + 1], A.data[i + 2]) >= 234) {
        white++;
        if (
          Math.max(
            Math.abs(A.data[i] - B.data[i]),
            Math.abs(A.data[i + 1] - B.data[i + 1]),
            Math.abs(A.data[i + 2] - B.data[i + 2]),
          ) > 3
        )
          changed++;
      }
    }
  expect(white).toBeGreaterThan(2000);
  expect(changed).toBe(0);
  await expect(
    page.locator('[data-refraction], #fluid-refraction, [data-fluid-map]'),
  ).toHaveCount(0);
  await expect
    .poll(() => tex.evaluate((el) => Number(getComputedStyle(el).opacity)), {
      timeout: 5000,
    })
    .toBe(0);
  expect(
    changedFraction(baseline, await page.screenshot(), background),
  ).toBeLessThan(0.001);
  // Entering the top rail band must let an active fluid plume fade smoothly instead of vanishing in one frame.
  await page.mouse.move(560, 200);
  await page.mouse.move(560, 120, { steps: 6 });
  await expect
    .poll(() => tex.evaluate((el) => Number(getComputedStyle(el).opacity)), {
      timeout: 3000,
    })
    .toBeGreaterThan(0.5);
  await page.mouse.move(560, 18, { steps: 4 });
  await page.waitForTimeout(80);
  expect(
    await tex.evaluate((el) => Number(getComputedStyle(el).opacity)),
  ).toBeGreaterThan(0.5);
  await expect
    .poll(() => tex.evaluate((el) => Number(getComputedStyle(el).opacity)), {
      timeout: 4000,
    })
    .toBe(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(455, 132);
  await page.mouse.move(742, 175, { steps: 10 });
  await expect(tex).not.toBeVisible();
});

test('clicking triggers an expanding iridescent halo behind content and clears at rest', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const tex = page.locator('[data-texture]');
  await page.evaluate(() => document.fonts.ready);
  await page
    .getByRole('button', { name: 'Pause lunar rotation' })
    .evaluate((el: HTMLButtonElement) => el.click());
  const haloRegion = { x: 420, y: 120, width: 360, height: 320 };
  const remote = { x: 80, y: 650, width: 160, height: 100 };
  const baseline = await page.screenshot();

  await page.mouse.click(600, 280);

  await expect
    .poll(() => tex.evaluate((el) => Number(getComputedStyle(el).opacity)), {
      timeout: 4000,
    })
    .toBeGreaterThan(0.03);
  await page.waitForTimeout(240);
  const active = await page.screenshot();
  expect(changedFraction(baseline, active, haloRegion)).toBeGreaterThan(0.002);
  expect(changedFraction(baseline, active, remote)).toBeLessThan(0.001);

  await expect
    .poll(() => tex.evaluate((el) => Number(getComputedStyle(el).opacity)), {
      timeout: 5000,
    })
    .toBe(0);
  expect(
    changedFraction(baseline, await page.screenshot(), haloRegion),
  ).toBeLessThan(0.001);
});

test('accessibility automated checks on all five public pages', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of [
    '/',
    '/works/',
    '/cv/',
    '/laboratory/',
    '/projects/taharri/',
  ]) {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  }
});

test('only published pages exist in output, sitemap and rights signals remain intact', async () => {
  const sitemap = await fs.readFile('dist/sitemap-0.xml', 'utf8');
  expect(sitemap).toContain('https://waelbenazzeddine.github.io/');
  expect(sitemap).toContain('/works/');
  expect(sitemap).toContain('/cv/');
  expect(sitemap).toContain('/laboratory/');
  expect(sitemap).toContain('/projects/taharri/');
  expect(sitemap).not.toContain('/404/');
  for (const slug of ['unspoil', 'pisa', 'composites']) {
    await expect(
      fs.access('dist/projects/' + slug + '/index.html'),
    ).rejects.toThrow();
    expect(sitemap).not.toContain('/projects/' + slug + '/');
  }
  expect(sitemap).not.toContain('template');

  // Verify rights & AI crawler reservation files remain published intact.
  const robots = await fs.readFile('dist/robots.txt', 'utf8');
  expect(robots).toContain('Disallow: /works');
  expect(robots).toContain('Disallow: /cv');
  expect(robots).toContain('Disallow: /laboratory');
  const tdm = await fs.readFile('dist/.well-known/tdmrep.json', 'utf8');
  expect(tdm).toContain('"/works"');
  expect(tdm).toContain('"/cv"');
  expect(tdm).toContain('"/laboratory"');
  await expect(fs.access('dist/rights.txt')).resolves.toBeUndefined();
  await expect(fs.access('dist/llms.txt')).resolves.toBeUndefined();
});
