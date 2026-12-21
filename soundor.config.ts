import { defineSoundorConfig } from '@soundor/config';
import { vst3Runtime } from '@soundor/vst3-runtime';
import { webRuntime } from '@soundor/web-runtime';

const knob = (label: string, value: number, min = 0, max = 10, unit?: string) => ({
  type: 'float32', label, min, max, ...(unit ? {unit} : {}), step: 0.1, default: value,
} as const);
const toggle = (label: string, value = true) => ({type: 'boolean', label, default: value} as const);

export default defineSoundorConfig({
  plugin: {
    id: 'io.github.fredimachado.enemah', name: 'Enemah', version: '0.1.0',
    vendor: { name: 'Fredi Machado' }, kind: 'effect', categories: ['distortion'],
  },
  audio: {
    buses: {
      input: { direction: 'input', name: 'Guitar' },
      output: { direction: 'output', name: 'Mix' },
    },
    layouts: {
      mono: { input: 'mono', output: 'mono' },
      guitar: { input: 'mono', output: 'stereo' },
      stereo: { input: 'stereo', output: 'stereo' },
    },
    defaultLayout: 'guitar',
    tail: {mode: 'fixed', seconds: 1},
  },
  editor: { width: 1100, height: 600, resizable: true,
    minWidth: 880, minHeight: 480, maxWidth: 1650, maxHeight: 900 },
  runtimes: [vst3Runtime(), webRuntime()],
  native: { streams: { inputPeak: { type: 'float32' }, outputPeak: { type: 'float32' } } },
  schema: {
    version: 1,
    parameters: {
      input: knob('Input', 0, -24, 24, 'dB'),
      rectoOn: toggle('Rectifier'),
      rectoGain: knob('Rectifier Gain', 5.8),
      rectoBass: knob('Rectifier Bass', 4),
      rectoMid: knob('Rectifier Middle', 4.5),
      rectoTreble: knob('Rectifier Treble', 6),
      rectoPresence: knob('Rectifier Presence', 5),
      rectoMaster: knob('Rectifier Master', 3.5),
      rectoCab: toggle('Rectifier Cab'),
      jcmOn: toggle('JCM'),
      jcmGain: knob('JCM Gain', 8.5, 0, 20),
      jcmBass: knob('JCM Bass', 5.5),
      jcmMid: knob('JCM Middle', 7),
      jcmTreble: knob('JCM Treble', 6.5),
      jcmPresence: knob('JCM Presence', 6.5),
      jcmMaster: knob('JCM Master', 5),
      jcmCab: toggle('JCM Cab'),
      invert: toggle('Invert JCM', false),
      blend: knob('Blend', 50, 0, 100, '%'),
      output: knob('Output', 0, -36, 12, 'dB'),
      bypass: {...toggle('Bypass', false), role: 'bypass'},
    },
  },
});
