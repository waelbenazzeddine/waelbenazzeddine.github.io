import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
import { PNG } from 'pngjs';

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

test('content, navigation, project warning and real illustration', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /Wael\s+Benazzeddine\./,
  );
  await expect(page.locator('#about')).not.toContainText(/ranked|ranking|2nd/);
  await expect(page.locator('.incoming-name')).toHaveText([
    'Unspoil',
    'PISA',
    'Composites',
  ]);
  await expect(page.locator('#laboratory')).toContainText('Incoming');
  await page.getByRole('link', { name: 'Explore my work' }).click();
  await expect(page).toHaveURL(/#work$/);
  await page.getByRole('link', { name: 'View project', exact: true }).click();
  await expect(page).toHaveURL(/projects\/taharri\/$/);
  await expect(page.getByRole('note')).toContainText(
    'not been independently reviewed',
  );
  await expect(
    page.getByRole('link', { name: 'Open Taharri' }),
  ).toHaveAttribute('href', 'https://waelbenazzeddine.github.io/taharri/');
  const img = page.locator('figure img');
  await expect(img).toBeVisible();
  expect(
    await img.evaluate((el: HTMLImageElement) => el.naturalWidth),
  ).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Back to work' }).click();
  await expect(page).toHaveURL(/#work$/);
});

for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
  test(`responsive at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const dims = await page.evaluate(() => ({
      viewport: innerWidth,
      scroll: document.documentElement.scrollWidth,
      heading: document.querySelector('h1')!.getBoundingClientRect().right,
    }));
    expect(dims.scroll).toBeLessThanOrEqual(dims.viewport);
    expect(dims.heading).toBeLessThanOrEqual(width);
    const image = page.locator('.project-media img');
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

test('reduced motion and no JS keep usable content', async ({ browser }) => {
  const ctx = await browser.newContext({
    javaScriptEnabled: false,
    reducedMotion: 'reduce',
  });
  const pg = await ctx.newPage();
  await pg.goto('/');
  await expect(pg.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(pg.locator('.poster')).toBeVisible();
  await pg.getByRole('link', { name: 'Explore my work' }).click();
  await expect(pg).toHaveURL(/#work$/);
  await pg.getByRole('link', { name: 'View project', exact: true }).click();
  await expect(pg.getByRole('note')).toBeVisible();
  await ctx.close();
});

test('rails react locally and return to baseline at both ends', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const rail = page.locator('[data-rail="top"] canvas');
  await expect(page.locator('[data-rail="top"]')).toHaveAttribute(
    'data-ready',
    'true',
  );
  const data = () => rail.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const baseline = await data();
  await page.mouse.move(640, 5);
  await expect.poll(data).not.toBe(baseline);
  await page.mouse.move(640, 220);
  await expect.poll(data, { timeout: 2500 }).toBe(baseline);
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  const bottom = page.locator('[data-rail="bottom"] canvas');
  const bData = () => bottom.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const original = await bData();
  const box = await bottom.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(640, Math.min(799, box!.y + box!.height - 2));
  await expect.poll(bData).not.toBe(original);
  await page.mouse.move(640, 500);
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
  const background = { x: 445, y: 390, width: 270, height: 165 };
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
  // Fully opaque glyph interiors remain identical while the simulated fluid
  // passes behind them. This catches accidental foreground tint or RGB shift.
  const A = PNG.sync.read(baseline),
    B = PNG.sync.read(active);
  let white = 0,
    changed = 0;
  for (let y = clip.y; y < clip.y + clip.height; y++)
    for (let x = clip.x; x < clip.x + clip.width; x++) {
      const i = (y * A.width + x) * 4;
      if (Math.min(A.data[i], A.data[i + 1], A.data[i + 2]) >= 220) {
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
  expect(white).toBeGreaterThan(500);
  expect(changed / white).toBeLessThan(0.001);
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
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(455, 132);
  await page.mouse.move(742, 175, { steps: 10 });
  await expect(tex).not.toBeVisible();
});

test('accessibility automated checks on both pages', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/', '/projects/taharri/']) {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  }
});

test('only published pages exist in output and sitemap', async () => {
  const sitemap = await fs.readFile('dist/sitemap-0.xml', 'utf8');
  expect(sitemap).toContain('/projects/taharri/');
  for (const slug of ['unspoil', 'pisa', 'composites']) {
    await expect(
      fs.access('dist/projects/' + slug + '/index.html'),
    ).rejects.toThrow();
    expect(sitemap).not.toContain('/projects/' + slug + '/');
  }
  expect(sitemap).not.toContain('template');
});
