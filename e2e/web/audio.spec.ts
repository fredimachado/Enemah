import { expect, test } from '@playwright/test';
import { openPlugin, outputLevel, outputKnob, play, settledLevel } from './plugin';

test('the WebAssembly amp plays and the post-mix trim changes the level', async ({page}) => {
  await openPlugin(page);
  await play(page);
  await expect.poll(() => outputLevel(page)).toBeGreaterThan(-40);
  const before = await settledLevel(page);
  await outputKnob(page).focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press('PageDown');
  await expect.poll(async () => (await outputLevel(page)) - before).toBeCloseTo(-36, 0);
});
