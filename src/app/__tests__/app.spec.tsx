import { advanceTime, mockNative, render, screen, userEvent } from '@soundor/testing-library/react';
import { parameters as p } from 'soundor:parameters';
import { history } from 'soundor:history';
import { expect, test } from 'vitest';
import { App } from '../app';
import { ampInputs } from '../amp-inputs';

function mockPulse() {
  const data = new Float32Array(961);
  data[0] = 48000;
  data[1 + 2*36] = 1;
  data[2 + 2*12] = 0.7;
  mockNative('ampResponses', () => data);
}

const dial = (name: string) => screen.getByRole('adjustable', { name, exact: true });
const button = (name: string) => screen.getByRole('togglebutton', { name, exact: true });

test('every host parameter has a named control', async () => {
  mockPulse();
  await render(<App />);
  const user = userEvent.setup();
  const jcmPanel = new Set<string>(Object.values(ampInputs.jcm).map(param => param.id));
  const alignment = new Set<string>(['align', 'rectoDelay', 'jcmDelay']);
  for (const jcm of [false, true]) {
    if (jcm) await user.click(screen.getByRole('radio', { name: 'B / JCM' }));
    for (const param of Object.values(p)) {
      if (jcmPanel.has(param.id) !== jcm) continue;
      if (alignment.has(param.id)) continue;
      const role = ({boolean: 'togglebutton', choice: 'radiogroup', float32: 'adjustable'} as const)[param.info.type];
      const name = param === p.jcmChannelA ? 'JCM Channel B' : param.info.label;
      expect(screen.getByRole(role, { name, exact: true })).toBeDefined();
    }
  }
  await user.click(screen.getByRole('radio', {name: 'Align'}));
  expect(button('Alignment')).toBeDefined();
  expect(dial('Rectifier Delay')).toBeDefined();
  expect(dial('JCM Delay')).toBeDefined();
  for (const name of ['Rectifier', 'JCM']) {
    expect(dial(`${name} Output Low Cut`)).toBeDefined();
    expect(dial(`${name} Output High Cut`)).toBeDefined();
  }
});

test('Auto Align works without playback and preserves bypassed values', async () => {
  mockPulse();
  await render(<App />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('radio', {name: 'Align'}));
  const auto = screen.getByRole('button', {name: 'Auto Align'});
  expect(p.align.get()).toBe(false);
  await user.click(auto);
  expect(p.align.get()).toBe(true);
  expect(p.rectoDelay.get()).toBe(0);
  expect(p.jcmDelay.get()).toBeCloseTo(0.5, 3);
  await user.click(button('Alignment'));
  expect(p.jcmDelay.get()).toBeCloseTo(0.5, 3);
  await user.click(screen.getByRole('button', {name: 'Reset delays'}));
  expect(p.jcmDelay.get()).toBe(0);
});

test('both input EQs are editable without Double and copy in either direction', async () => {
  await render(<App />);
  const user = userEvent.setup();
  await user.click(button('Rectifier Input EQ'));
  await user.click(screen.getByRole('radio', { name: 'Low Shelf' }));
  await user.wheel(dial('Rectifier Input EQ band'), {deltaY: -10});
  expect(p.rectoInEqQ.get()).toBeGreaterThan(p.jcmInEqQ.get());
  await user.click(screen.getByRole('button', { name: 'Copy EQ A to B' }));
  await user.click(screen.getByRole('radio', { name: 'B / JCM' }));
  expect(p.jcmInEq.get()).toBe(true);
  expect(p.jcmInEqQ.get()).toBe(p.rectoInEqQ.get());
  expect(p.jcmInEqType.get()).toBe('lowShelf');
  await user.click(screen.getByRole('radio', { name: 'High Shelf' }));
  expect(p.rectoInEqType.get()).toBe('lowShelf');
  expect(p.jcmInEqType.get()).toBe('highShelf');
  await user.click(screen.getByRole('button', { name: 'Copy EQ B to A' }));
  expect(p.rectoInEqType.get()).toBe('highShelf');
  expect(p.double.get()).toBe(false);
  expect(p.outLowCut.format()).toBe('Off');
  expect(p.outHighCut.format()).toBe('Off');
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

test('all four mix knobs reset to their defaults with Home', async () => {
  await render(<App />);
  const user = userEvent.setup();
  for (const param of [p.input, p.output, p.blend, p.spread]) {
    const before = param.get();
    dial(param.info.label).focus();
    await user.keyboard('{ArrowUp}');
    await advanceTime(300);
    expect(param.get()).toBeGreaterThan(before);
    await user.keyboard('{Home}');
    await advanceTime(300);
    expect(param.get()).toBe(before);
  }
  expect(screen.getByText(/A 50%\s+B 50%/)).toBeDefined();
});

test('keyboard editing, reset and cabinet switches are independent', async () => {
  await render(<App />);
  const user = userEvent.setup();
  for (const name of ['Previous preset', 'Amp preset, Default', 'Next preset', 'Save preset', 'Manage presets']) {
    await user.tab();
    expect(screen.getByRole('button', {name, exact: true})).toHaveFocus();
  }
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
  expect(screen.getByText('PUSH ON')).toBeDefined();
  expect(screen.getByText('(CH. B)')).toBeDefined();
  expect(screen.getByText('CH. A / NORMAL')).toBeDefined();
  expect(p.jcmChannelA.get()).toBe(true);
  await user.click(button('JCM Channel B'));
  expect(screen.getByText('CH. B / LEAD')).toBeDefined();
  expect(p.jcmChannelA.get()).toBe(false);
  for (const param of [p.orangeGain, p.jcmGainA]) {
    const before = param.get();
    dial(param.info.label).focus();
    await user.keyboard('{ArrowUp}');
    await advanceTime(300);
    expect(param.get()).toBeGreaterThan(before);
  }
  await user.click(button('Rectifier Orange channel'));
  button('JCM Channel B').focus();
  await user.keyboard('{Enter}');
  expect(p.jcmChannelA.get()).toBe(true);
  expect(screen.getByText('CH. A / NORMAL')).toBeDefined();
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
  await user.click(screen.getByRole('button', { name: /^Amp preset,/ }));
  await user.click(screen.getByRole('menuitem', { name: 'Enemah Live', exact: true }));
  expect(p.rectoGain.get()).toBe(9);
  expect(p.rectoMaster.get()).toBe(3.5);
  expect(p.rectoInEq.get() && p.jcmInEq.get()).toBe(true);
  expect(p.rectoInLowCut.get()).toBeCloseTo(183.56078);
  expect(p.jcmInEqFreq.get()).toBeCloseTo(639.6657);
  expect(p.jcmInEqGain.get()).toBe(5);
  expect(p.jcmInEqQ.get()).toBeCloseTo(0.7776887, 6);
  expect(p.rectoOutHighCut.get()).toBeCloseTo(4941.77);
  expect(p.jcmOutHighCut.get()).toBeCloseTo(8040.8203);
  expect(p.align.get()).toBe(true);
  expect(p.jcmDelay.get()).toBeCloseTo(0.091, 3);
  expect(p.jcmChannelA.get()).toBe(true);
  expect(p.jcmGainA.get()).toBe(10);
  expect(p.rectoEnemah.get() && p.jcmEnemah.get()).toBe(true);
  expect(p.invert.get()).toBe(false);
  expect(p.blend.get()).toBeCloseTo(55.4);
  expect(p.double.get()).toBe(true);
  expect(p.spread.get()).toBeCloseTo(12.6);
  expect(p.output.get()).toBe(-8);
  expect(p.input.get()).toBe(-2);
  history.undo();
  expect(p.blend.get()).toBe(35);
  expect(p.double.get()).toBe(false);
  expect(p.spread.get()).toBe(6);
});

test('Enemah Studio replaces Live EQ and alignment while preserving the interface trims', async () => {
  await render(<App />);
  const user = userEvent.setup();
  const load = async (name: string) => {
    await user.click(screen.getByRole('button', { name: /^Amp preset,/ }));
    await user.click(screen.getByRole('menuitem', { name, exact: true }));
  };
  p.input.set(-2);
  p.output.set(-8);
  await load('Enemah Live');
  await user.click(button('Double'));
  await load('Enemah Studio');
  expect(p.rectoInEq.get()).toBe(true);
  expect(p.rectoInEqFreq.get()).toBe(240);
  expect(p.rectoInEqGain.get()).toBe(-3);
  expect(p.rectoInEqQ.get()).toBeCloseTo(1.35);
  expect(p.rectoInLowCut.get()).toBe(20);
  expect(p.jcmInEq.get()).toBe(false);
  expect(p.jcmBass.get()).toBe(6);
  expect(p.jcmVolumeA.get()).toBe(4);
  expect(p.rectoOutHighCut.get()).toBe(16426);
  expect(p.jcmOutHighCut.get()).toBe(20000);
  expect(p.outLowCut.get()).toBe(26);
  expect(p.align.get()).toBe(true);
  expect(p.rectoDelay.get()).toBeCloseTo(0.003, 4);
  expect(p.jcmDelay.get()).toBe(0);
  expect(p.blend.get()).toBe(42);
  expect(p.double.get()).toBe(true);
  expect(p.spread.get()).toBeCloseTo(9.6);
  expect(p.input.get()).toBe(-2);
  expect(p.output.get()).toBe(-8);
});

test('Studio Punch restores both EQs, JCM delay and compression from a modified Punch rig', async () => {
  await render(<App />);
  const user = userEvent.setup();
  const load = async (name: string) => {
    await user.click(screen.getByRole('button', { name: /^Amp preset,/ }));
    await user.click(screen.getByRole('menuitem', { name, exact: true }));
  };
  await load('Enemah Punch');
  p.compressor.set(false);
  p.double.set(false);
  p.spread.set(5);
  await load('Enemah Studio Punch');
  expect(p.rectoInEq.get() && p.jcmInEq.get()).toBe(true);
  expect(p.rectoInLowCut.get()).toBe(178);
  expect(p.rectoInHighCut.get()).toBe(3942);
  expect(p.rectoDefinition.get()).toBeCloseTo(-1.9);
  expect(p.jcmInEqFreq.get()).toBe(270);
  expect(p.jcmDefinition.get()).toBeCloseTo(1.8);
  expect(p.rectoOutHighCut.get()).toBe(20000);
  expect(p.jcmOutLowCut.get()).toBe(105);
  expect(p.outLowCut.get()).toBe(20);
  expect(p.align.get()).toBe(true);
  expect(p.jcmDelay.get()).toBeCloseTo(0.03, 4);
  expect(p.compressor.get() && p.double.get()).toBe(true);
  expect(p.spread.get()).toBeCloseTo(9.6);
});

test('switching between Enemah voicings preserves interface levels and doubling', async () => {
  await render(<App />);
  const user = userEvent.setup();
  const load = async (name: string) => {
    await user.click(screen.getByRole('button', { name: /^Amp preset,/ }));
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
  await user.click(button('JCM Channel B'));
  await load('Default');
  expect(p.double.get()).toBe(true);
  expect(p.spread.get()).toBe(13);
  expect(p.rectoEnemah.get() || p.jcmEnemah.get()).toBe(false);
  expect(p.jcmChannelA.get()).toBe(true);
  expect(p.output.get()).toBe(-8);
});
