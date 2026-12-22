import { Knob, Toggle } from '@soundor/components';
import { ThemeProvider } from '@soundor/components/theme';
import { Image, Pressable, StyleSheet, Text, View, useParameter } from '@soundor/react';
import type { ReactNode } from 'react';
import { parameters as p } from './gestures';
import cabinet from '../../assets/cab.svg';
import steel from '../../assets/recto.svg';
import gold from '../../assets/jcm.svg';
import lever from '../../assets/lever.svg';
import rocker from '../../assets/rocker.svg';

const face = {
  color: {
    text: '#14171b', textSecondary: '#24272c', border: '#464747', surface: '#c9caca',
    control: '#181b1f', controlRim: '#45484c', track: '#00000000',
    trackFill: '#00000000', accent: '#fffdf5',
  },
  components: {
    Knob: { label: { fontSize: 14, fontWeight: 'bold', marginTop: -4 }, value: { fontSize: 14, color: '#202328' } },
  },
} as const;

const goldFace = {
  ...face,
  components: {Knob: {...face.components.Knob, label: {...face.components.Knob.label, marginTop: 26}}},
  color: {...face.color, accent: '#131518', control: '#ddd6c7', controlRim: '#221f1b'},
  size: {borderHairline: 3},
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


function Lamp({lit, orange = false}: {lit: boolean; orange?: boolean}) {
  return <View style={[s.light, {backgroundColor: lit ? (orange ? '#ff9819' : '#ff3926') : '#473936'}]} />;
}

type CabParameter = typeof p.rectoCab | typeof p.jcmCab;
type SwitchParameter = typeof p.rectoOn | typeof p.jcmOn | typeof p.rectoOrange | typeof p.orangeClean | CabParameter;

function PanelSwitch({parameter, hint, width, dark, children}: {
  parameter: SwitchParameter; hint: string; width: number; dark?: boolean; children: ReactNode;
}) {
  const checked = useParameter(parameter);
  return (
    <Pressable accessibilityRole="togglebutton" accessibilityLabel={parameter.info.label}
      accessibilityHint={hint} accessibilityState={{checked}}
      onPress={() => parameter.set(!parameter.get(), {history: true})}
      style={({pressed, hovered, focusVisible}) => [s.panelSwitch, {
        width, opacity: pressed ? 0.75 : 1, backgroundColor: hovered ? '#ffffff24' : 'transparent',
        outlineWidth: focusVisible ? 2 : 0, outlineColor: dark ? '#fffdf6' : '#111820',
      }]}>
      {children}
    </Pressable>
  );
}

function Lever({up}: {up: boolean}) {
  return <Image source={lever} style={{width: 46, height: 72, transform: [{rotate: up ? '0deg' : '180deg'}]}} />;
}

function Power({recto, active}: {recto: boolean; active: boolean}) {
  return (
    <PanelSwitch parameter={recto ? p.rectoOn : p.jcmOn} width={65} hint="Turn this amp on or off">
      <Text style={s.pushLabel}>{recto ? 'ON' : 'POWER'}</Text>
      {recto ? <Lever up={active} /> :
        <View style={[s.rocker, {paddingTop: active ? 4 : 9}]}>
          <Image source={rocker} style={{width: 28, height: 46, opacity: active ? 1 : 0.48}} />
        </View>}
      <Text style={s.pushLabel}>{recto ? 'POWER' : 'ON'}</Text>
    </PanelSwitch>
  );
}

function RectifierSwitches({active, orange, clean}: {active: boolean; orange: boolean; clean: boolean}) {
  return <>
    <PanelSwitch parameter={p.rectoOrange} width={84} hint="Up for Orange, down for Red">
      <View style={s.indicator}><Lamp lit={active && orange} orange /><Text style={s.pushLabel}>ORANGE</Text></View>
      <View style={s.selector}><Lever up={orange} /></View>
      <View style={s.indicator}><Lamp lit={active && !orange} /><Text style={s.pushLabel}>RED</Text></View>
    </PanelSwitch>
    <PanelSwitch parameter={p.orangeClean} width={114} hint="Orange channel only. Left for Vintage High Gain, right for Clean">
      <Text style={s.pushLabel}>ORANGE GAIN</Text>
      <View style={[s.track, {justifyContent: clean ? 'flex-end' : 'flex-start'}]}>
        <View style={s.slider}>{[0,1,2,3,4].map(i => <View key={i} style={s.ridge} />)}</View>
      </View>
      <View style={s.modes}>
        <Text style={[s.mode, {opacity: clean ? 0.6 : 1}]}>HIGH{'\n'}GAIN</Text>
        <Text style={[s.mode, {opacity: clean ? 1 : 0.6}]}>CLEAN</Text>
      </View>
    </PanelSwitch>
  </>;
}

function MesaRow({orange}: {orange: boolean}) {
  return <View style={s.mesaRow}>
    {(orange ? orangePanel : redModern).map(([dial, label]) =>
      <Knob key={dial.info.id} parameter={dial} label={label} size="lg"
        accessibilityLabel={dial.info.label} resetOnHome />)}
  </View>;
}

function MarshallChannelSwitch({ channelA }: { channelA: boolean }) {
  // The physical switch latches in for B. The existing host parameter selects A.
  return (
    <View style={s.channelSwitch}>
      <Text style={s.pushLabel}>PUSH ON</Text>
      <Text style={s.pushLabel}>(CH. B)</Text>
      <View style={s.bezel}>
        <Toggle value={!channelA} onChange={b => p.jcmChannelA.set(!b, {history: true})}
          accessibilityLabel="JCM Channel B" accessibilityHint="Pushed in for Lead, released for Normal"
          styles={{
            root: {...s.pushButton, ...(channelA ? s.released : s.latched)},
            indicator: {...s.led, backgroundColor: channelA ? '#4c2622' : '#ff3926'},
          }} />
      </View>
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
      ? <View key={i} style={[s.tick, {left: 60.5 + 29 * x, top: 30.5 + 29 * y}]} />
      : <Text key={i} accessible={false}
          style={[s.number, {left: 52 + 36 * x, top: 25 + 36 * y}]}>{i * (lead ? 2 : 1)}</Text>;
  });
}

function CabinetSwitch({parameter, on}: {parameter: CabParameter; on: boolean}) {
  const color = parameter === p.rectoCab ? '#ff795e' : '#ffd076';
  return (
    <PanelSwitch parameter={parameter} width={94} dark hint="Enable or bypass this cabinet">
      <View style={s.cabSwitch}>
        <View style={[s.cap, on ? s.capIn : s.capOut]}>
          <View style={[s.lens, on && {backgroundColor: color, boxShadow: [
            {blur: 8, color}, {inset: true, offsetY: -3, blur: 4, color: '#6b1d0177'},
          ]}]}>
            {on && <View style={s.highlight} />}
          </View>
        </View>
        <View style={{width: 31, gap: 2}}>
          <Text style={s.cabLabel}>CAB</Text>
          <Text style={[s.cabLabel, {color: on ? color : '#b1b8bc'}]}>{on ? 'ON' : 'OFF'}</Text>
        </View>
      </View>
    </PanelSwitch>
  );
}

function CabCut({dial, label}: {dial: typeof p.rectoOutLowCut | typeof p.rectoOutHighCut |
  typeof p.jcmOutLowCut | typeof p.jcmOutHighCut; label: string}) {
  const value = useParameter(dial);
  return <View style={s.cut}>
    <Knob parameter={dial} accessibilityLabel={dial.info.label} size="sm" showLabel={false}
      showValue={false} resetOnHome />
    <View style={{gap: 2}}>
      <Text style={s.cutLabel}>{label}</Text>
      <Text style={s.cutValue}>{dial.format(value)}</Text>
    </View>
  </View>;
}

export function Head({ recto }: { recto: boolean }) {
  const active = useParameter(recto ? p.rectoOn : p.jcmOn);
  const cab = recto ? p.rectoCab : p.jcmCab;
  const cabOn = useParameter(cab);
  const voice = recto ? p.rectoEnemah : p.jcmEnemah;
  const orange = useParameter(p.rectoOrange);
  const clean = useParameter(p.orangeClean);
  const channelA = useParameter(p.jcmChannelA);
  const height = recto ? 348 : 248;
  const accent = recto ? 'coral' : 'lime';
  return (
    <View style={{width: 1160, height}}>
      <Image source={recto ? steel : gold} style={[s.plate, {height}]} />
      <View style={[s.board, {height: height - 69}]}>
        <Power recto={recto} active={active} />
        {recto ? <RectifierSwitches active={active} orange={orange} clean={clean} />
          : <MarshallChannelSwitch channelA={channelA} />}
        <ThemeProvider theme={recto ? face : goldFace}>
          <View style={{opacity: active ? 1 : 0.56}}>
            {recto ? <>
              <MesaRow orange />
              <MesaRow orange={false} />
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
      </View>
      <View style={s.strip}>
        <View style={s.brand}>
          <Text style={s.title}>{recto ? 'TRIPLE RECTIFIER' : 'JCM 900'}</Text>
          <View style={s.divider} />
          <Text style={s.sub}>{recto ? 'SOLO HEAD  ·  150 W' : '4100  ·  100 W'}</Text>
        </View>
        <View style={s.cab}>
          <Image source={cabinet} style={{width: 44, height: 40, opacity: cabOn ? 1 : 0.38}} />
          <Toggle parameter={voice} label="ENEMAH" offLabel={recto ? 'OS 4×12' : 'UK 4×12'}
            accessibilityLabel={voice.info.label} style={s.switch} color={accent} />
          <CabinetSwitch parameter={cab} on={cabOn} />
        </View>
        <View style={[s.controls, {opacity: active ? 1 : 0.56}]}>
          <CabCut dial={recto ? p.rectoOutLowCut : p.jcmOutLowCut} label="Low Cut" />
          <CabCut dial={recto ? p.rectoOutHighCut : p.jcmOutHighCut} label="High Cut" />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  plate: {position: 'absolute', width: 1160, left: 0, top: 0},
  board: {flexDirection: 'row', alignItems: 'center', paddingLeft: 11},
  mesaRow: {width: 860, marginLeft: 15, height: 139.5, flexDirection: 'row',
    justifyContent: 'space-around', alignItems: 'center'},
  panelSwitch: {alignItems: 'center', justifyContent: 'center', borderRadius: 5, cursor: 'pointer', paddingVertical: 4},
  rocker: {width: 38, height: 59, marginVertical: 6, borderRadius: 5, backgroundColor: '#160e0d', alignItems: 'center'},
  selector: {height: 134, justifyContent: 'center'},
  indicator: {flexDirection: 'row', alignItems: 'center', gap: 6},
  light: {width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: '#211f1e'},
  track: {marginVertical: 10, flexDirection: 'row', width: 50, height: 25, padding: 3,
    backgroundColor: '#0b0c0d', borderColor: '#383a3b', borderWidth: 1},
  slider: {width: 21, backgroundColor: '#393b3e', flexDirection: 'row', justifyContent: 'space-evenly'},
  ridge: {width: 1, backgroundColor: '#191a1b'},
  modes: {flexDirection: 'row', gap: 6},
  mode: {width: 46, textAlign: 'center', fontSize: 10, color: '#151719', fontWeight: 'bold'},
  channelSwitch: {width: 65, alignItems: 'center', paddingBottom: 32},
  pushLabel: {color: '#191714', fontSize: 11, fontWeight: 'bold', lineHeight: 13},
  bezel: {marginTop: 6, width: 36, height: 36, borderRadius: 18, backgroundColor: '#0c0c0c',
    borderColor: '#9e8051', borderWidth: 1, alignItems: 'center', justifyContent: 'center'},
  pushButton: {alignSelf: 'center', minWidth: 0, paddingHorizontal: 0, borderRadius: 16,
    borderWidth: 1, gap: 0},
  released: {width: 30, height: 30, marginBottom: 2, backgroundColor: '#303031', borderColor: '#63605a'},
  latched: {width: 26, height: 26, backgroundColor: '#1e1e1f', borderColor: '#454341'},
  led: {width: 10, height: 10, borderRadius: 5},
  dial: {width: 124, alignItems: 'center', marginTop: 10},
  tick: {position: 'absolute', backgroundColor: '#241e12', width: 3, height: 3, borderRadius: 1.5},
  number: {position: 'absolute', width: 20, textAlign: 'center', lineHeight: 14, fontSize: 11,
    fontWeight: 'bold', color: '#211e18'},

  controls: {flexDirection: 'row', alignItems: 'center'},
  strip: {height: 69, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 19},
  brand: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: 20},
  title: {fontSize: 30, fontWeight: 900, fontStyle: 'italic', color: '#fffdf6', letterSpacing: -0.8},
  divider: {width: 1, height: 24, backgroundColor: '#535a5f'},
  sub: {fontSize: 13, color: '#d5d8d7', letterSpacing: 1.6},
  cab: {flexDirection: 'row', alignItems: 'center', paddingLeft: 14, borderLeftWidth: 1,
    borderColor: '#535a5f', gap: 8, marginRight: 10},
  switch: {width: 94, alignSelf: 'center'},
  cabSwitch: {flexDirection: 'row', alignItems: 'center', gap: 9},
  cabLabel: {color: '#f2f0e6', fontWeight: 'bold', fontSize: 11, letterSpacing: 1},
  cap: {width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: '#090a0c',
    alignItems: 'center', justifyContent: 'center'},
  capOut: {backgroundColor: '#36393c', boxShadow: [
    {offsetY: 2, blur: 4, color: '#000b'}, {inset: true, offsetY: 1, blur: 1, color: '#fff5'},
  ]},
  capIn: {backgroundColor: '#212529', boxShadow: [
    {offsetY: 1, blur: 1, color: '#fff4'}, {inset: true, offsetY: 2, blur: 5, color: '#000b'},
  ]},
  lens: {width: 11, height: 11, borderRadius: 6, backgroundColor: '#493633',
    boxShadow: [{inset: true, offsetY: 1, blur: 2, color: '#0009'}]},
  highlight: {width: 4, height: 3, borderRadius: 2, backgroundColor: '#fff9', marginLeft: 2, marginTop: 2},
  cut: {width: 126, flexDirection: 'row', alignItems: 'center', gap: 4},
  cutLabel: {color: '#f2f0e6', fontSize: 12, fontWeight: 'bold'},
  cutValue: {color: '#e1e3df', fontSize: 12},
});
