import { advanceTime, render, screen, userEvent } from '@soundor/testing-library/react';
import { parameters as p } from 'soundor:parameters';
import { expect, test } from 'vitest';
import { App } from '../app';

const dial = (name: string) => screen.getByRole('adjustable', { name, exact: true });
const button = (name: string) => screen.getByRole('togglebutton', { name, exact: true });

test('every host parameter has a named control', async () => {
  await render(<App />);
  for (const param of Object.values(p)) {
    const control = typeof param.get() === 'boolean' ? button : dial;
    expect(control(param.info.label)).toBeDefined();
  }
});

test('solo ignores the blend and switching back restores the mix', async () => {
  await render(<App />);
  const user = userEvent.setup();
  await user.click(button('Rectifier'));
  expect(screen.getByText('JCM ONLY')).toBeDefined();
  expect(dial('Blend').accessibility.state?.disabled).toBe(true);
  await user.click(button('JCM'));
  expect(screen.getByText('MUTED')).toBeDefined();
  await user.click(button('Rectifier'));
  expect(screen.getByText('TRIPLE ONLY')).toBeDefined();
  await user.click(button('JCM'));
  expect(p.blend.get()).toBe(50);
  expect(dial('Blend').accessibility.state?.disabled).not.toBe(true);
});

test('keyboard editing, reset and cabinet switches are independent', async () => {
  await render(<App />);
  const user = userEvent.setup();
  // Each meter exposes its clip reset button before the bypass switch.
  await user.tab();
  await user.tab();
  await user.tab();
  expect(button('Bypass')).toHaveFocus();
  const old = p.rectoGain.get();
  const jcm = p.jcmGain.get();
  dial('Rectifier Gain').focus();
  await user.keyboard('{ArrowUp}');
  await advanceTime(300);
  expect(p.rectoGain.get()).toBeGreaterThan(old);
  expect(p.jcmGain.get()).toBe(jcm);
  await user.keyboard('{Home}');
  await advanceTime(300);
  expect(p.rectoGain.get()).toBe(old);
  await user.click(button('JCM Cab'));
  expect(p.jcmCab.get()).toBe(false);
  expect(p.rectoCab.get()).toBe(true);
});
