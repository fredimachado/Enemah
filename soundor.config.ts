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
    id: 'io.github.fredimachado.enemah', name: 'Enemah', version: '0.3.1',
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
  editor: { width: 1200, height: 960, resizable: true,
    minWidth: 960, minHeight: 768, maxWidth: 1800, maxHeight: 1440 },
  runtimes: [vst3Runtime(), webRuntime({ inputs: './web/inputs.ts' })],
  native: {
    streams: {
      inputPeak: { type: 'float32' }, outputPeak: { type: 'float32' },
      gateGain: { type: 'float32' },
      calibration: { type: 'buffer<float32>', maxLength: 2 },
    },
    resources: { calibrationRequest: { type: 'buffer<uint32>' } },
    methods: {
      ampResponses: { returns: 'buffer<float32>' },
      startCalibration: { returns: 'uint32' },
      stopCalibration: { returns: 'void' },
    },
  },
  presets: [
    { id: 'default', name: 'Default', parameters: {} },
    { id: 'enemah', name: 'Enemah', parameters: {
      rectoGain: 9, rectoMaster: 3.4, rectoBass: 7.1, rectoMid: 5.5, rectoTreble: 6,
      rectoPresence: 5.7, rectoEnemah: true, rectoInEq: true,
      rectoInEqFreq: 224, rectoInEqGain: -4.6, rectoInEqQ: 1.66,
      rectoInLowCut: 32, rectoDefinition: -0.3, rectoOutLowCut: 38,
      jcmChannelA: true, jcmGainA: 10, jcmVolumeA: 4, jcmBass: 6,
      jcmMid: 7, jcmTreble: 6.5, jcmPresence: 6.5, jcmEnemah: true,
      jcmInEq: true, jcmInEqFreq: 840, jcmInEqGain: -2.1, jcmInEqQ: 1.54,
      jcmDefinition: 0.2, align: true, rectoDelay: 0.004, blend: 42.8, compressor: true,
    }, metadata: { double: true, spread: 11.6 } },
    { id: 'sea-glass', name: 'Sea Glass', parameters: {
      jcmOn: false, rectoOrange: true, orangeClean: true, orangeGain: 2.1,
      orangeMaster: 8.4, orangeBass: 3.2, orangeMid: 4, orangeTreble: 8.1, orangePresence: 7,
      rectoInEq: true, rectoInLowCut: 120, rectoInEqFreq: 2000, rectoInEqGain: 3,
      rectoInEqQ: 1, rectoDefinition: 4, compressor: true,
    }, metadata: { double: false, spread: 6 } },
    { id: 'gold-rush', name: 'Gold Rush', parameters: {
      rectoOn: false, jcmGainA: 5.6, jcmVolumeA: 4, jcmBass: 6.1, jcmMid: 7.8,
      jcmTreble: 6.1, jcmPresence: 5.4,
      jcmInEq: true, jcmInLowCut: 68, jcmOutHighCut: 7600,
    }, metadata: { double: false, spread: 6 } },
    { id: 'amber-drive', name: 'Amber Drive', parameters: {
      jcmOn: false, rectoOrange: true, orangeGain: 5.8, orangeMaster: 2.9,
      orangeBass: 4.6, orangeMid: 7.3, orangeTreble: 5.2, orangePresence: 3.5,
      rectoInEq: true, rectoInLowCut: 125, rectoOutLowCut: 68, rectoOutHighCut: 5800,
    }, metadata: { double: false, spread: 6 } },
    { id: 'wide-open', name: 'Wide Open', parameters: {
      rectoOrange: true, orangeClean: true, orangeGain: 4.2, orangeMaster: 6.5,
      orangeBass: 5.4, orangeMid: 4, orangeTreble: 7, orangePresence: 6,
      rectoEnemah: true, rectoOutLowCut: 72,
      jcmGainA: 7.2, jcmVolumeA: 5.1, jcmBass: 5, jcmMid: 6.5, jcmTreble: 6,
      jcmPresence: 5.4, jcmEnemah: true,
      jcmInEq: true, jcmInLowCut: 115, blend: 63,
    }, metadata: { double: true, spread: 14 } },
    { id: 'blacktop', name: 'Blacktop', parameters: {
      rectoGain: 6.3, rectoMaster: 3.6, rectoBass: 6.4, rectoMid: 4.5, rectoTreble: 5.5,
      rectoPresence: 4.2, rectoEnemah: true,
      rectoInEq: true, rectoInLowCut: 110, rectoOutHighCut: 3500,
      jcmChannelA: false, jcmGain: 11, jcmMaster: 4.2, jcmBass: 4.7, jcmMid: 7.5,
      jcmTreble: 6, jcmPresence: 5.1,
      jcmInEq: true, jcmInLowCut: 145, jcmOutLowCut: 180, jcmOutHighCut: 6400,
      blend: 41, align: true, jcmDelay: 0.06,
    }, metadata: { double: false, spread: 6 } },
    { id: 'drop-zone', name: 'Drop Zone', parameters: {
      jcmOn: false, rectoGain: 8.3, rectoMaster: 2.3, rectoBass: 7.6, rectoMid: 1.8,
      rectoTreble: 6.6, rectoPresence: 4.2,
      rectoInEq: true, rectoInLowCut: 155, rectoInEqFreq: 740, rectoInEqGain: -2.2,
      rectoInEqQ: 1, rectoOutLowCut: 60, rectoOutHighCut: 6600,
    }, metadata: { double: true, spread: 8.4 } },
    { id: 'lead-4100', name: '4100 Lead', parameters: {
      rectoOn: false, jcmChannelA: false, jcmGain: 14.5, jcmMaster: 4,
      jcmBass: 4.4, jcmMid: 8.8,
      jcmTreble: 4.6, jcmPresence: 4.4,
      jcmInEq: true, jcmInLowCut: 115, jcmInEqFreq: 720, jcmInEqGain: 2.8,
      jcmInEqQ: 0.85, jcmOutHighCut: 4100, compressor: true,
    }, metadata: { double: false, spread: 6 } },
  ],
  schema: {
    version: 1,
    types: {
      CompareSide: { enum: ['a', 'b'] },
      EqMode: { enum: inputEqOptions.map(option => option.value) },
      PresetSource: { enum: ['factory', 'user'] },
      SlotPreset: { struct: { source: 'PresetSource', id: 'string' } },
      // The active rig stays in parameters. Only the other rig needs a snapshot.
      CompareSnapshot: { struct: {
        preset: 'SlotPreset?',
        rectoOn: 'boolean', rectoGain: 'float32', rectoBass: 'float32', rectoMid: 'float32',
        rectoTreble: 'float32', rectoPresence: 'float32', rectoMaster: 'float32',
        rectoCab: 'boolean', rectoEnemah: 'boolean', rectoOrange: 'boolean', orangeClean: 'boolean',
        orangeMaster: 'float32', orangePresence: 'float32', orangeBass: 'float32',
        orangeMid: 'float32', orangeTreble: 'float32', orangeGain: 'float32',
        jcmOn: 'boolean', jcmGain: 'float32', jcmBass: 'float32', jcmMid: 'float32',
        jcmTreble: 'float32', jcmPresence: 'float32', jcmMaster: 'float32',
        jcmCab: 'boolean', jcmEnemah: 'boolean', jcmChannelA: 'boolean',
        jcmVolumeA: 'float32', jcmGainA: 'float32',
        rectoInEq: 'boolean', rectoInEqType: 'EqMode', rectoInEqFreq: 'float32',
        rectoInEqQ: 'float32', rectoInEqGain: 'float32', rectoDefinition: 'float32',
        rectoInLowCut: 'float32', rectoInHighCut: 'float32',
        rectoOutLowCut: 'float32', rectoOutHighCut: 'float32',
        jcmInEq: 'boolean', jcmInEqType: 'EqMode', jcmInEqFreq: 'float32',
        jcmInEqQ: 'float32', jcmInEqGain: 'float32', jcmDefinition: 'float32',
        jcmInLowCut: 'float32', jcmInHighCut: 'float32',
        jcmOutLowCut: 'float32', jcmOutHighCut: 'float32',
        align: 'boolean', invert: 'boolean', rectoDelay: 'float32', jcmDelay: 'float32',
        doubled: 'boolean', spread: 'float32', blend: 'float32', compressor: 'boolean',
        outLowCut: 'float32', outHighCut: 'float32',
      } },
    },
    state: {
      compareSide: { type: 'CompareSide', default: 'a' },
      compareOther: { type: 'CompareSnapshot?', default: null },
    },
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
      jcmChannelA: toggle('JCM Channel A'),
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
      gate: {
        ...knob('Gate', -90, -90, -20, 'dB'), preset: false,
        format: e => e.if(e.eq(e.value, -90), 'Off', e.concat(e.fixed(e.value, 1), ' dB')),
        parse: e => {
          const text = e.lower(e.trim(e.text));
          return e.if(e.eq(text, 'off'), e.float32(-90), e.parseFloat32(e.removeSuffix(text, 'db')));
        },
      } satisfies Float32Parameter,
    },
  },
});
