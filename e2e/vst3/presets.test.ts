import { launchPlugin } from '@soundor/vitest-e2e';
import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';

test('a user preset survives a fresh VST3 instance and can be removed in the editor', async () => {
  const plugin = await launchPlugin();
  // The host uses the same folder as Live. Only touch this test's unique preset.
  const name = 'Enemah test ' + randomUUID();
  const button = (name: string) => plugin.getByRole('button', {name, exact: true});
  const item = (name: string) => plugin.getByRole('menuitem', {name, exact: true});
  const menu = () => plugin.getByRole('button', {name: 'Amp preset', exact: false}).click();
  await plugin.parameter('JCM Delay').set({plain: 0.27});
  await plugin.parameter('Alignment').set(1);
  await plugin.parameter('Double').set(1);
  await plugin.parameter('Spread').set({plain: 15.6});
  await plugin.parameter('Rectifier Output High Cut').set({plain: 5630});
  await button('Save preset').click();
  await expect(plugin.getByRole('textinput', {name: 'Name'})).toHaveFocus();
  await plugin.keyboard.type(name);
  await button('Save').click();
  await expect(button('Amp preset, ' + name)).toBeVisible();
  await plugin.host.recreate();
  await plugin.openEditor();
  await menu();
  await item(name).click();
  await expect(button('Amp preset, ' + name)).toBeVisible();
  try {
    await expect(plugin.parameter('Double')).toHaveNormalizedValue(1);
    await expect(plugin.parameter('Alignment')).toHaveNormalizedValue(1);
    expect((await plugin.parameter('JCM Delay').get()).plain).toBeCloseTo(0.27, 3);
    expect((await plugin.parameter('Spread').get()).plain).toBeCloseTo(15.6);
    expect((await plugin.parameter('Rectifier Output High Cut').get()).plain).toBeCloseTo(5630, 1);
  } finally {
    await button('Manage presets').click();
    await item('Delete preset').click();
    await button('Delete').click();
    await expect(plugin.getByRole('dialog', {name: 'Delete preset'})).toBeHidden();
  }
  await menu();
  await expect(item(name)).toBeHidden();
}, 30000);
