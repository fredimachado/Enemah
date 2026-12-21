import { Knob, LevelMeter, ResizeGrip, Slider, Toggle } from '@soundor/components';
import { ThemeProvider } from '@soundor/components/theme';
import { Image, StyleSheet, Text, View, useNativeStream, useParameter } from '@soundor/react';
import { streams } from 'soundor:native';
import { parameters as p } from 'soundor:parameters';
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
    control: '#181b1f', controlRim: '#45484c', track: '#ffffff75',
    trackFill: '#292d30', coralStrong: '#ae2614', limeStrong: '#884a0c',
  },
  components: {
    Knob: { label: { fontSize: 14, fontWeight: 'bold' }, value: { fontSize: 14, color: '#202328' } },
  },
} as const;

const labels = ['Gain', 'Bass', 'Middle', 'Treble', 'Presence', 'Master'];
function Head({ recto }: { recto: boolean }) {
  const on = recto ? p.rectoOn : p.jcmOn;
  const cab = recto ? p.rectoCab : p.jcmCab;
  const active = useParameter(on);
  const cabOn = useParameter(cab);
  const knobs = recto
    ? [p.rectoGain, p.rectoBass, p.rectoMid, p.rectoTreble, p.rectoPresence, p.rectoMaster]
    : [p.jcmGain, p.jcmBass, p.jcmMid, p.jcmTreble, p.jcmPresence, p.jcmMaster];
  const accent = recto ? 'coral' : 'lime';
  return (
    <View style={s.head}>
      <Image source={recto ? steel : gold} style={s.plate} />
      <View style={s.nameplate}>
        <Text style={[s.channel, {color: recto ? '#ff8469' : '#ffd173'}]}>
          {recto ? 'A   /   RED MODERN' : 'B   /   CHANNEL B'}
        </Text>
        <Text style={s.title}>{recto ? 'TRIPLE' : 'JCM 900'}</Text>
        <Text style={s.sub}>{recto ? 'RECTIFIER   ·   150 W' : '4100   ·   100 W'}</Text>
        <Toggle parameter={on} label="AMP ON" offLabel="AMP OFF" accessibilityLabel={on.info.label}
          style={s.switch} color={accent} />
      </View>
      <ThemeProvider theme={face}>
        <View style={[s.controls, {opacity: active ? 1 : 0.52}]}>
          {knobs.map((dial, i) =>
            <Knob key={dial.info.id} parameter={dial} label={labels[i]}
              accessibilityLabel={dial.info.label} size="lg" resetOnHome
              color={i === 0 ? accent : 'neutral'} />)}
        </View>
      </ThemeProvider>
      <View style={s.cab}>
        <Image source={cabinet} style={{ width: 65, height: 58, opacity: cabOn ? 1 : 0.38 }} />
        <Text style={s.speaker}>{recto ? 'OS  4×12' : 'UK  4×12'}</Text>
        <Toggle parameter={cab} label="CAB ON" offLabel="CAB OFF" accessibilityLabel={cab.info.label}
          style={s.switch} color={accent} />
      </View>
    </View>
  );
}

function Meter({ input }: { input: boolean }) {
  const level = useNativeStream(input ? streams.inputPeak : streams.outputPeak);
  return (
    <View style={s.meter}>
      <Text style={s.caption}>{input ? 'IN' : 'OUT'}</Text>
      <LevelMeter label={input ? 'Input peak' : 'Output peak'} value={level} length={255}
        orientation="horizontal" size="lg" max={0} fallRate={0} styles={{ label: {color: '#bdc2c7', fontSize: 11} }} ticks={[-60,-36,-24,-12,-6,0]} />
    </View>
  );
}

function Mix() {
  const a = useParameter(p.rectoOn);
  const b = useParameter(p.jcmOn);
  const blend = useParameter(p.blend);
  const portion = a && b ? Number(blend.toFixed(1)) : b ? 100 : 0;
  const status = !a && !b ? 'MUTED' : portion === 0 ? 'TRIPLE ONLY' : portion === 100 ? 'JCM ONLY'
    : `A  ${Number((100 - portion).toFixed(1))}%     /     B  ${portion}%`;
  return (
    <View style={s.mix}>
      <Slider parameter={p.input} width={156} />
      <View style={s.rule} />
      <View style={s.balance}>
        <Text style={s.caption}>{status}</Text>
        <View style={s.row}>
          <Text style={[s.channel, {color: '#ff8469'}]}>A</Text>
          <Slider parameter={p.blend} width={300} disabled={!a || !b} />
          <Text style={[s.channel, {color: '#ffd173'}]}>B</Text>
        </View>
      </View>
      <Toggle parameter={p.invert} style={{alignSelf: 'center'}} label="Invert JCM" />
      <View style={s.rule} />
      <Slider parameter={p.output} width={156} />
    </View>
  );
}

export function App() {
  return (
    <ThemeProvider theme={dark}>
      <View style={s.root}>
        <View style={s.header}>
          <Image source={logo} style={{width: 200, height: 38}} />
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
  head: {width: 1060, height: 188, flexDirection: 'row', alignItems: 'center'},
  plate: {position: 'absolute', width: 1060, height: 188, left: 0, top: 0},
  nameplate: {width: 203, alignItems: 'center', gap: 5},
  channel: {fontSize: 12, fontWeight: 'bold', letterSpacing: 1.3},
  title: {fontSize: 32, fontWeight: 'bold', color: '#fffdf6', letterSpacing: -0.8},
  sub: {fontSize: 12, color: '#d1d1c9', letterSpacing: 1.2, marginBottom: 14},
  switch: {width: 104, alignSelf: 'center'},
  controls: {width: 712, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center'},
  cab: {width: 145, alignItems: 'center', gap: 10},
  speaker: {fontSize: 13, color: '#171a1f', fontWeight: 'bold', letterSpacing: 1.3},
  mix: {height: 104, backgroundColor: '#20252a', borderRadius: 5, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-evenly'},
  rule: {height: 54, width: 1, backgroundColor: '#494f54'},
  row: {flexDirection: 'row', alignItems: 'center', gap: 14},
  balance: {alignItems: 'center', gap: 5},
});
