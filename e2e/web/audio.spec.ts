import { expect, test } from '@playwright/test';
import { openPlugin, outputLevel, outputSlider, play, settledLevel } from './plugin';

test('the WebAssembly amp plays and the post-mix trim changes the level', async ({page}) => {
  await openPlugin(page);
  await play(page);
  await expect.poll(() => outputLevel(page)).toBeGreaterThan(-40);
  const before = await settledLevel(page);
  await outputSlider(page).focus();
  await page.keyboard.press('Home');
  await expect.poll(async () => (await outputLevel(page)) - before).toBeCloseTo(-36, 0);
});
