import { expect, test } from '@playwright/test';
import { openPlugin, outputKnob, savedParameters } from './plugin';

test('the static amp curves work with playback stopped', async ({page}) => {
  await openPlugin(page);
  await page.getByRole('radio', {name: 'Align', exact: true}).first().click();
  await page.getByRole('button', {name: 'Auto Align'}).first().click();
  await expect.poll(() => savedParameters(page)).toMatchObject({align: true});
});

test('keyboard output trim survives a reload', async ({page}) => {
  await openPlugin(page);
  const knob = outputKnob(page);
  await knob.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press('PageDown');
  await expect(knob).toHaveAttribute('aria-valuetext', '-36.0 dB');
  await expect.poll(() => savedParameters(page)).toMatchObject({output: -36});
  await page.reload();
  await expect(knob).toHaveAttribute('aria-valuetext', '-36.0 dB');
});

test('both gains can be changed in the real editor', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await openPlugin(page);
  for (const name of ['JCM Lead Gain', 'Rectifier Gain']) {
    const dial = page.getByRole('slider', {name, exact: true}).first();
    const start = await dial.getAttribute('aria-valuetext');
    await dial.focus();
    await page.keyboard.press('ArrowUp');
    await expect(dial).not.toHaveAttribute('aria-valuetext', start!);
    await page.keyboard.press('Home');
    await expect(dial).toHaveAttribute('aria-valuetext', start!);
  }
  expect(errors).toEqual([]);
});
