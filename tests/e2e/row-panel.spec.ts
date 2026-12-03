import { test, expect, type Page } from '@playwright/test';

/**
 * The row panel reads at a glance (SRS-LAY-066, SRS-LAY-067, SRS-LAY-068).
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
});
