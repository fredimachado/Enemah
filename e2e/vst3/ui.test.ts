import { launchPlugin } from '@soundor/vitest-e2e';
import { expect, test } from 'vitest';

test('the two Mesa selectors and both power switches drive independent host parameters', async () => {
  const plugin = await launchPlugin();
  const toggle = (name: string) => plugin.getByRole('togglebutton', {name, exact: true}).click();
  await toggle('Orange Clean mode');
  await expect(plugin.parameter('Rectifier Orange channel')).toHaveNormalizedValue(0);
  await toggle('Rectifier Orange channel');
  await toggle('Rectifier');
  await expect(plugin.parameter('Rectifier')).toHaveNormalizedValue(0);
  await expect(plugin.parameter('JCM')).toHaveNormalizedValue(1);
  await toggle('JCM');
  await toggle('Rectifier');
  await expect(plugin.parameter('JCM')).toHaveNormalizedValue(0);
  await expect(plugin.parameter('Rectifier')).toHaveNormalizedValue(1);
  await expect(plugin.parameter('Rectifier Orange channel')).toHaveNormalizedValue(1);
  await expect(plugin.parameter('Orange Clean mode')).toHaveNormalizedValue(1);
});

test('Auto Align uses the amp responses before any guitar audio arrives', async () => {
  const plugin = await launchPlugin();
  await plugin.getByRole('radio', {name: 'Align'}).click();
  await plugin.getByRole('button', {name: 'Auto Align'}).click();
  await expect(plugin.parameter('Alignment')).toHaveNormalizedValue(1);
});

test('selecting the JCM input EQ leaves the Rectifier and Double alone', async () => {
  const plugin = await launchPlugin();
  await plugin.getByRole('radio', { name: 'B / JCM', exact: true }).click();
  await plugin.getByRole('togglebutton', { name: 'JCM Input EQ', exact: true }).click();
  await expect(plugin.parameter('JCM Input EQ')).toHaveNormalizedValue(1);
  await expect(plugin.parameter('Rectifier Input EQ')).toHaveNormalizedValue(0);
  await expect(plugin.parameter('Double')).toHaveNormalizedValue(0);
  for (const name of ['Output Low Cut', 'Output High Cut']) {
    await expect(plugin.getByRole('adjustable', {name, exact: true})).toHaveValueText('Off');
  }
});

test('both amps and the mix expose independent output cuts on either page', async () => {
  const plugin = await launchPlugin();
  const dial = (name: string) => plugin.getByRole('adjustable', {name, exact: true});
  await plugin.parameter('Rectifier Output Low Cut').set({plain: 120});
  await expect(dial('Rectifier Output Low Cut')).toHaveValueText('120.0 Hz');
  await expect(dial('JCM Output Low Cut')).toHaveValueText('Off');
  await plugin.parameter('JCM Output High Cut').set({plain: 6000});
  await expect(dial('Output Low Cut')).toHaveValueText('Off');
  await expect(dial('Output High Cut')).toHaveValueText('Off');
  await plugin.getByRole('radio', {name: 'Align', exact: true}).click();
  await expect(dial('JCM Output High Cut')).toHaveValueText('6000.0 Hz');
  await dial('JCM Output High Cut').press('Home');
  await expect(plugin.parameter('JCM Output High Cut')).toHaveNormalizedValue(1);
  await expect(dial('Rectifier Output Low Cut')).toHaveValueText('120.0 Hz');
});

test('moving Blend all the way to B selects the Marshall', async () => {
  const plugin = await launchPlugin();
  await plugin.getByRole('adjustable', { name: 'Blend' }).drag({deltaY: -250});
  await expect(plugin.parameter('Blend')).toHaveNormalizedValue(1);
  await expect(plugin.getByText('JCM ONLY')).toBeVisible();
});

test('automation reaches the editor and keyboard reset reaches the host', async () => {
  const plugin = await launchPlugin();
  await plugin.parameter('JCM Lead Gain').set({plain: 18});
  const gain = plugin.getByRole('adjustable', { name: 'JCM Lead Gain' });
  await expect(gain).toHaveValueText('18.0');
  await gain.press('Home');
  await expect(gain).toHaveFocus();
  await expect(gain).toHaveValueText('8.5');
});

test('Enemah loads both matched cabs and restores the factory rig', async () => {
  const plugin = await launchPlugin();
  const choose = async (name: string) => {
    await plugin.getByRole('button', { name: 'Amp preset', exact: false }).click();
    await plugin.getByRole('menuitem', { name, exact: true }).click();
  };
  await choose('Enemah');
  for (const label of ['Rectifier Enemah cab', 'JCM Enemah cab', 'JCM Channel A']) {
    await expect(plugin.parameter(label)).toHaveNormalizedValue(1);
  }
  await expect(plugin.getByRole('adjustable', { name: 'Blend' })).toHaveValueText('40.0 %');
  await choose('Enemah Smooth');
  await expect(plugin.getByRole('adjustable', { name: 'Blend' })).toHaveValueText('48.0 %');
  await expect(plugin.getByRole('adjustable', { name: 'JCM Gain A' })).toHaveValueText('9.5');
  await choose('Enemah Live');
  await expect(plugin.getByRole('adjustable', { name: 'Rectifier Gain', exact: true })).toHaveValueText('9.0');
  await expect(plugin.getByRole('adjustable', { name: 'Blend' })).toHaveValueText('55.4 %');
  await expect(plugin.parameter('Alignment')).toHaveNormalizedValue(1);
  await expect(plugin.parameter('Double')).toHaveNormalizedValue(1);
  await expect(plugin.getByRole('adjustable', { name: 'Spread' })).toHaveValueText('12.6 ms');
  await choose('Enemah Studio');
  await expect(plugin.getByRole('adjustable', { name: 'Blend' })).toHaveValueText('42.0 %');
  await expect(plugin.getByRole('adjustable', { name: 'JCM Bass' })).toHaveValueText('6.0');
  await expect(plugin.getByRole('adjustable', { name: 'Output Low Cut', exact: true })).toHaveValueText('26.0 Hz');
  await expect(plugin.parameter('JCM Input EQ')).toHaveNormalizedValue(0);
  await expect(plugin.parameter('Double')).toHaveNormalizedValue(1);
  await expect(plugin.getByRole('adjustable', { name: 'Spread' })).toHaveValueText('9.6 ms');
  await expect(plugin.parameter('Compressor')).toHaveNormalizedValue(0);
  await choose('Enemah Punch');
  await expect(plugin.parameter('Compressor')).toHaveNormalizedValue(1);
  await expect(plugin.parameter('Alignment')).toHaveNormalizedValue(0);
  await expect(plugin.getByRole('adjustable', { name: 'Blend' })).toHaveValueText('40.0 %');
  await plugin.getByRole('togglebutton', { name: 'Compressor' }).click();
  await expect(plugin.parameter('Compressor')).toHaveNormalizedValue(0);
  await choose('Enemah Studio Punch');
  await expect(plugin.parameter('Compressor')).toHaveNormalizedValue(1);
  await expect(plugin.parameter('Alignment')).toHaveNormalizedValue(1);
  await expect(plugin.getByRole('adjustable', { name: 'Blend' })).toHaveValueText('41.9 %');
  await expect(plugin.getByRole('adjustable', { name: 'JCM Output Low Cut' })).toHaveValueText('105.0 Hz');
  await plugin.getByRole('togglebutton', { name: 'JCM Channel B' }).click();
  await expect(plugin.parameter('JCM Channel A')).toHaveNormalizedValue(0);
  await choose('Default');
  await expect(plugin.parameter('JCM Channel A')).toHaveNormalizedValue(1);
  for (const label of ['Rectifier Enemah cab', 'JCM Enemah cab']) {
    await expect(plugin.parameter(label)).toHaveNormalizedValue(0);
  }
});
