import { launchHost, rms, sine } from '@soundor/vitest-e2e';
import { expect, test } from 'vitest';

test('one guitar reaches both outputs and output trim follows the mix', async () => {
  const host = await launchHost();
  const x = sine(440, { seconds: 0.25, amplitude: 0.15 });
  const render = async () => (await host.process({ inputs: [[x]] })).outputs[0]!;
  const y = await render();
  expect(y[1]).toBeCloseToAudio(y[0]!);
  const before = rms(y[0]!.slice(-4096));
  expect(before).toBeGreaterThan(0.01);
  await host.parameter('Output').set({ plain: -12 });
  const after = rms((await render())[0]!.slice(-4096));
  expect(20 * Math.log10(after / before)).toBeCloseTo(-12, 0);
});

test('sessions restore both heads and the blend', async () => {
  const first = await launchHost();
  const settings = {
    'Rectifier Bass': 3, 'Rectifier Orange channel': 1, 'Orange Clean mode': 1,
    'Rectifier Enemah cab': 1, 'JCM Enemah cab': 1,
    'Pick Dynamics': 72, Double: 1, Spread: 13,
    'Orange Gain': 6, 'Orange Master': 4, 'JCM Lead Gain': 17,
    'JCM Channel A': 1, 'JCM Gain A': 7, 'JCM Volume A': 3, Blend: 79, 'JCM Cab': 0,
  };
  for (const [key, plain] of Object.entries(settings)) await first.parameter(key).set({ plain });
  const state = await first.getState();
  const second = await launchHost();
  await second.setState(state);
  for (const [key, plain] of Object.entries(settings)) {
    expect((await second.parameter(key).get()).plain).toBeCloseTo(plain);
  }
});

test('one instrument input produces distinct stereo takes with Double enabled', async () => {
  const host = await launchHost();
  await host.parameter('Double').set({ plain: 1 });
  const x = sine(440, { seconds: 0.25, amplitude: 0.12 });
  const [a,b] = (await host.process({ inputs: [[x]] })).outputs[0]!;
  expect(rms(a!)).toBeGreaterThan(0.01);
  expect(rms(b!)).toBeGreaterThan(0.01);
  expect(rms(a!.map((v, i) => v - b![i]!))).toBeGreaterThan(0.01);
});
