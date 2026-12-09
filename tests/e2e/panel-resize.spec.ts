import { test, expect, type Page } from '@playwright/test';

/**
 * The row panel resizes freely (SRS-LAY-066).
 *
 * Owner report 2026-12-09: "In power roadmap I can't resize freely the left
 * side panel". Observed red on c5b4bbf: a mouse drag stopped at 520px on a
 * 1440px window, and a touch or pen drag on the divider did nothing at all,
 * because the divider listened for mousedown while the chart's pointerdown
 * handler took the press first.
 */

const panelW = (page: Page) =>
  page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--row-gutter-w')));

async function open(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.removeItem('powerplanner:gutter-width:v1'));
  await page.reload();
  await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
}

test.describe('row panel divider', () => {
  test('a mouse drag goes past 520px, is kept on reload, and a double-click fits the names again', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'mouse drag; the touch case covers the tablet');
    await open(page);
    const svg = (await page.locator('.chart-area svg').first().boundingBox())!;
    const auto = await panelW(page);
    const y = svg.y + 300;
    const x = svg.x + auto - 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 600, y, { steps: 12 });
    await page.mouse.up();
    const wide = await panelW(page);
    expect(wide).toBeGreaterThan(700);

    // Dragged far right, the chart keeps its minimum room.
    await page.mouse.move(svg.x + wide - 2, y);
    await page.mouse.down();
    await page.mouse.move(svg.x + svg.width + 300, y, { steps: 12 });
    await page.mouse.up();
    expect(await panelW(page)).toBeLessThanOrEqual(svg.width - 160 + 1);

    const kept = await panelW(page);
    await page.reload();
    await page.locator('.chart-area svg').first().waitFor({ state: 'visible' });
    await expect.poll(() => panelW(page)).toBe(kept);

    await page.getByTestId('row-panel-divider').dblclick();
    await expect.poll(() => panelW(page)).toBe(auto);
  });

});

test.describe('row panel divider by touch', () => {
  test.use({ hasTouch: true });
  test('a finger or pen can drag the divider', async ({ page, context, browserName }, info) => {
    test.skip(browserName !== 'chromium' || info.project.name === 'mobile', 'touch is dispatched over CDP, which only Chromium has');
    await open(page);
    const svg = (await page.locator('.chart-area svg').first().boundingBox())!;
    const before = await panelW(page);
    const x = svg.x + before - 2;
    const y = svg.y + Math.min(300, svg.height / 2);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, radiusX: 1, radiusY: 1 }] });
    for (let i = 1; i <= 10; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 15 * i, y, radiusX: 1, radiusY: 1 }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => panelW(page)).toBeGreaterThan(before + 100);
  });
});
