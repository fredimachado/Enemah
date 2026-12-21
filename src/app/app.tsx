import { Button, DropdownMenu, Menu, Knob, LevelMeter, ResizeGrip, SegmentedControl, Toggle } from '@soundor/components';
import { useState } from 'react';
import { ThemeProvider } from '@soundor/components/theme';
import { Image, StyleSheet, Text, View, useNativeStream, useParameter, usePresetSelection } from '@soundor/react';
import { history } from 'soundor:history';
import { presets, type Preset } from 'soundor:presets';
import { streams } from 'soundor:native';
import { closeGestures, parameters as p } from './gestures';
import { InputEqPanel } from './input-eq-panel';
import { AlignmentPanel } from './alignment-panel';
import logo from '../../assets/logo.svg';
import cabinet from '../../assets/cab.svg';
import steel from '../../assets/recto.svg';
import gold from '../../assets/jcm.svg';

const dark = {
  color: {
    text: '#f2f0e6', textSecondary: '#d4d6d5', surface: '#262b30', surfaceInset: '#171a1f',
    border: '#51575b', track: '#495156', trackFill: '#eeeeea', controlRim: '#666e70',
    accent: '#f6f3e7', coralSoft: '#ff8068', limeSoft: '#ffd076', limeForeground: '#231709',
    coral: '#ff7356', coralStrong: '#ff7356', lime: '#ffca64', limeStrong: '#ffca64',
  },
} as const;
const face = {
  color: {
    text: '#14171b', textSecondary: '#24272c', border: '#464747', surface: '#c9caca',
    control: '#181b1f', controlRim: '#45484c', track: '#00000000',
    trackFill: '#00000000', accent: '#fffdf5',
  },
  components: {
    Knob: { label: { fontSize: 14, fontWeight: 'bold' }, value: { fontSize: 14, color: '#202328' } },
  },
} as const;

const goldFace = {
  ...face,
  color: {...face.color, accent: '#131518', control: '#ddd6c7', controlRim: '#221f1b'},
  size: {borderHairline: 3},
} as const;

const marshallCabFace = {
  ...goldFace,
  components: {Knob: {
    label: {fontSize: 13, fontWeight: 'bold', marginTop: 1},
    value: {fontSize: 13, color: '#202328', marginTop: 1},
  }},
} as const;

// Left to right looking at the active row, with the loop bypassed.
const redModern = [
  [p.rectoMaster, 'Master'], [p.rectoPresence, 'Presence'], [p.rectoBass, 'Bass'],
  [p.rectoMid, 'Mid'], [p.rectoTreble, 'Treble'], [p.rectoGain, 'Gain'],
] as const;
const orangePanel = [
  [p.orangeMaster, 'Master'], [p.orangePresence, 'Presence'], [p.orangeBass, 'Bass'],
  [p.orangeMid, 'Mid'], [p.orangeTreble, 'Treble'], [p.orangeGain, 'Gain'],
] as const;
const marshall = [
  [p.jcmMaster, 'Volume B'], [p.jcmVolumeA, 'Volume A'],
  [p.jcmPresence, 'Presence'], [p.jcmBass, 'Bass'], [p.jcmMid, 'Middle'], [p.jcmTreble, 'Treble'],
  [p.jcmGain, 'Lead Gain'], [p.jcmGainA, 'Gain A'],
] as const;

function MesaRow({ orange, selected }: { orange: boolean; selected: boolean }) {
  const knobs = orange ? orangePanel : redModern;
  return (
    <View style={s.mesaRow}>
      <View style={s.indicator}>
        <View style={[s.light, {backgroundColor: selected ? (orange ? '#ff9c19' : '#ff3222') : '#474642'}]} />
        <Text style={s.mode}>{orange ? 'ORANGE' : 'RED'}</Text>
      </View>
      {knobs.map(([dial, label]) =>
        <Knob key={dial.info.id} parameter={dial} label={label} size="lg"
          accessibilityLabel={dial.info.label} resetOnHome />)}
    </View>
  );
}

function MarshallScale({ lead }: { lead: boolean }) {
  // The 4100 has eleven ticks over 300 degrees, including both endpoints.
  return Array.from({ length: 11 }, (_, i) => {
    const angle = (i - 5) * Math.PI / 6;
    const x = Math.sin(angle);
    const y = -Math.cos(angle);
    return i % 2
      ? <View key={i} style={[s.tick, {left: 42.5 + 28 * x, top: 30.5 + 28 * y}]} />
      : <Text key={i} accessible={false}
          style={[s.number, {left: 34 + 36 * x, top: 25 + 36 * y}]}>{i * (lead ? 2 : 1)}</Text>;
  });
}

function Head({ recto }: { recto: boolean }) {
  const on = recto ? p.rectoOn : p.jcmOn;
  const cab = recto ? p.rectoCab : p.jcmCab;
  const active = useParameter(on);
  const cabOn = useParameter(cab);
  const voice = recto ? p.rectoEnemah : p.jcmEnemah;
  const orange = useParameter(p.rectoOrange);
  const clean = useParameter(p.orangeClean);
  const channelA = useParameter(p.jcmChannelA);
  const height = recto ? 308 : 228;
  const accent = recto ? 'coral' : 'lime';
  return (
    <View style={[s.head, {height}]}>
      <Image source={recto ? steel : gold} style={[s.plate, {height}]} />
      <View style={s.nameplate}>
        <Text style={[s.channel, {color: recto ? '#ff8469' : '#ffd173'}]}>
          {recto ? (orange ? (clean ? 'A   /   ORANGE CLEAN' : 'A   /   ORANGE VINTAGE') : 'A   /   RED MODERN')
            : (channelA ? 'B   /   NORMAL' : 'B   /   LEAD')}
        </Text>
        <Text style={s.title}>{recto ? 'TRIPLE' : 'JCM 900'}</Text>
        <Text style={s.sub}>{recto ? 'RECTIFIER   ·   150 W' : '4100   ·   100 W'}</Text>
        {recto ? <>
          <Toggle parameter={p.rectoOrange} label="ORANGE" offLabel="RED MODERN" style={s.select}
            accessibilityLabel={p.rectoOrange.info.label} color="coral" />
          <Text style={s.modeCaption}>ORANGE MODE</Text>
          <Toggle parameter={p.orangeClean} label="CLEAN" offLabel="VINTAGE" style={s.select}
            accessibilityLabel={p.orangeClean.info.label} color="coral" />
        </> : <Toggle parameter={p.jcmChannelA} label="CHANNEL A" offLabel="CHANNEL B"
          accessibilityLabel={p.jcmChannelA.info.label} style={s.select} color="lime" />}
        <Toggle parameter={on} label="AMP ON" offLabel="AMP OFF" accessibilityLabel={on.info.label}
          style={s.switch} color={accent} />
      </View>
      <ThemeProvider theme={recto ? face : goldFace}>
        <View style={{opacity: active ? 1 : 0.56}}>
          {recto ? <>
            <MesaRow orange={false} selected={!orange} />
            <MesaRow orange selected={orange} />
          </> : <View style={s.controls}>
            {marshall.map(([dial, label]) =>
              <View key={dial.info.id} style={s.dial}>
                <MarshallScale lead={dial === p.jcmGain} />
                <Knob parameter={dial} label={label} sweep={300} size="md"
                  accessibilityLabel={dial.info.label} resetOnHome />
              </View>)}
          </View>}
        </View>
      </ThemeProvider>
      <View style={s.cab}>
        <Image source={cabinet} style={{ width: 65, height: 58, opacity: cabOn ? 1 : 0.38 }} />
        <Toggle parameter={voice} label="ENEMAH" offLabel={recto ? 'OS 4×12' : 'UK 4×12'}
          accessibilityLabel={voice.info.label} style={s.switch} color={accent} />
        <Toggle parameter={cab} label="CAB ON" offLabel="CAB OFF" accessibilityLabel={cab.info.label}
          style={s.switch} color={accent} />
      </View>
      <ThemeProvider theme={recto ? face : marshallCabFace}>
        <View style={[s.ampCuts, {opacity: active ? 1 : 0.56}]}>
          <OutputCuts target={recto ? 'recto' : 'jcm'} />
        </View>
      </ThemeProvider>
    </View>
  );
}

function Meter({ input }: { input: boolean }) {
  const level = useNativeStream(input ? streams.inputPeak : streams.outputPeak);
  return (
    <View style={s.meter}>
      <Text style={s.caption}>{input ? 'IN' : 'OUT'}</Text>
      <LevelMeter label={input ? 'Input peak' : 'Output peak'} value={level} length={204}
        orientation="horizontal" size="lg" max={0} fallRate={0} styles={{ label: {color: '#bdc2c7', fontSize: 11} }} ticks={[-60,-36,-24,-12,0]} />
    </View>
  );
}

const cuts = {
  recto: [p.rectoOutLowCut, p.rectoOutHighCut],
  jcm: [p.jcmOutLowCut, p.jcmOutHighCut],
  mix: [p.outLowCut, p.outHighCut],
} as const;

function OutputCuts({ target }: {target: keyof typeof cuts}) {
  const [low, high] = cuts[target];
  return <>
    <Knob parameter={low} label="Low Cut" accessibilityLabel={low.info.label} size="sm" resetOnHome />
    <Knob parameter={high} label="High Cut" accessibilityLabel={high.info.label} size="sm" resetOnHome />
  </>;
}

const mixTheme = {
  size: {knobSm: 40},
  components: {Knob: {
    root: {width: 104},
    label: {marginTop: 1},
    value: {marginTop: 1},
  }},
} as const;

function Mix() {
  const [page, setPage] = useState<'eq' | 'align'>('eq');
  const aligned = useParameter(p.align);
  const a = useParameter(p.rectoOn);
  const b = useParameter(p.jcmOn);
  const blend = useParameter(p.blend);
  const portion = a && b ? Number(blend.toFixed(1)) : b ? 100 : 0;
  const status = !a && !b ? 'MUTED' : portion === 0 ? 'TRIPLE ONLY' : portion === 100 ? 'JCM ONLY'
    : `A ${Number((100 - portion).toFixed(1))}%  B ${portion}%`;
  return (
    <View style={s.mix}>
      <View style={s.routing}>
        <SegmentedControl<'eq' | 'align'> label="Mix panel" value={page} onChange={setPage} size="sm" fill
          style={{width: 220}} options={[
            {value: 'eq', label: 'Input EQ'},
            {value: 'align', label: aligned ? 'Align •' : 'Align'},
          ]} />
        <ThemeProvider theme={mixTheme}>
          <View style={s.row}>
            <Knob parameter={p.input} size="sm" resetOnHome />
            <Knob parameter={p.output} size="sm" resetOnHome />
          </View>
          <View style={s.row}>
            <View style={s.balance}>
              <Knob parameter={p.blend} size="sm" disabled={!a || !b} showValue={false} resetOnHome />
              <Text style={s.ratio}>{status}</Text>
            </View>
            <Knob parameter={p.spread} size="sm" color="lime" resetOnHome />
          </View>
        </ThemeProvider>
        <View style={s.row}>
          <Toggle parameter={p.invert} style={s.switch} label="Invert JCM" />
          <Toggle parameter={p.double} color="lime" style={s.switch} />
        </View>
      </View>
      <View style={s.rule} />
      {page === 'eq' ? <InputEqPanel /> : <AlignmentPanel />}
      <View style={s.rule} />
      <View style={s.cuts}>
        <Text style={s.caption}>MIX OUTPUT</Text>
        <OutputCuts target="mix" />
      </View>
    </View>
  );
}

function loadPreset(item: Preset) {
  const label = `Load ${item.name}`;
  // Double and Spread normally stay with the session. A captured rig
  // can explicitly include them in the editor's recall.
  const { double, spread } = item.metadata;
  if (typeof double === 'boolean' && typeof spread === 'number') {
    history.transaction(label, () => {
      presets.load(item.ref, { history: true });
      p.spread.set(spread, { history: true });
      p.double.set(double, { history: true });
    });
  } else {
    presets.load(item.ref, { history: { label } });
  }
}

function PresetMenu() {
  const { name, modified, selected } = usePresetSelection(presets);
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger>
        <Button accessibilityLabel="Amp preset" styles={{ root: { width: 184 } }}>
          <Text style={s.caption}>{name ?? 'Default'}{modified ? ' *' : ''}   ▾</Text>
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content accessibilityLabel="Factory presets" styles={{ root: { minWidth: 184 } }}>
        {presets.list().filter(item => item.ref.source === 'factory').map(item => (
          <Menu.Item key={item.ref.id} checked={selected?.source === 'factory' && selected.id === item.ref.id}
            onPress={() => closeGestures(() => loadPreset(item))}>
            {item.name}
          </Menu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

export function App() {
  return (
    <ThemeProvider theme={dark}>
      <View style={s.root}>
        <View style={s.header}>
          <Image source={logo} style={{width: 177, height: 35}} />
          <PresetMenu />
          <Meter input /><Meter input={false} />
          <Toggle parameter={p.bypass} color="coral" style={s.switch} />
        </View>
        <Head recto />
        <Head recto={false} />
        <Mix />
        <ResizeGrip style={{position: 'absolute', right: 2, bottom: 2}} />
      </View>
    </ThemeProvider>
  );
}

const s = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#101316', paddingHorizontal: 20, gap: 12},
  header: {height: 70, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8},
  meter: {flexDirection: 'row', alignItems: 'center', gap: 14},
  caption: {color: '#e8e8e0', fontSize: 12, fontWeight: 'bold', letterSpacing: 1.4},
  head: {width: 1160, flexDirection: 'row', alignItems: 'center'},
  plate: {position: 'absolute', width: 1160, left: 0, top: 0},
  nameplate: {width: 203, alignItems: 'center', gap: 5},
  modeCaption: {fontSize: 10, fontWeight: 'bold', letterSpacing: 1.3, color: '#e3c6ad', marginTop: 6},
  channel: {fontSize: 12, fontWeight: 'bold', letterSpacing: 1.3},
  title: {fontSize: 32, fontWeight: 'bold', color: '#fffdf6', letterSpacing: -0.8},
  sub: {fontSize: 12, color: '#d1d1c9', letterSpacing: 1.2, marginBottom: 4},
  switch: {width: 104, alignSelf: 'center'},
  select: {width: 140, alignSelf: 'center'},
  mesaRow: {width: 712, height: 154, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center'},
  indicator: {width: 61, alignItems: 'center', gap: 7},
  light: {width: 15, height: 15, borderRadius: 8, borderWidth: 3, borderColor: '#1c2024'},
  mode: {fontSize: 11, color: '#222529', fontWeight: 'bold'},
  dial: {width: 88, alignItems: 'center'},
  tick: {position: 'absolute', backgroundColor: '#241e12', width: 3, height: 3, borderRadius: 1.5},
  number: {position: 'absolute', width: 20, textAlign: 'center', lineHeight: 14, fontSize: 11,
    fontWeight: 'bold', color: '#211e18'},
  controls: {width: 712, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center'},
  cab: {width: 135, alignItems: 'center', gap: 10},
  ampCuts: {width: 110, alignItems: 'center', justifyContent: 'space-evenly', height: '100%'},
  mix: {height: 244, backgroundColor: '#20252a', borderRadius: 5, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-evenly'},
  rule: {height: 206, width: 1, backgroundColor: '#494f54'},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12},
  balance: {alignItems: 'center', gap: 1},
  ratio: {fontSize: 11, color: '#d4d6d5', textAlign: 'center'},
  routing: {alignItems: 'center', height: 224, justifyContent: 'space-between'},
  cuts: {alignItems: 'center', width: 110, height: 204, justifyContent: 'space-between'},
});
