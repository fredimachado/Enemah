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
  editor: { width: 1100, height: 720, resizable: true,
    minWidth: 880, minHeight: 576, maxWidth: 1650, maxHeight: 1080 },
  runtimes: [vst3Runtime(), webRuntime()],
  native: { streams: { inputPeak: { type: 'float32' }, outputPeak: { type: 'float32' } } },
  presets: [
    { id: 'default', name: 'Default', parameters: {} },
    { id: 'enemah', name: 'Enemah', parameters: {
      rectoGain: 9, jcmChannelA: true, jcmGainA: 10, jcmVolumeA: 4, blend: 40,
      rectoEnemah: true, jcmEnemah: true,
    } },
    { id: 'enemah-smooth', name: 'Enemah Smooth', parameters: {
      rectoGain: 9.2, jcmChannelA: true, jcmGainA: 9.5, jcmVolumeA: 4.2,
      jcmBass: 3.5, jcmTreble: 5.5, blend: 48,
      rectoEnemah: true, jcmEnemah: true,
    } },
    { id: 'enemah-live', name: 'Enemah Live', parameters: {
      rectoGain: 6.6, rectoMaster: 4.3, rectoBass: 1.9, rectoMid: 1.5,
      rectoTreble: 2, rectoPresence: 5, rectoEnemah: true,
      jcmChannelA: true, jcmGainA: 10, jcmVolumeA: 5, jcmBass: 10,
      jcmMid: 10, jcmTreble: 10, jcmPresence: 5, jcmEnemah: true, blend: 50,
    }, metadata: { double: true, spread: 9.6 } },
  ],
  schema: {
    version: 1,
    parameters: {
      input: { ...knob('Input', 0, -24, 24, 'dB'), preset: false },
      rectoOn: toggle('Rectifier'),
      rectoGain: knob('Rectifier Gain', 5.8),
      rectoBass: knob('Rectifier Bass', 4),
      rectoMid: knob('Rectifier Mid', 4.5),
      rectoTreble: knob('Rectifier Treble', 6),
      rectoPresence: knob('Rectifier Presence', 5),
      rectoMaster: knob('Rectifier Master', 3.5),
      rectoCab: toggle('Rectifier Cab'),
      jcmOn: toggle('JCM'),
      jcmGain: knob('JCM Lead Gain', 8.5, 0, 20),
      jcmBass: knob('JCM Bass', 5.5),
      jcmMid: knob('JCM Middle', 7),
      jcmTreble: knob('JCM Treble', 6.5),
      jcmPresence: knob('JCM Presence', 6.5),
      jcmMaster: knob('JCM Volume B', 5),
      jcmCab: toggle('JCM Cab'),
      invert: toggle('Invert JCM', false),
      blend: knob('Blend', 50, 0, 100, '%'),
      output: { ...knob('Output', 0, -36, 12, 'dB'), preset: false },
      bypass: {...toggle('Bypass', false), role: 'bypass'},
      rectoOrange: toggle('Rectifier Orange channel', false),
      orangeClean: toggle('Orange Clean mode', false),
      orangeMaster: knob('Orange Master', 3.5),
      orangePresence: knob('Orange Presence', 5),
      orangeBass: knob('Orange Bass', 4),
      orangeMid: knob('Orange Mid', 4.5),
      orangeTreble: knob('Orange Treble', 6),
      orangeGain: knob('Orange Gain', 5.8),
      jcmChannelA: toggle('JCM Channel A', false),
      jcmVolumeA: knob('JCM Volume A', 5),
      jcmGainA: knob('JCM Gain A', 5),
      rectoEnemah: toggle('Rectifier Enemah cab', false),
      jcmEnemah: toggle('JCM Enemah cab', false),
      double: { ...toggle('Double', false), preset: false },
      spread: { ...knob('Spread', 6, 3, 20, 'ms'), preset: false },
    },
  },
});
