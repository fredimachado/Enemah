import { defineSoundorConfig, type Float32Parameter } from '@soundor/config';
import { vst3Runtime } from '@soundor/vst3-runtime';
import { webRuntime } from '@soundor/web-runtime';

const knob = (label: string, value: number, min = 0, max = 10, unit?: string) => ({
  type: 'float32', label, min, max, ...(unit ? {unit} : {}), step: 0.1, default: value,
} as const);
const toggle = (label: string, value = true) => ({type: 'boolean', label, default: value} as const);

const INPUT_EQ_Q_MAX = 4;

const delay = (label: string): Float32Parameter => ({
  type: 'float32', label, unit: 'ms', min: 0, max: 3, step: 0.001, default: 0,
  format: e => e.concat(e.fixed(e.value, 3), ' ms'), parse: 'default',
});

const inputEqOptions = [
  { value: 'peaking',   label: 'Peaking' },
  { value: 'lowShelf',  label: 'Low Shelf' },
  { value: 'highShelf', label: 'High Shelf' },
] as const;

function cut(
  label: string,
  min: number,
  max: number,
  off: number,
): Float32Parameter {
  return {
    type: 'float32', label, unit: 'Hz', min, max,
    default: off, mapping: 'log',
    format: e => {
      const nearOff = off === min
        ? e.lt(e.value, min + 0.1)
        : e.gt(e.value, max - 0.1);
      const numeric = e.if(
        nearOff,
        e.fixed(e.value, off === min ? 6 : 3),
        e.fixed(e.value, 1),
      );
      return e.if(e.eq(e.value, off), 'Off', e.concat(numeric, ' Hz'));
    },
    parse: e => {
      const text = e.lower(e.trim(e.text));
      return e.if(
        e.eq(text, 'off'),
        e.float32(off),
        e.parseFloat32(e.removeSuffix(text, 'hz')),
      );
    },
  };
}

const inputEq = {
  inEq: toggle('Input EQ', false),
  inEqType: {
    type: 'choice', label: 'EQ Type',
    default: 'peaking', options: inputEqOptions,
  },
  inEqFreq: {
    type: 'float32', label: 'EQ Frequency', unit: 'Hz',
    min: 20, max: 20000, default: 1000,
    mapping: 'log',
  },
  inEqQ: {
    type: 'float32', label: 'EQ Q',
    min: 0.1, max: INPUT_EQ_Q_MAX, default: Math.fround(0.707),
    mapping: 'log',
    format: e => e.fixed(e.value, 3), parse: 'default',
  } satisfies Float32Parameter,
  inEqGain: {
    type: 'float32', label: 'EQ Gain', unit: 'dB',
    min: -12, max: 12, step: 0.1, default: 0,
  },
  inLowCut: cut('Low Cut', 20, 1000, 20),
  inHighCut: cut('High Cut', 1000, 20000, 20000),
  definition: {
    type: 'float32', label: 'Definition',
    min: -10, max: 10, step: 0.1, default: 0,
  },
} as const;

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
  editor: { width: 1200, height: 900, resizable: true,
    minWidth: 960, minHeight: 720, maxWidth: 1800, maxHeight: 1350 },
  runtimes: [vst3Runtime(), webRuntime({ inputs: './web/inputs.ts' })],
  native: {
    streams: { inputPeak: { type: 'float32' }, outputPeak: { type: 'float32' } },
    methods: { ampResponses: { returns: 'buffer<float32>' } },
  },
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
      rectoGain: 9, rectoMaster: 3.5, rectoBass: 2, rectoMid: 1,
      rectoTreble: 3.5, rectoPresence: 5, rectoEnemah: true,
      rectoInEq: true, rectoInLowCut: 183.56078, rectoOutHighCut: 4941.77,
      jcmChannelA: true, jcmGainA: 10, jcmVolumeA: 5, jcmBass: 5.5,
      jcmMid: 8, jcmTreble: 6.5, jcmPresence: 5, jcmEnemah: true,
      jcmInEq: true, jcmInEqFreq: 639.6657, jcmInEqQ: 0.7776887, jcmInEqGain: 5,
      jcmOutHighCut: 8040.8203, blend: 55.4, align: true, jcmDelay: 0.091,
    }, metadata: { double: true, spread: 12.6 } },
    { id: 'enemah-studio', name: 'Enemah Studio', parameters: {
      rectoGain: 9, rectoEnemah: true, rectoInEq: true,
      rectoInEqFreq: 240, rectoInEqGain: -3, rectoInEqQ: 1.35,
      rectoOutHighCut: 16426, align: true, rectoDelay: 0.003,
      jcmChannelA: true, jcmGainA: 10, jcmVolumeA: 4, jcmBass: 6, jcmEnemah: true,
      blend: 42, outLowCut: 26,
    }, metadata: { double: true, spread: 9.6 } },
    { id: 'enemah-punch', name: 'Enemah Punch', parameters: {
      rectoGain: 9, rectoMaster: 3.2, rectoEnemah: true, rectoInEq: true,
      rectoInEqFreq: 240, rectoInEqGain: -3, rectoInEqQ: 1.35, rectoOutHighCut: 16426,
      jcmChannelA: true, jcmGainA: 10, jcmVolumeA: 4, jcmBass: 6, jcmEnemah: true,
      jcmInEq: true, jcmInEqFreq: 840, jcmInEqGain: -2, jcmInEqQ: 1,
      blend: 40, outLowCut: 26, compressor: true,
    }, metadata: { double: true, spread: 9.6 } },
    { id: 'enemah-studio-punch', name: 'Enemah Studio Punch', parameters: {
      rectoGain: 8.4, rectoBass: 4.9, rectoMid: 7.4, rectoTreble: 6.6,
      rectoPresence: 6.4, rectoEnemah: true, rectoInEq: true,
      rectoInEqFreq: 1262, rectoInEqGain: -0.7, rectoInEqQ: 1.1,
      rectoInLowCut: 178, rectoInHighCut: 3942, rectoDefinition: -1.9,
      jcmChannelA: true, jcmGainA: 10, jcmVolumeA: 4, jcmBass: 6, jcmMid: 6.2,
      jcmEnemah: true, jcmInEq: true, jcmInEqFreq: 270, jcmInEqGain: -2.1,
      jcmInEqQ: 1.48, jcmDefinition: 1.8, jcmOutLowCut: 105,
      align: true, jcmDelay: 0.03, blend: 41.9, compressor: true,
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
      rectoInEq: { ...inputEq.inEq, label: 'Rectifier Input EQ' },
      rectoInEqType: { ...inputEq.inEqType, label: 'Rectifier EQ Type' },
      rectoInEqFreq: { ...inputEq.inEqFreq, label: 'Rectifier EQ Frequency' },
      rectoInEqQ: { ...inputEq.inEqQ, label: 'Rectifier EQ Q' },
      rectoInEqGain: { ...inputEq.inEqGain, label: 'Rectifier EQ Gain' },
      rectoInLowCut: { ...inputEq.inLowCut, label: 'Rectifier Low Cut' },
      rectoInHighCut: { ...inputEq.inHighCut, label: 'Rectifier High Cut' },
      rectoDefinition: { ...inputEq.definition, label: 'Rectifier Definition' },
      jcmInEq: { ...inputEq.inEq, label: 'JCM Input EQ' },
      jcmInEqType: { ...inputEq.inEqType, label: 'JCM EQ Type' },
      jcmInEqFreq: { ...inputEq.inEqFreq, label: 'JCM EQ Frequency' },
      jcmInEqQ: { ...inputEq.inEqQ, label: 'JCM EQ Q' },
      jcmInEqGain: { ...inputEq.inEqGain, label: 'JCM EQ Gain' },
      jcmInLowCut: { ...inputEq.inLowCut, label: 'JCM Low Cut' },
      jcmInHighCut: { ...inputEq.inHighCut, label: 'JCM High Cut' },
      jcmDefinition: { ...inputEq.definition, label: 'JCM Definition' },
      outLowCut: cut('Output Low Cut', 20, 1000, 20),
      outHighCut: cut('Output High Cut', 1000, 20000, 20000),
      align: toggle('Alignment', false),
      rectoDelay: delay('Rectifier Delay'),
      jcmDelay: delay('JCM Delay'),
      rectoOutLowCut: cut('Rectifier Output Low Cut', 20, 1000, 20),
      rectoOutHighCut: cut('Rectifier Output High Cut', 1000, 20000, 20000),
      jcmOutLowCut: cut('JCM Output Low Cut', 20, 1000, 20),
      jcmOutHighCut: cut('JCM Output High Cut', 1000, 20000, 20000),
      compressor: toggle('Compressor', false),
    },
  },
});
