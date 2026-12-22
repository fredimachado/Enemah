import { mockNative, publishStream, render, screen, userEvent } from '@soundor/testing-library/react';
import { history } from 'soundor:history';
import { parameters as p } from 'soundor:parameters';
import { presets } from 'soundor:presets';
import { state } from 'soundor:state';
import { expect, test, vi } from 'vitest';
import { App } from '../app';
import { copyCompare, switchCompare } from '../compare';

const button = (name: string) => screen.getByRole('button', {name, exact: true});

test('A/B retains every rig value, sharing only the input, gate, output and bypass', () => {
  const all = Object.values(p);
  const values = () => Object.fromEntries(all.map(param => [param.id, param.get()]));
  const original = values();
  switchCompare('b');
  expect(values()).toEqual(original);
  for (const param of all) {
    const info = param.info;
    const changed = info.type === 'boolean' ? !info.default :
      info.type === 'choice' ? info.options.find(option => option.value !== info.default)!.value :
      info.default === info.max ? info.min : info.max;
    param.set(changed as never);
  }
  const changed = values();
  switchCompare('a');
  const {input, gate, output, bypass} = changed;
  expect(values()).toEqual({...original, input, gate, output, bypass});
  history.undo();
  expect(state.compareSide.get()).toBe('b');
  expect(values()).toEqual(changed);
  copyCompare();
  history.undo();
  switchCompare('a');
  expect(values()).toEqual({...original, input, gate, output, bypass});
});

test('the header restores the selected preset and edits, and copies the active rig in either direction', async () => {
  await render(<App />);
  const user = userEvent.setup();
  const side = (name: string) => user.click(screen.getByRole('radio', {name, exact: true}));
  await user.click(button('Next preset'));
  await side('B');
  p.gate.set(-55);
  await user.click(button('Next preset'));
  expect(presets.getSnapshot().name).toBe('Sea Glass');
  p.blend.set(12);
  await side('A');
  expect(button('Amp preset, Enemah')).toBeDefined();
  expect(p.double.get()).toBe(true);
  expect(p.gate.get()).toBe(-55);
  await side('B');
  expect(button('Amp preset, Sea Glass, modified')).toBeDefined();
  expect(p.double.get()).toBe(false);
  expect(p.blend.get()).toBe(12);
  await user.click(button('Copy rig B to A'));
  await side('A');
  expect(p.blend.get()).toBe(12);
  p.spread.set(17);
  await user.click(button('Copy rig A to B'));
  await side('B');
  expect(p.spread.get()).toBe(17);
});

test('calibration rejects quiet, stale and clipped peaks and sets an absolute, undoable trim on Apply', async () => {
  let id = 0;
  const stop = vi.fn();
  mockNative('startCalibration', () => ++id);
  mockNative('stopCalibration', stop);
  p.input.set(-6);
  await render(<App />);
  const user = userEvent.setup();
  const click = (name: string) => user.click(button(name));
  const disabled = () => button('Apply').accessibility.state?.disabled;
  const peak = (value: number, token = id) => publishStream('calibration', new Float32Array([token, value]));
  await click('Calibrate');
  expect(disabled()).toBe(true);
  peak(0.008);
  expect(disabled()).toBe(true);
  peak(1);
  expect(disabled()).toBe(true);
  await click('Retry');
  peak(0.25, id - 1);
  expect(disabled()).toBe(true);
  peak(0.25);
  expect(disabled()).not.toBe(true);
  await click('Cancel');
  expect(p.input.get()).toBe(-6);
  await click('Calibrate');
  expect(disabled()).toBe(true);
  peak(0.25);
  await click('Apply');
  expect(p.input.get()).toBeCloseTo(10.2);
  expect(stop).toHaveBeenCalledTimes(2);
  history.undo();
  expect(p.input.get()).toBe(-6);
});
