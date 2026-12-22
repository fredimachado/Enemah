import { render, screen, testPresets, userEvent } from '@soundor/testing-library/react';
import { parameters as p } from 'soundor:parameters';
import { presets } from 'soundor:presets';
import { expect, test } from 'vitest';
import { App } from '../app';

const button = (name: string) => screen.getByRole('button', {name, exact: true});
const item = (name: string) => screen.getByRole('menuitem', {name, exact: true});
const field = () => screen.getByLabelText('Name');

async function setup() {
  await render(<App />);
  const user = userEvent.setup();
  const click = (label: string) => user.click(button(label));
  const type = async (name: string) => {
    await user.clear(field());
    await user.type(field(), name);
  };
  const save = async (name: string) => {
    await click('Save preset');
    await type(name);
    await user.keyboard('{Enter}');
  };
  const choose = async (name: string) => {
    await user.click(screen.getByRole('button', {name: /^Amp preset/}));
    await user.click(item(name));
  };
  const manage = async (label: string) => {
    await click('Manage presets');
    await user.click(item(label));
  };
  return {user, click, type, save, choose, manage};
}

test('the factory bank recalls each active channel and stereo setting without changing trims', async () => {
  const {click, choose} = await setup();
  const sounds = [
    ['Sea Glass', 'Clean', 'Off', false, 6, true],
    ['Gold Rush', 'Off', 'A', false, 6, false],
    ['Amber Drive', 'Vintage', 'Off', false, 6, false],
    ['Wide Open', 'Clean', 'A', true, 14, false],
    ['Blacktop', 'Red', 'B', false, 6, false],
    ['Drop Zone', 'Red', 'Off', true, 8.4, false],
    ['4100 Lead', 'Off', 'B', false, 6, true],
  ] as const;
  expect(presets.list().filter(preset => preset.ref.source === 'factory').map(preset => preset.name))
    .toEqual(['Default', 'Enemah', ...sounds.map(([name]) => name)]);
  p.input.set(-2);
  p.output.set(-8);
  await choose('Enemah');
  for (const [name, rectifier, marshall, double, spread, compressor] of sounds) {
    await click('Next preset');
    expect(presets.getSnapshot().name).toBe(name);
    expect(!p.rectoOn.get() ? 'Off' : !p.rectoOrange.get() ? 'Red' : p.orangeClean.get() ? 'Clean' : 'Vintage')
      .toBe(rectifier);
    expect(!p.jcmOn.get() ? 'Off' : p.jcmChannelA.get() ? 'A' : 'B').toBe(marshall);
    expect(p.double.get()).toBe(double);
    expect(p.spread.get()).toBeCloseTo(spread);
    expect(p.compressor.get()).toBe(compressor);
    expect([p.input.get(), p.output.get()]).toEqual([-2, -8]);
  }
});

test('a user preset recalls both rigs and Double, preserves levels and wraps in the arrow list', async () => {
  const {user, click, save, choose} = await setup();
  await choose('Enemah');
  p.jcmDelay.set(0.164);
  p.jcmOutLowCut.set(160);
  p.rectoOutHighCut.set(3500);
  p.spread.set(13.2);
  p.input.set(4);
  p.output.set(-3);
  await save('My rig');
  expect(presets.getSnapshot().selected).toEqual({source: 'user', id: 'My rig'});
  expect(button('Amp preset, My rig')).toBeDefined();
  await user.click(screen.getByRole('togglebutton',{name: 'Double'}));
  expect(button('Amp preset, My rig, modified')).toBeDefined();
  await click('Next preset');
  expect(presets.getSnapshot().name).toBe('Default');
  expect(p.compressor.get()).toBe(false);
  p.spread.set(7);
  p.input.set(-6);
  p.output.set(-8);
  await click('Previous preset');
  expect(presets.getSnapshot().name).toBe('My rig');
  expect(p.compressor.get()).toBe(true);
  expect(p.jcmChannelA.get()).toBe(true);
  expect(p.blend.get()).toBeCloseTo(42.8);
  expect(p.jcmInEqGain.get()).toBeCloseTo(-2.1);
  expect(p.rectoInLowCut.get()).toBe(32);
  expect(p.jcmDelay.get()).toBeCloseTo(0.164, 3);
  expect(p.jcmOutLowCut.get()).toBe(160);
  expect(p.rectoOutHighCut.get()).toBe(3500);
  expect(p.double.get()).toBe(true);
  expect(p.spread.get()).toBeCloseTo(13.2);
  expect([p.input.get(),p.output.get()]).toEqual([-6,-8]);
});

test('factory names make a user copy, and overwriting updates only that copy', async () => {
  const {click, save} = await setup();
  const factory = presets.list()[0];
  const original = presets.export(factory.ref).text;
  await save(factory.name);
  p.double.set(true);
  p.spread.set(17);
  p.jcmMid.set(2);
  await click('Save preset');
  expect(field().value).toBe(factory.name);
  await click('Replace');
  expect(Object.keys(testPresets.files())).toEqual([factory.name]);
  expect(presets.export(factory.ref).text).toBe(original);
  await click('Next preset');
  p.double.set(false);
  await click('Previous preset');
  expect(p.jcmMid.get()).toBe(2);
  expect(p.double.get()).toBe(true);
  expect(p.spread.get()).toBe(17);
});

test('rename discloses pending edits, delete needs confirmation and leaves the sound intact', async () => {
  const {click, type, save, manage, choose} = await setup();
  p.blend.set(14);
  await save('One');
  await save('Two');
  p.blend.set(27);
  await manage('Rename preset');
  await type('One');
  expect(button('Rename & save').accessibility.state?.disabled).toBe(true);
  await type('Three');
  await click('Rename & save');
  expect(Object.keys(testPresets.files()).sort()).toEqual(['One', 'Three']);
  expect(p.blend.get()).toBe(27);
  await choose('One');
  await choose('Three');
  expect(p.blend.get()).toBe(27);
  await manage('Delete preset');
  await click('Cancel');
  expect(Object.keys(testPresets.files())).toHaveLength(2);
  await manage('Delete preset');
  await click('Delete');
  expect(Object.keys(testPresets.files())).toEqual(['One']);
  expect(p.blend.get()).toBe(27);
  expect(screen.getByRole('button', {name: /^Amp preset, Custom/})).toBeDefined();
});

test('empty names, errors and cancellation keep the dialog and files safe', async () => {
  const {user, click, type} = await setup();
  await click('Manage presets');
  for (const name of ['Delete preset', 'Rename preset']) {
    expect(item(name).accessibility.state?.disabled).toBe(true);
  }
  await user.keyboard('{Escape}');
  await click('Save preset');
  await type('  ');
  expect(button('Save').accessibility.state?.disabled).toBe(true);
  await type('x'.repeat(129));
  await click('Save');
  expect(screen.getByText(/128 characters/)).toBeDefined();
  await user.keyboard('{Escape}');
  expect(button('Save preset')).toHaveFocus();
  expect(testPresets.files()).toEqual({});
});
