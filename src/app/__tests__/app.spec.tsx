import { advanceTime, render, screen, userEvent } from '@soundor/testing-library/react';
import { parameters as p } from 'soundor:parameters';
import { history } from 'soundor:history';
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
  await user.tab();
  expect(screen.getByRole('button', { name: 'Amp preset' })).toHaveFocus();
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

test('the channel switches recall the independent gain knobs', async () => {
  await render(<App />);
  const user = userEvent.setup();
  const red = p.rectoGain.get();
  const lead = p.jcmGain.get();
  await user.click(button('Orange Clean mode'));
  expect(screen.getByText('A / RED MODERN')).toBeDefined();
  await user.click(button('Rectifier Orange channel'));
  expect(screen.getByText('A / ORANGE CLEAN')).toBeDefined();
  await user.click(button('Orange Clean mode'));
  expect(screen.getByText('A / ORANGE VINTAGE')).toBeDefined();
  await user.click(button('JCM Channel A'));
  expect(screen.getByText('B / NORMAL')).toBeDefined();
  for (const param of [p.orangeGain, p.jcmGainA]) {
    const before = param.get();
    dial(param.info.label).focus();
    await user.keyboard('{ArrowUp}');
    await advanceTime(300);
    expect(param.get()).toBeGreaterThan(before);
  }
  await user.click(button('Rectifier Orange channel'));
  await user.click(button('JCM Channel A'));
  expect(p.rectoGain.get()).toBe(red);
  expect(p.jcmGain.get()).toBe(lead);
});

test('Enemah Live recalls the captured rig and its stereo settings in one edit', async () => {
  await render(<App />);
  const user = userEvent.setup();
  p.output.set(-8);
  p.input.set(-2);
  p.invert.set(true);
  p.blend.set(35);
  await user.click(screen.getByRole('button', { name: 'Amp preset' }));
  await user.click(screen.getByRole('menuitem', { name: 'Enemah Live', exact: true }));
  expect(p.rectoGain.get()).toBeCloseTo(6.6);
  expect(p.rectoMaster.get()).toBeCloseTo(4.3);
  expect(p.jcmChannelA.get()).toBe(true);
  expect(p.jcmGainA.get()).toBe(10);
  expect(p.rectoEnemah.get() && p.jcmEnemah.get()).toBe(true);
  expect(p.invert.get()).toBe(false);
  expect(p.blend.get()).toBe(50);
  expect(p.double.get()).toBe(true);
  expect(p.spread.get()).toBeCloseTo(9.6);
  expect(p.output.get()).toBe(-8);
  expect(p.input.get()).toBe(-2);
  history.undo();
  expect(p.blend.get()).toBe(35);
  expect(p.double.get()).toBe(false);
  expect(p.spread.get()).toBe(6);
});

test('switching between Enemah voicings preserves interface levels and doubling', async () => {
  await render(<App />);
  const user = userEvent.setup();
  const load = async (name: string) => {
    await user.click(screen.getByRole('button', { name: 'Amp preset' }));
    await user.click(screen.getByRole('menuitem', { name, exact: true }));
  };
  p.input.set(-2);
  p.output.set(-8);
  expect(p.double.get()).toBe(false);
  expect(p.spread.get()).toBe(6);
  await user.click(button('Double'));
  p.spread.set(13);
  expect(p.rectoEnemah.get()).toBe(false);
  expect(p.jcmEnemah.get()).toBe(false);
  await user.click(button('Rectifier Enemah cab'));
  expect(p.rectoEnemah.get()).toBe(true);
  expect(p.jcmEnemah.get()).toBe(false);
  await user.click(button('Rectifier Cab'));
  expect(p.rectoEnemah.get()).toBe(true);
  expect(p.rectoCab.get()).toBe(false);
  await load('Enemah Smooth');
  expect(p.rectoCab.get() && p.jcmCab.get()).toBe(true);
  expect(p.rectoEnemah.get() && p.jcmEnemah.get()).toBe(true);
  expect(p.rectoOrange.get()).toBe(false);
  expect(p.rectoGain.get()).toBeCloseTo(9.2);
  expect(p.jcmChannelA.get()).toBe(true);
  expect(p.jcmGainA.get()).toBe(9.5);
  expect(p.jcmVolumeA.get()).toBeCloseTo(4.2);
  expect(p.jcmBass.get()).toBe(3.5);
  expect(p.jcmTreble.get()).toBe(5.5);
  expect(p.blend.get()).toBe(48);
  expect(p.double.get()).toBe(true);
  expect(p.spread.get()).toBe(13);
  expect(p.input.get()).toBe(-2);
  expect(p.output.get()).toBe(-8);
  await load('Enemah');
  expect(p.jcmBass.get()).toBe(5.5);
  expect(p.jcmTreble.get()).toBe(6.5);
  expect(p.rectoCab.get() && p.jcmCab.get()).toBe(true);
  expect(p.rectoEnemah.get() && p.jcmEnemah.get()).toBe(true);
  expect(p.rectoOrange.get()).toBe(false);
  expect(p.rectoGain.get()).toBe(9);
  expect(p.jcmChannelA.get()).toBe(true);
  expect(p.jcmGainA.get()).toBe(10);
  expect(p.jcmVolumeA.get()).toBe(4);
  expect(p.blend.get()).toBe(40);
  expect(p.double.get()).toBe(true);
  expect(p.spread.get()).toBe(13);
  expect(p.input.get()).toBe(-2);
  expect(p.output.get()).toBe(-8);
  await load('Default');
  expect(p.double.get()).toBe(true);
  expect(p.spread.get()).toBe(13);
  expect(p.rectoEnemah.get() || p.jcmEnemah.get()).toBe(false);
  expect(p.jcmChannelA.get()).toBe(false);
  expect(p.output.get()).toBe(-8);
});
