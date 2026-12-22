import { Button, Knob, LevelMeter, ResizeGrip, SegmentedControl, Toggle, Tooltip } from '@soundor/components';
import { useState } from 'react';
import { ThemeProvider } from '@soundor/components/theme';
import { Image, StyleSheet, Text, View, useNativeStream, useParameter, useStateValue } from '@soundor/react';
import { state, type CompareSide } from 'soundor:state';
import { copyCompare, otherSide, switchCompare } from './compare';
import { Calibrate } from './calibrate';
import { PresetControls } from './preset-controls';
import { streams } from 'soundor:native';
import { parameters as p } from './gestures';
import { InputEqPanel } from './input-eq-panel';
import { AlignmentPanel } from './alignment-panel';
import logo from '../../assets/logo.svg';
import mark from '../../assets/enemah-mark.svg';
import { Head } from './amp-head';

const dark = {
  color: {
    text: '#f2f0e6', textSecondary: '#d4d6d5', textMuted: '#bcc3c7', textDisabled: '#929ba0',
    surface: '#262b30', surfaceInset: '#171a1f', surfaceElevated: '#24292e', divider: '#494f54',
    danger: '#ff927c', borderStrong: '#889496',
    border: '#51575b', track: '#495156', trackFill: '#eeeeea', controlRim: '#666e70',
    accent: '#f6f3e7', coralSoft: '#ff8068', limeSoft: '#ffd076', limeForeground: '#231709',
    coral: '#ff7356', coralStrong: '#ff7356', lime: '#ffca64', limeStrong: '#ffca64',
  },
} as const;

function CompareControls() {
  const side = useStateValue(state.compareSide);
  const from = side.toUpperCase();
  const to = otherSide(side).toUpperCase();
  const label = `Copy rig ${from} to ${to}`;
  return (
    <View style={s.group}>
      <SegmentedControl<CompareSide> size="sm" label="Compare A/B" value={side} onChange={switchCompare}
        options={[{value: 'a', label: 'A'}, {value: 'b', label: 'B'}]}
        styles={{root: {padding: 2}, segment: {height: 24, minWidth: 32, paddingHorizontal: 0}}} />
      <Tooltip content={label}>
        <Button size="sm" accessibilityLabel={label} onPress={copyCompare}>{`${from} → ${to}`}</Button>
      </Tooltip>
    </View>
  );
}

function Meter({ input }: { input: boolean }) {
  const level = useNativeStream(input ? streams.inputPeak : streams.outputPeak);
  return (
    <View style={s.meter}>
      <Text style={s.caption}>{input ? 'IN' : 'OUT'}</Text>
      <LevelMeter label={input ? 'Input peak' : 'Output peak'} value={level} length={115}
        orientation="horizontal" size="lg" max={0} fallRate={0} styles={{ label: {color: '#bdc2c7', fontSize: 11} }} ticks={[-60,-36,-18,0]} />
    </View>
  );
}

const mixTheme = {
  size: {knobSm: 40},
  components: {Knob: {
    root: {width: 104},
    label: {marginTop: 1},
    value: {marginTop: 1},
  }},
} as const;

function GateLight() {
  const enabled = useParameter(p.gate) > -90;
  const gain = useNativeStream(streams.gateGain);
  const open = (gain ?? 0) > 0.5;
  const color = !enabled ? '#363d42' : open ? '#95e4af' : '#ff805f';
  return <View accessibilityLabel={!enabled ? 'Gate off' : open ? 'Gate open' : 'Gate closed'}
    style={[s.lamp, {backgroundColor: color}]} />;
}

const trim = {root: {width: 84}} as const;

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
        <View style={s.row}>
          <Calibrate />
          <SegmentedControl<'eq' | 'align'> label="Mix panel" value={page} onChange={setPage} size="sm" fill
            style={{width: 176}} options={[
              {value: 'eq', label: 'Input EQ'},
              {value: 'align', label: aligned ? 'Align •' : 'Align'},
            ]} />
        </View>
        <ThemeProvider theme={mixTheme}>
          <View style={s.row}>
            <Knob parameter={p.input} styles={trim} size="sm" resetOnHome />
            <View>
              <Knob parameter={p.gate} styles={trim} size="sm" resetOnHome />
              <GateLight />
            </View>
            <Knob parameter={p.output} styles={trim} size="sm" resetOnHome />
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
        <ThemeProvider theme={mixTheme}>
          <Knob parameter={p.outLowCut} label="Low Cut" size="sm" accessibilityLabel={p.outLowCut.info.label} resetOnHome />
          <Knob parameter={p.outHighCut} label="High Cut" size="sm" accessibilityLabel={p.outHighCut.info.label} resetOnHome />
        </ThemeProvider>
        <Toggle parameter={p.compressor} color="lime" style={{width: 116}} />
      </View>
    </View>
  );
}

export function App() {
  return (
    <ThemeProvider theme={dark}>
      <View style={s.root}>
        <View style={s.header}>
          <View style={s.brand}>
            <Image source={mark} style={{width: 30, height: 44}} />
            <Image source={logo} style={{width: 147, height: 28}} />
          </View>
          <PresetControls />
          <CompareControls />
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
  brand: {flexDirection: 'row', alignItems: 'center', gap: 7},
  meter: {flexDirection: 'row', alignItems: 'center', gap: 7},
  group: {flexDirection: 'row', alignItems: 'center', gap: 5},
  lamp: {position: 'absolute', top: 2, right: 8, width: 8, height: 8, borderRadius: 4, pointerEvents: 'none'},
  caption: {color: '#e8e8e0', fontSize: 12, fontWeight: 'bold', letterSpacing: 1.4},
  switch: {width: 104, alignSelf: 'center'},
  mix: {height: 244, backgroundColor: '#20252a', borderRadius: 5, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-evenly'},
  rule: {height: 206, width: 1, backgroundColor: '#494f54'},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12},
  balance: {alignItems: 'center', gap: 1},
  ratio: {fontSize: 11, color: '#d4d6d5', textAlign: 'center'},
  routing: {alignItems: 'center', height: 224, justifyContent: 'space-between'},
  cuts: {alignItems: 'center', width: 116, height: 224, justifyContent: 'space-between'},
});
