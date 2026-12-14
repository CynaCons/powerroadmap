import { test, expect, type Page } from '@playwright/test';

/**
 * The row panel toolbar and the folding panels (SRS-EDIT-092, SRS-LAY-071).
 *
 * Owner, 2026-12-14: "on the left panel at the top, we probably need a few
 * buttons ... to add a new row, add a new section, indent, outdent ... there's
 * a white gap below the icon and then the first row" and "we should be able
 * to collapse the left side panel and the right side panel."
 */

const gutterRow = (page: Page, label: string) =>
  page.locator('[data-pp-kind="row"]').filter({ hasText: label }).first();

test.beforeEach(async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the side panel docks at the foot on narrow windows');
  await page.goto('/');
  await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
});

test('the corner above the rows holds the toolbar, flush with the first row', async ({ page }) => {
  const bar = page.getByTestId('row-panel-toolbar');
  await expect(bar).toBeVisible();
  const barBox = (await bar.boundingBox())!;
  const area = (await page.locator('.chart-area').boundingBox())!;
  // Top-left of the chart, as tall as the calendar header: no gap above or below.
  expect(Math.round(barBox.y)).toBe(Math.round(area.y));
  expect(Math.round(barBox.x)).toBe(Math.round(area.x));
  const firstRow = (await page.locator('[data-pp-kind="row"]').first().boundingBox())!;
  expect(firstRow.y).toBeGreaterThanOrEqual(barBox.y + barBox.height - 1);
  for (const id of ['add-row', 'add-section', 'indent', 'outdent', 'move-up', 'move-down']) {
    await expect(page.getByTestId(`row-panel-${id}`)).toBeVisible();
  }
});

test('indent and outdent move the selected row in and out of a section', async ({ page }) => {
  await gutterRow(page, 'System architecture').click();
  await expect(page.getByTestId('row-panel-indent')).toBeEnabled();
  await page.getByTestId('row-panel-indent').click();
  await expect(gutterRow(page, 'System architecture')).toHaveAttribute('data-pp-depth', '2');
  await page.getByTestId('row-panel-outdent').click();
  await expect(gutterRow(page, 'System architecture')).toHaveAttribute('data-pp-depth', '1');
  // One undo frame per press.
  await page.keyboard.press('Control+z');
  await expect(gutterRow(page, 'System architecture')).toHaveAttribute('data-pp-depth', '2');
});

test('add row lands below the selected row, inside its section', async ({ page }) => {
  await gutterRow(page, 'System architecture').click();
  const before = await page.locator('[data-pp-kind="row"]').count();
  await page.getByTestId('row-panel-add-row').click();
  await expect(page.locator('[data-pp-kind="row"]')).toHaveCount(before + 1);
  await expect(gutterRow(page, 'New row')).toHaveAttribute('data-pp-depth', '1');
});

test('add section wraps the selected row', async ({ page }) => {
  await gutterRow(page, 'System architecture').click();
  await page.getByTestId('row-panel-add-section').click();
  await expect(gutterRow(page, 'New section')).toHaveAttribute('data-pp-depth', '1');
  await expect(gutterRow(page, 'System architecture')).toHaveAttribute('data-pp-depth', '2');
});

test('both panels fold to a rail and come back, and remember it', async ({ page }) => {
  const chart = page.locator('.chart-area');
  const wide = (await chart.boundingBox())!.width;
  await page.getByTestId('row-panel-fold').click();
  await page.getByTestId('side-panel-fold').click();
  await expect(page.locator('.rowbar--collapsed')).toBeVisible();
  await expect(page.locator('.cmdbar--collapsed')).toBeVisible();
  await expect(page.locator('[data-pp-kind="row"] text')).toHaveCount(0);
  expect((await chart.boundingBox())!.width).toBeGreaterThan(wide + 200);

  await page.reload();
  await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
  await expect(page.locator('.cmdbar--collapsed')).toBeVisible();

  await page.getByTestId('row-panel-fold').click();
  await page.getByTestId('side-panel-fold').click();
  await expect(page.getByTestId('row-panel-toolbar')).toBeVisible();
  await expect(page.locator('.cmdbar--collapsed')).toHaveCount(0);
});
