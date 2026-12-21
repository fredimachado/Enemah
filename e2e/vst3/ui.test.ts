import { launchPlugin } from '@soundor/vitest-e2e';
import { expect, test } from 'vitest';

test('moving Blend all the way to B selects the Marshall', async () => {
  const plugin = await launchPlugin();
  await plugin.getByRole('adjustable', { name: 'Blend' }).drag({deltaX: 400});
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
