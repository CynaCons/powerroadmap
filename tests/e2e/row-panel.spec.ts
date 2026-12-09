import { test, expect, type Page } from '@playwright/test';

/**
 * The row panel reads at a glance (SRS-LAY-066, SRS-LAY-067, SRS-LAY-068,
 * SRS-LAY-069).
 *
 * Owner request 2026-12-03: "evaluate if the left side panel visually is
 * really the best we can do."
 */
const gutterRow = (page: Page, label: string) =>
  page.locator('[data-pp-kind="row"]').filter({ hasText: label }).first();

test.describe('row panel', () => {
  test('a name in a stacked row lines up with its first bar', async ({ page }) => {
    await page.goto('/');
    await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
    // "SW architecture, SWC design" carries a bar and a milestone in two lanes.
    const name = gutterRow(page, 'SW architecture, SWC design').locator('text').first();
    const bar = page.locator('rect[data-pp-kind="task"][data-pp-id="task-swarch"]').first();
    const nb = await name.boundingBox();
    const bb = await bar.boundingBox();
    if (!nb || !bb) throw new Error('name or bar not drawn');
    expect(Math.abs((nb.y + nb.height / 2) - (bb.y + bb.height / 2))).toBeLessThan(4);
  });

  test('each open section draws a rail, and a collapsed one says what it hides', async ({ page }) => {
    await page.goto('/');
    await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
    const rows = page.locator('[data-pp-kind="row"]');
    await expect(page.locator('[data-pp-rail]').first()).toBeAttached();
    const railsBefore = await page.locator('[data-pp-rail]').count();

    await gutterRow(page, 'Application software').locator('[data-pp-chevron]').click();
    await expect(page.locator('[data-pp-rail]')).toHaveCount(railsBefore - 1);
    const count = gutterRow(page, 'Application software').locator('[data-pp-hidden-count]');
    await expect(count).toHaveText('4 rows');
    await expect(rows.filter({ hasText: 'Actuator SWC' })).toHaveCount(0);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`a hovered row keeps its section's rail (${theme})`, async ({ page, isMobile }) => {
      test.skip(!!isMobile, 'hover is a pointer state');
      await page.goto('/');
      await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const row = gutterRow(page, 'Actuator SWC');
      const section = await gutterRow(page, 'Application software').getAttribute('data-pp-id');
      const rail = page.locator(`[data-pp-rail="${section}"]`);
      await row.hover({ position: { x: 150, y: 10 } });
      const rb = await row.boundingBox();
      const lb = await rail.boundingBox();
      if (!rb || !lb) throw new Error('row or rail not drawn');
      // A strip across the rail at the hovered row's middle, read back as
      // pixels: the rail has to be painted there, not hidden under the hover
      // fill. Proved by the strip not being one flat colour.
      const x = lb.x + lb.width / 2;
      const png = await page.screenshot({
        clip: { x: x - 6, y: rb.y + rb.height / 2 - 1, width: 12, height: 2 },
      });
      const distinct = await page.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, 1).data;
        const seen = new Set<string>();
        for (let i = 0; i < d.length; i += 4) seen.add(`${d[i]},${d[i + 1]},${d[i + 2]}`);
        return seen.size;
      }, png.toString('base64'));
      expect(distinct).toBeGreaterThan(1);
    });
  }
});
