import { Button, DropdownMenu, Menu, TextField, Tooltip } from '@soundor/components';
import { ChevronDown, ChevronLeft, ChevronRight, Ellipsis, Save } from '@soundor/icons/lucide';
import { Modal, StyleSheet, Text, View, useParameter, usePresetSelection } from '@soundor/react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { history } from 'soundor:history';
import { environment } from 'soundor:host';
import { presets, type Preset } from 'soundor:presets';
import type { UiNode } from 'soundor:ui';
import { closeGestures, parameters as p } from './gestures';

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


// Match Centish's save-by-name behavior, including Soundor's substitution
// of illegal filename characters and case-insensitive collision checks.
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
function fileId(name: string) {
  let id = [...name].map(c => (/[<>:"/\\|?*]/.test(c) || c.charCodeAt(0) < 32 ? '-' : c)).join('')
    .trim().replace(/[. ]+$/, '');
  if (id.length > 100) id = id.slice(0, 100).trim();
  if (id === '' || id.startsWith('.')) id = `Preset${id}`;
  return RESERVED.test(id) ? `${id}-` : id;
}

/** The user preset a save under `name` would replace, if there is one. Factory presets are never replaced. */
function userPresetNamed(name: string, list: readonly Preset[]): Preset | undefined {
  if (name.trim() === '') return undefined;
  const id = fileId(name.trim()).toLowerCase();
  return list.find(preset => preset.ref.source === 'user' && preset.ref.id.toLowerCase() === id);
}


type Action = {kind: 'Save'; initial: string} | {kind: 'Rename' | 'Delete'; item: Preset};
const useList = () => useSyncExternalStore(presets.subscribe, presets.list);
const message = (error: unknown) => error instanceof Error ? error.message : String(error);

function PresetDialog({action, edited, close}: {action: Action; edited: boolean; close: () => void}) {
  const [name, setName] = useState(action.kind === 'Save' ? action.initial : action.item.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const field = useRef<UiNode>(null);
  const list = useList();
  const trimmed = name.trim();
  const existing = userPresetNamed(trimmed, list);
  const conflict = action.kind === 'Rename' && existing && existing.ref.id !== action.item.ref.id;
  const replace = action.kind === 'Save' && existing;
  const remove = action.kind === 'Delete';
  const renameEdits = action.kind === 'Rename' && edited;
  const title = action.kind + ' preset';
  const disabled = busy || !trimmed || !!conflict || (action.kind === 'Rename' && trimmed === action.item.name);
  const cancel = () => { if (!busy) close(); };

  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);

  async function submit() {
    if (disabled) return;
    setBusy(true);
    setError(undefined);
    try {
      if (action.kind === 'Delete') {
        await presets.delete(action.item.ref);
      } else {
        const metadata = {double: p.double.get(), spread: p.spread.get()};
        if (action.kind === 'Rename') {
          // Soundor can write the current panel on rename. Explicitly include
          // the stereo edits too, and tell the user before they commit them.
          if (edited) await presets.overwrite(action.item.ref, {name: trimmed, metadata});
          else await presets.rename(action.item.ref, trimmed);
        } else if (existing) await presets.overwrite(existing.ref, {metadata});
        else await presets.save({name: trimmed, metadata});
      }
      close();
    } catch (reason) {
      setBusy(false);
      setError(message(reason));
    }
  }

  return (
    <Modal onRequestClose={cancel} dismissOnBackdropPress accessibilityLabel={title} backdropStyle={s.backdrop}>
      <View style={s.center}>
        <View style={s.card}>
          <Text style={s.title} accessibilityRole="header">{title}</Text>
          {remove ? <>
            <Text style={s.note}>Delete “{name}” from your presets? Your current sound will stay on the panel. Deletion cannot be undone.</Text>
            {error && <Text style={s.error}>{error}</Text>}
          </> : <TextField ref={field} label="Name" placeholder="Preset name" value={name} width={340}
            onChange={text => { setName(text); setError(undefined); }}
            onSubmit={submit}
            description={renameEdits ? 'Renaming will also save your current edits.' :
              replace ? `Replaces your preset “${replace.name}”.` : action.kind === 'Save'
              ? 'Saves a new preset under User, including Double and Spread.' : 'Renaming keeps the saved sound.'}
            error={conflict ? 'You already have a preset with that name.' : error} />}
          <View style={s.buttons}>
            <Button onPress={cancel} disabled={busy}>Cancel</Button>
            <Button variant="accent" onPress={submit} disabled={disabled} loading={busy}>
              {renameEdits ? 'Rename & save' : replace ? 'Replace' : action.kind}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const icon = {size: 15, color: '#e8e8e0'} as const;
const square = {root: {width: 30, paddingHorizontal: 0}} as const;

export function PresetControls() {
  const [dialog, setDialog] = useState<Action>();
  const [error, setError] = useState<string>();
  const saveButton = useRef<UiNode>(null);
  const list = useList();
  const {name, modified, selected, missing} = usePresetSelection(presets);
  const index = list.findIndex(({ref}) => ref.source === selected?.source && ref.id === selected.id);
  const current = list[index];
  const user = current?.ref.source === 'user' ? current : undefined;
  const label = current?.name ?? (missing ? 'Custom' : name ?? 'Default');
  const double = useParameter(p.double);
  const spread = useParameter(p.spread);
  const stereo = current?.metadata;
  const edited = modified || (typeof stereo?.double === 'boolean' && typeof stereo.spread === 'number' &&
    (stereo.double !== double || Math.fround(stereo.spread) !== Math.fround(spread)));
  const select = (item: Preset) => closeGestures(() => loadPreset(item));
  const step = (delta: number) => {
    const at = index < 0 && delta < 0 ? list.length - 1 : (index + delta + list.length) % list.length;
    if (list[at]) select(list[at]);
  };
  const users = list.filter(item => item.ref.source === 'user');
  const row = (item: Preset) => (
    <Menu.Item key={item.ref.source + item.ref.id} checked={item === current} onPress={() => select(item)}>
      {item.name}
    </Menu.Item>
  );
  const fail = (reason: unknown) => setError(message(reason));
  return (
    <View style={s.group}>
      <Tooltip content="Previous preset">
        <Button accessibilityLabel="Previous preset" styles={square} variant="ghost"
          leading={<ChevronLeft {...icon} />} onPress={() => step(-1)} />
      </Tooltip>
      <DropdownMenu>
        <DropdownMenu.Trigger>
          <Button accessibilityLabel={`Amp preset, ${label}${edited ? ', modified' : ''}`}
            styles={{root: {width: 190, paddingHorizontal: 0}}}>
            <View style={s.face}>
              <Text style={s.name} numberOfLines={1}>{label}</Text>
              {edited && <Text style={s.star}>*</Text>}
              <ChevronDown {...icon} />
            </View>
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content accessibilityLabel="Presets" styles={{root: {minWidth: 210, maxWidth: 380}}}>
          <Menu.Label>Factory</Menu.Label>
          {list.filter(item => item.ref.source === 'factory').map(row)}
          {users.length > 0 && <Menu.Divider />}
          {users.length > 0 && <Menu.Label>User</Menu.Label>}
          {users.map(row)}
        </DropdownMenu.Content>
      </DropdownMenu>
      <Tooltip content="Next preset">
        <Button accessibilityLabel="Next preset" styles={square} variant="ghost"
          leading={<ChevronRight {...icon} />} onPress={() => step(1)} />
      </Tooltip>
      <Button ref={saveButton} accessibilityLabel="Save preset" leading={<Save {...icon} />}
        onPress={() => closeGestures(() => {
          saveButton.current?.focus();
          setDialog({kind: 'Save', initial: current?.name ?? name ?? ''});
        })}>Save</Button>
      <DropdownMenu>
        <DropdownMenu.Trigger>
          <Button accessibilityLabel="Manage presets" styles={square} leading={<Ellipsis {...icon} />} />
        </DropdownMenu.Trigger>
        <DropdownMenu.Content accessibilityLabel="Manage presets">
          <Menu.Item disabled={!user} onPress={() => user && setDialog({kind: 'Rename', item: user})}>Rename preset</Menu.Item>
          <Menu.Item disabled={!user} onPress={() => user && setDialog({kind: 'Delete', item: user})}>Delete preset</Menu.Item>
          <Menu.Divider />
          <Menu.Item onPress={() => presets.refresh().catch(fail)}>Refresh presets</Menu.Item>
          {environment.format === 'vst3' &&
            <Menu.Item onPress={() => presets.reveal().catch(fail)}>Show preset folder</Menu.Item>}
        </DropdownMenu.Content>
      </DropdownMenu>
      {dialog && <PresetDialog action={dialog} edited={edited} close={() => setDialog(undefined)} />}
      {error && <Modal accessibilityLabel="Preset error" onRequestClose={() => setError(undefined)} backdropStyle={s.backdrop}>
        <View style={s.center}><View style={s.card}>
          <Text style={s.error}>{error}</Text>
          <Button onPress={() => setError(undefined)}>Close</Button>
        </View></View>
      </Modal>}
    </View>
  );
}

const s = StyleSheet.create({
  group: {flexDirection: 'row', alignItems: 'center', gap: 4},
  face: {width: 166, flexDirection: 'row', gap: 6, alignItems: 'center'},
  name: {flex: 1, color: '#f0f1ea', fontSize: 13, fontWeight: 'bold'},
  star: {color: '#ffd173', fontSize: 16, fontWeight: 'bold'},
  backdrop: {backgroundColor: 'rgba(0,0,0,0.58)'},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', pointerEvents: 'box-none'},
  card: {width: 382, padding: 20, gap: 16, borderRadius: 8, backgroundColor: '#20252a',
    borderWidth: 1, borderColor: '#51575b'},
  title: {color: '#f2f0e6', fontSize: 17, fontWeight: 'bold'},
  note: {fontSize: 13, lineHeight: 20, color: '#d4d6d5'},
  error: {fontSize: 13, color: '#ff927c'},
  buttons: {flexDirection: 'row', justifyContent: 'flex-end', gap: 8},
});
