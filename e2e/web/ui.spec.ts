import { expect, test } from '@playwright/test';
import { openPlugin, outputKnob, play, savedParameters } from './plugin';

test('calibration listens to the playing DI and both comparison rigs survive reload', async ({page}) => {
  await openPlugin(page);
  const button = (name: string) => page.getByRole('button', {name, exact: true}).first();
  const side = (name: string) => page.getByRole('radio', {name, exact: true}).first();
  await play(page);
  await button('Calibrate').click();
  await expect(button('Apply')).toBeEnabled();
  await button('Apply').click();
  await side('B').click();
  await button('Next preset').click();
  await expect.poll(() => savedParameters(page)).toMatchObject({double: true, compressor: true});
  await page.reload();
  await expect(button('Copy rig B to A')).toBeVisible();
  await side('A').click();
  await expect.poll(() => savedParameters(page)).toMatchObject({double: false, compressor: false});
  await side('B').click();
  await expect(button('Amp preset, Enemah')).toBeVisible();
});

test('user presets survive reload, rename and delete without touching the factory list', async ({page}) => {
  await openPlugin(page);
  const button = (name: string) => page.getByRole('button', {name, exact: true});
  const menu = () => page.getByRole('button', {name: /^Amp preset,/}).click();
  const item = (name: string) => page.getByRole('menuitem', {name, exact: true});
  const field = page.getByRole('textbox', {name: 'Name', exact: true});
  await menu();
  await item('Enemah').click();
  await button('Save preset').click();
  await field.fill('My Live');
  await page.keyboard.press('Enter');
  await expect(button('Amp preset, My Live')).toBeVisible();
  await button('Next preset').click();
  await expect(button('Amp preset, Default')).toBeVisible();
  await page.reload();
  await menu();
  await item('My Live').click();
  await expect.poll(() => savedParameters(page)).toMatchObject({double: true, align: true, compressor: true, jcmInEqFreq: 840});
  await button('Manage presets').click();
  await item('Rename preset').click();
  await field.fill('Rehearsal');
  await button('Rename').click();
  await expect(button('Amp preset, Rehearsal')).toBeVisible();
  await button('Manage presets').click();
  await item('Delete preset').click();
  await button('Delete').click();
  await menu();
  await expect(item('Rehearsal')).toHaveCount(0);
  await expect(item('Enemah')).toBeVisible();
});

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

test('the cabinet pushbuttons work independently by click and keyboard', async ({page}) => {
  await openPlugin(page);
  const recto = page.getByRole('button', {name: 'Rectifier Cab', exact: true});
  const jcm = page.getByRole('button', {name: 'JCM Cab', exact: true});
  await expect(recto).toHaveAttribute('aria-pressed', 'true');
  await recto.click();
  await expect(recto).toHaveAttribute('aria-pressed', 'false');
  await expect(jcm).toHaveAttribute('aria-pressed', 'true');
  await jcm.press('Space');
  await recto.press('Enter');
  await expect.poll(() => savedParameters(page)).toMatchObject({rectoCab: true, jcmCab: false});
  await page.reload();
  await expect(recto).toHaveAttribute('aria-pressed', 'true');
  await expect(jcm).toHaveAttribute('aria-pressed', 'false');
});

test('the channel and power switches latch independently across reloads', async ({page}) => {
  await openPlugin(page);
  const button = (name: string) => page.getByRole('button', {name, exact: true});
  await button('Orange Clean mode').click();
  await expect(button('Rectifier Orange channel')).toHaveAttribute('aria-pressed', 'false');
  await button('Rectifier Orange channel').press('Space');
  await button('JCM').click();
  await button('Rectifier').press('Enter');
  await expect.poll(() => savedParameters(page)).toMatchObject({
    orangeClean: true, rectoOrange: true, rectoOn: false, jcmOn: false,
  });
  await page.reload();
  await expect(button('JCM')).toHaveAttribute('aria-pressed', 'false');
  await button('Rectifier').click();
  await expect(button('Rectifier Orange channel')).toHaveAttribute('aria-pressed', 'true');
  await expect(button('Orange Clean mode')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => savedParameters(page)).toMatchObject({rectoOn: true, jcmOn: false});
});

test('the JCM pushbutton starts out and latches in for Channel B', async ({page}) => {
  await openPlugin(page);
  const button = page.getByRole('button', {name: 'JCM Channel B', exact: true});
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => savedParameters(page)).toMatchObject({jcmChannelA: false});
  await page.reload();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await button.press('Space');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => savedParameters(page)).toMatchObject({jcmChannelA: true});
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
