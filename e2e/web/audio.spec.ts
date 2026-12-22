import { expect, test } from '@playwright/test';
import { openPlugin, outputLevel, outputKnob, play, settledLevel } from './plugin';

test('the four-strum DI plays through the Enemah preset without a live input', async ({page}) => {
  await openPlugin(page);
  await page.getByRole('button', {name: /^Amp preset,/}).click();
  await page.getByRole('menuitem', {name: 'Enemah', exact: true}).click();
  const guitar = page.waitForResponse(response => response.url().endsWith('.wav'));
  await play(page);
  expect((await guitar).ok()).toBe(true);
  await expect.poll(() => outputLevel(page)).toBeGreaterThan(-40);
  await page.getByRole('button', {name: 'Devices', exact: true}).click();
  await expect(page.getByRole('dialog', {name: 'Devices and latency'})).toBeVisible();
});

test('the WebAssembly amp plays and the post-mix trim changes the level', async ({page}) => {
  await openPlugin(page);
  // The level check needs a steady tone instead of the default guitar loop.
  await page.getByRole('button', {name: 'Host settings'}).click();
  await page.getByRole('combobox', {name: 'Input', exact: true}).selectOption({label: 'Oscillator'});
  await page.keyboard.press('Escape');
  await play(page);
  await expect.poll(() => outputLevel(page)).toBeGreaterThan(-40);
  const before = await settledLevel(page);
  await outputKnob(page).focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press('PageDown');
  await expect.poll(async () => (await outputLevel(page)) - before).toBeCloseTo(-36, 0);
});

test.describe('interface routing', () => {
  test('the latency meter reads a software loop of known delay', async ({ page }) => {
    await openPlugin(page);
    const result = await page.evaluate(async () => {
      const measure = (globalThis as unknown as Record<string, (delay: number) => Promise<{ sent: number; heard: number; medianMs: number }>>)
        .enemahMeasureLoop!;
      return { short: await measure(0.012), long: await measure(0.087) };
    });
    // Web Audio adds one 128-sample block to a loop through a delay.
    const block = (128 / 44_100) * 1000;
    for (const [loop, delayMs] of [[result.short, 12], [result.long, 87]] as const) {
      expect(loop.heard).toBe(loop.sent);
      expect(Math.abs(loop.medianMs - (delayMs + block))).toBeLessThan(0.3);
    }
  });

  test('a channel choice hears only that channel, and the mix hears them all', async ({ page }) => {
    await openPlugin(page);
    const levels = await page.evaluate(async () => {
      const render = (globalThis as unknown as Record<string, (channel: number | undefined) => Promise<number>>).enemahRenderChannel!;
      return { left: await render(0), right: await render(1), mixed: await render(undefined) };
    });
    // 0.5 on the left, silence on the right.
    expect(levels.left).toBeCloseTo(0.5, 2);
    expect(levels.right).toBeCloseTo(0, 3);
    expect(levels.mixed).toBeCloseTo(0.25, 2);
  });
});
