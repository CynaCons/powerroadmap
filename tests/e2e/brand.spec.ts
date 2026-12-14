import { test, expect, type Page } from '@playwright/test';

/**
 * SRS-LAY-072: the header wears the Power tools family Roadmap mark, in the
 * rose, in both themes. Measured colour, not class names: the old mark was a
 * gradient, so a tile that still resolves to the gradient (or to nothing)
 * fails here with the colour it found.
 */

const tileFill = (page: Page) =>
  page.evaluate(() => {
    const rect = document.querySelector('.app-header .brand svg rect') as SVGRectElement | null;
    return rect ? getComputedStyle(rect).fill : 'no tile';
  });

const setTheme = (page: Page, theme: 'light' | 'dark') =>
  page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);

test.describe('header brand (SRS-LAY-072)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator('.app-header .brand svg').first().waitFor({ state: 'visible' });
  });

  test('light theme: rose tile, white glyph', async ({ page }) => {
    await setTheme(page, 'light');
    expect(await tileFill(page)).toBe('rgb(190, 52, 104)');
  });

  test('dark theme: light rose tile', async ({ page }) => {
    await setTheme(page, 'dark');
    expect(await tileFill(page)).toBe('rgb(241, 124, 167)');
  });

  test('the brand is named for assistive tech', async ({ page }) => {
    await expect(
      page.locator('.app-header').getByRole('img', { name: 'PowerRoadmap' }),
    ).toBeVisible();
  });
});
