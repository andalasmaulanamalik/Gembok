import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, spacing, useColors } from '@/theme';
import {
  DEFAULT_GENERATOR_OPTIONS,
  estimateEntropyBits,
  generatePassword,
  MAX_LENGTH,
  MIN_LENGTH,
  type GeneratorOptions,
} from '@/utils/passwordGenerator';
import { Button } from './Button';
import { Card } from './Card';
import { SwitchRow } from './SwitchRow';

type Props = {
  /** Tombol utama: "Pakai password ini" (di form) atau "Salin" (layar mandiri). */
  primaryLabel: string;
  onPrimary: (password: string) => void;
};

/** Panel pembuat password: panjang, jenis karakter, dan pratinjau. */
export function PasswordGenerator({ primaryLabel, onPrimary }: Props) {
  const c = useColors();
  const [opts, setOpts] = useState<GeneratorOptions>(DEFAULT_GENERATOR_OPTIONS);
  const [nonce, setNonce] = useState(0);

  const enabledKinds = [opts.lower, opts.upper, opts.digits, opts.symbols].filter(Boolean).length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const password = useMemo(() => generatePassword(opts), [opts, nonce]);
  const bits = estimateEntropyBits(opts);

  const set = <K extends keyof GeneratorOptions>(k: K, v: GeneratorOptions[K]) => setOpts((o) => ({ ...o, [k]: v }));
  // Jangan biarkan semua jenis karakter mati.
  const toggleKind = (k: 'lower' | 'upper' | 'digits' | 'symbols') => (v: boolean) => {
    if (!v && enabledKinds === 1) return;
    set(k, v);
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.preview, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[styles.password, { color: c.text }]} selectable accessibilityLabel="Password yang dibuat">
          {password}
        </Text>
        <Text style={[styles.strength, { color: c.textMuted }]}>
          {opts.length} karakter · ±{bits} bit · {strengthLabel(bits)}
        </Text>
      </View>

      <Card title="Panjang">
        <View style={styles.stepper}>
          <StepButton label="−" onPress={() => set('length', Math.max(MIN_LENGTH, opts.length - 1))} disabled={opts.length <= MIN_LENGTH} />
          <Text style={[styles.length, { color: c.text }]} accessibilityLabel={`Panjang ${opts.length}`}>
            {opts.length}
          </Text>
          <StepButton label="+" onPress={() => set('length', Math.min(MAX_LENGTH, opts.length + 1))} disabled={opts.length >= MAX_LENGTH} />
        </View>
        <View style={styles.presets}>
          {[12, 16, 20, 32].map((n) => (
            <Pressable
              key={n}
              onPress={() => set('length', n)}
              style={[styles.preset, { borderColor: opts.length === n ? c.primary : c.border }]}
              accessibilityRole="button"
            >
              <Text style={{ color: opts.length === n ? c.primary : c.text, fontWeight: '600' }}>{n}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Card title="Jenis karakter">
        <SwitchRow label="Huruf kecil (a–z)" value={opts.lower} onChange={toggleKind('lower')} />
        <SwitchRow label="Huruf besar (A–Z)" value={opts.upper} onChange={toggleKind('upper')} />
        <SwitchRow label="Angka (0–9)" value={opts.digits} onChange={toggleKind('digits')} />
        <SwitchRow label="Simbol (!@#…)" value={opts.symbols} onChange={toggleKind('symbols')} />
        <SwitchRow
          label="Hindari karakter mirip"
          description="Tanpa I, l, 1, O, 0, o"
          value={opts.avoidAmbiguous}
          onChange={(v) => set('avoidAmbiguous', v)}
        />
      </Card>

      <Button title="Acak ulang" variant="secondary" onPress={() => setNonce((n) => n + 1)} />
      <Button title={primaryLabel} onPress={() => onPrimary(password)} />
    </View>
  );
}

function StepButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label === '+' ? 'Tambah panjang' : 'Kurangi panjang'}
      style={[styles.step, { borderColor: c.border, opacity: disabled ? 0.4 : 1 }]}
    >
      <Text style={[styles.stepText, { color: c.text }]}>{label}</Text>
    </Pressable>
  );
}

function strengthLabel(bits: number) {
  if (bits >= 100) return 'sangat kuat';
  if (bits >= 75) return 'kuat';
  if (bits >= 50) return 'cukup';
  return 'lemah';
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  preview: { borderWidth: 1, borderRadius: radius, padding: spacing.md, gap: spacing.sm },
  password: { fontFamily: 'monospace', fontSize: 18, lineHeight: 26 },
  strength: { fontSize: 13 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  step: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 24, lineHeight: 28 },
  length: { fontSize: 28, fontWeight: '700', minWidth: 48, textAlign: 'center' },
  presets: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  preset: { borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: 6 },
});
