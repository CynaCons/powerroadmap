import { test, expect, type Page } from '@playwright/test';

/**
 * Sections inside sections (SRS-LAY-062, SRS-LAY-064, SRS-LAY-065).
 *
 * Owner request 2026-12-03: "Can we have it possible to have nested
 * sections?" Driven the way a planner would: right-click a row that is already
 * inside a section and wrap it, then collapse the outer section, then delete
 * the inner one.
 */

const gutterRow = (page: Page, label: string) =>
  page.locator('[data-pp-kind="row"]').filter({ hasText: label }).first();

async function openRowMenu(page: Page, label: string) {
  const row = gutterRow(page, label);
  const box = await row.boundingBox();
  if (!box) throw new Error(`row "${label}" not found in the gutter`);
  await page.mouse.click(box.x + 20, box.y + box.height / 2, { button: 'right' });
  return page.locator('[role="menu"], .context-menu').first();
}

test.describe('nested sections', () => {
  test('wrapping a row inside a section makes a sub-section', async ({ page }) => {
    await page.goto('/');
    await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
    await expect(gutterRow(page, 'Database migration')).toHaveAttribute('data-pp-depth', '1');

    const menu = await openRowMenu(page, 'Database migration');
    await menu.getByRole('menuitem', { name: 'Wrap in a new section' }).click();

    // The new section sits inside Platform, and the row one level further in.
    await expect(gutterRow(page, 'New section')).toHaveAttribute('data-pp-depth', '1');
    await expect(gutterRow(page, 'Database migration')).toHaveAttribute('data-pp-depth', '2');

    // The deeper name starts further right than its section's name.
    const sectionX = await gutterRow(page, 'New section').locator('text').first().getAttribute('x');
    const rowX = await gutterRow(page, 'Database migration').locator('text').first().getAttribute('x');
    expect(Number(sectionX)).toBeGreaterThan(38);
    expect(Number(rowX)).toBeGreaterThan(30);
  });

  test('collapsing the outer section hides every level beneath it', async ({ page }) => {
    await page.goto('/');
    await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
    const menu = await openRowMenu(page, 'Database migration');
    await menu.getByRole('menuitem', { name: 'Wrap in a new section' }).click();
    await expect(gutterRow(page, 'New section')).toBeVisible();

    await gutterRow(page, 'Platform').locator('[data-pp-chevron]').click();
    await expect(page.locator('[data-pp-kind="row"]').filter({ hasText: 'New section' })).toHaveCount(0);
    await expect(page.locator('[data-pp-kind="row"]').filter({ hasText: 'Database migration' })).toHaveCount(0);

    await gutterRow(page, 'Platform').locator('[data-pp-chevron]').click();
    await expect(gutterRow(page, 'Database migration')).toHaveAttribute('data-pp-depth', '2');
  });

  test('a section can be moved into another section', async ({ page }) => {
    await page.goto('/');
    await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
    let menu = await openRowMenu(page, 'Database migration');
    await menu.getByRole('menuitem', { name: 'Wrap in a new section' }).click();

    // A section is offered the other sections, never itself.
    menu = await openRowMenu(page, 'New section');
    const move = menu.getByRole('menuitem', { name: 'Move to section' });
    await move.hover();
    const sub = menu.locator('[data-pp-submenu="move-to"]');
    await expect(sub).toBeVisible();
    await expect(sub).not.toContainText('New section');
    await expect(sub).toContainText('Release');
    await sub.getByRole('menuitem', { name: /Release/ }).click();
    await expect(gutterRow(page, 'New section')).toHaveAttribute('data-pp-depth', '1');
    await expect(gutterRow(page, 'Database migration')).toHaveAttribute('data-pp-depth', '2');
  });

  test('deleting a sub-section takes its rows and leaves its parent', async ({ page }) => {
    await page.goto('/');
    await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
    let menu = await openRowMenu(page, 'Database migration');
    await menu.getByRole('menuitem', { name: 'Wrap in a new section' }).click();

    menu = await openRowMenu(page, 'New section');
    await menu.getByRole('menuitem', { name: 'Delete section and its rows' }).click();
    await expect(gutterRow(page, 'Platform')).toBeVisible();
    await expect(page.locator('[data-pp-kind="row"]').filter({ hasText: 'Database migration' })).toHaveCount(0);
    await expect(page.locator('[data-pp-kind="row"]').filter({ hasText: 'New section' })).toHaveCount(0);
  });
});
