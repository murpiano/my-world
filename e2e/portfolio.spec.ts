import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function ready(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
}
async function menu(page: Page, name: string | RegExp) {
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name }).click();
}
async function localProfile(page: Page) {
  await menu(page, 'Open my archive');
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('input[type=password], input[type=email]')).toHaveCount(0);
  await dialog.getByLabel('Name', { exact: true }).fill('Traveller');
  await dialog.getByRole('combobox').fill('Paris');
  await dialog
    .getByRole('option', { name: /^Paris/ })
    .first()
    .click();
  await dialog.getByRole('button', { name: 'Open my archive', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
}

test('local photos survive reload and backup restoration without a backend', async ({
  page,
}, testInfo) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (/supabase/.test(request.url())) external.push(request.url());
  });
  await ready(page);
  await localProfile(page);
  await menu(page, /^Archive \d/);
  const archive = page.getByRole('region', { name: 'Archive', exact: true });
  await archive.getByRole('button', { name: 'Albums', exact: true }).click();
  await archive.getByRole('button', { name: '+ New album', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Title', { exact: true }).fill('Portfolio test album');
  await sheet.getByRole('combobox').first().fill('Paris');
  await sheet
    .getByRole('option', { name: /^Paris/ })
    .first()
    .click();
  await sheet.locator('input[type=file]').setInputFiles('public/apple-touch-icon.png');
  await sheet.getByRole('button', { name: 'Create album', exact: true }).click();
  await expect(sheet).toBeHidden();
  await page.reload();
  await menu(page, /^Archive \d/);
  await archive.getByRole('button', { name: 'Albums', exact: true }).click();
  await archive
    .getByRole('button', { name: /Portfolio test album/ })
    .first()
    .click();
  const photo = archive.locator('img[src^="blob:"]').first();
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await archive.getByRole('button', { name: 'Close', exact: true }).click();
  await menu(page, 'Archive settings profile, backup');
  const downloaded = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Download backup', exact: true }).click();
  const backupPath = testInfo.outputPath('backup.json');
  await (await downloaded).saveAs(backupPath);
  const backup = JSON.parse(await readFile(backupPath, 'utf8'));
  expect(Object.keys(backup.photos)).toHaveLength(1);
  await sheet.locator('input[type=file]').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  });
  await expect(sheet.getByText('That file is not a My World backup.')).toBeVisible();
  await sheet.locator('input[type=file]').setInputFiles(backupPath);
  await sheet.getByRole('button', { name: 'Replace', exact: true }).click();
  await expect(sheet).toBeHidden();
  await menu(page, /^Archive \d/);
  await archive.getByRole('button', { name: 'Albums', exact: true }).click();
  await archive
    .getByRole('button', { name: /Portfolio test album/ })
    .first()
    .click();
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  expect(external).toEqual([]);
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 568, height: 320 },
]) {
  test(`tour and settings fit ${viewport.width}×${viewport.height}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport,
      hasTouch: true,
      isMobile: true,
      locale: 'en-US',
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('http://127.0.0.1:4174');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    const panel = page.getByRole('region', { name: 'The place in focus' });
    await expect(panel.locator('img').first()).toBeVisible();
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    if (viewport.width > viewport.height) {
      const bounds = await panel.boundingBox();
      const play = await page.getByRole('button', { name: 'Play', exact: true }).boundingBox();
      expect(bounds && play && bounds.y + bounds.height <= play.y).toBeTruthy();
    }
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const language = page.getByRole('combobox', { name: 'Language' });
    await expect(language).toBeInViewport();
    await language.selectOption('ru');
    await expect(page.getByRole('combobox', { name: 'Язык' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy();
    expect(errors).toEqual([]);
    await context.close();
  });
}

test('desktop signature responds to hover, opens the profile and respects reduced motion', async ({
  page,
}) => {
  await ready(page);
  await menu(page, /^About/);
  const signature = page.getByRole('link', { name: 'Authored by murpiano — GitHub profile' });
  await expect(signature).toBeVisible();
  await signature.hover();
  await expect(signature).toHaveClass(/mp-signature--awake/);
  await expect(signature).toHaveClass(/mp-signature--paw-visible/);
  const opened = page.waitForEvent('popup');
  await signature.click();
  const popup = await opened;
  await expect.poll(() => popup.url()).toContain('github.com/murpiano');
  await popup.close();
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await menu(page, /^About/);
  const reducedPopup = page.waitForEvent('popup');
  await signature.click();
  const next = await reducedPopup;
  await expect.poll(() => next.url()).toContain('github.com/murpiano');
  await next.close();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('landscape photo viewer keeps adjacent slides away from captions', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await ready(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  const panel = page.getByRole('region', { name: 'The place in focus' });
  await expect(panel.locator('img').first()).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await panel.locator('img').first().click();
  const viewer = page.getByRole('dialog', { name: 'Photo', exact: true });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByRole('button', { name: 'Next photo' })).toBeInViewport();
  await viewer.getByRole('button', { name: 'Next photo' }).click();
  await expect
    .poll(() =>
      viewer
        .locator('[data-current]')
        .evaluate((slide) =>
          slide.parentElement ? getComputedStyle(slide.parentElement).overflow : '',
        ),
    )
    .toBe('hidden');
  const caption = await viewer.locator('aside').first().boundingBox();
  const photo = await viewer.locator('[data-current]').boundingBox();
  expect(caption && photo && caption.x + caption.width < photo.x).toBeTruthy();
  await expect(viewer.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
});
