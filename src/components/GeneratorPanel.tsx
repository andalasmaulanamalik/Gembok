import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius, useColors } from '@/theme';
import {
  DEFAULT_GENERATOR_OPTIONS,
  estimateEntropyBits,
  generatePassword,
  MAX_LENGTH,
  MIN_LENGTH,
  type GeneratorOptions,
} from '@/utils/passwordGenerator';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { Slider } from './Slider';
import { Toggle } from './Toggle';
import { Txt } from './Txt';

const KINDS = [
  { key: 'lower', label: 'a–z', name: 'Huruf kecil' },
  { key: 'upper', label: 'A–Z', name: 'Huruf besar' },
  { key: 'digits', label: '0–9', name: 'Angka' },
  { key: 'symbols', label: '!@#', name: 'Simbol' },
] as const;

function strengthLabel(bits: number) {
  if (bits >= 100) return 'sangat kuat';
  if (bits >= 75) return 'kuat';
  if (bits >= 50) return 'cukup';
  return 'lemah';
}

type Props = { primaryLabel: string; onPrimary: (password: string) => void };

/** Pembuat password: pratinjau, panjang (slider), jenis karakter, dan opsi karakter mirip. */
export function GeneratorPanel({ primaryLabel, onPrimary }: Props) {
  const c = useColors();
  const [opts, setOpts] = useState<GeneratorOptions>(DEFAULT_GENERATOR_OPTIONS);
  const [nonce, setNonce] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const password = useMemo(() => generatePassword(opts), [opts, nonce]);
  const bits = estimateEntropyBits(opts);
  const enabled = KINDS.filter((k) => opts[k.key]).length;
  const card = c.primary === c.accent ? c.sunken : c.primary;

  return (
    <View style={styles.wrap}>
      <View style={[styles.preview, { backgroundColor: card }]}>
        <Txt size={19} mono color="#FFFFFF" style={styles.pw} selectable accessibilityLabel="Password yang dibuat">
          {password}
        </Txt>
        <IconButton icon="refresh-cw" label="Acak ulang" variant="ghost" color="#FFFFFF" onPress={() => setNonce((n) => n + 1)} />
      </View>

      <View style={styles.block}>
        <View style={styles.between}>
          <Txt size={14} weight={700}>
            Panjang
          </Txt>
          <Txt size={14} muted>
            <Txt size={18} weight={800}>
              {opts.length}
            </Txt>{' '}
            karakter ·{' '}
            <Txt size={14} weight={700} color={bits >= 75 ? c.successText : c.accentText}>
              {strengthLabel(bits)}
            </Txt>
          </Txt>
        </View>
        <Slider
          value={opts.length}
          min={MIN_LENGTH}
          max={MAX_LENGTH}
          onChange={(length) => setOpts((o) => (o.length === length ? o : { ...o, length }))}
          label="Panjang password"
        />
      </View>

      <View style={styles.block}>
        <Txt size={14} weight={700}>
          Gunakan
        </Txt>
        <View style={styles.chips}>
          {KINDS.map((k) => {
            const on = opts[k.key];
            return (
              <Pressable
                key={k.key}
                accessibilityRole="switch"
                accessibilityState={{ checked: on }}
                accessibilityLabel={k.name}
                // Jangan biarkan semua jenis karakter mati.
                onPress={() => (on && enabled === 1 ? null : setOpts((o) => ({ ...o, [k.key]: !on })))}
                style={[
                  styles.chip,
                  on ? { backgroundColor: card, borderColor: card } : { backgroundColor: c.surface, borderColor: c.border },
                ]}
              >
                <Txt size={14} mono color={on ? '#FFFFFF' : c.textMuted}>
                  {k.label}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.between}>
        <View style={styles.flex}>
          <Txt size={14} weight={600}>
            Hindari karakter mirip
          </Txt>
          <Txt size={12.5} muted>
            Tanpa I, l, 1, O, 0, o
          </Txt>
        </View>
        <Toggle value={opts.avoidAmbiguous} onChange={(v) => setOpts((o) => ({ ...o, avoidAmbiguous: v }))} label="Hindari karakter mirip" />
      </View>

      <Button title={primaryLabel} variant="accent" onPress={() => onPrimary(password)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 18 },
  flex: { flex: 1 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16, paddingRight: 8, borderRadius: radius.xl },
  pw: { flex: 1, lineHeight: 27 },
  block: { gap: 6 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, height: 44, borderRadius: radius.sm, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
