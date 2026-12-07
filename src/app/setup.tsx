import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { Notice } from '@/components/Notice';
import { PasswordInput } from '@/components/PasswordInput';
import { Screen } from '@/components/Screen';
import { useVault } from '@/store/vault';
import { useColors } from '@/theme';
import { MIN_MASTER_PASSWORD_LENGTH, validateNewMasterPassword } from '@/utils/passwordPolicy';

export default function SetupScreen() {
  const c = useColors();
  const setup = useVault((s) => s.setup);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const problem = validateNewMasterPassword(password, confirm);
    if (problem) return setError(problem);
    if (!understood) return setError('Centang pernyataan di atas untuk melanjutkan');
    setError(null);
    setBusy(true);
    try {
      await setup(password, confirm);
      // Guard di root layout otomatis berpindah ke vault.
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal membuat vault');
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={[styles.title, { color: c.text }]}>Selamat datang di Gembok</Text>
      <Text style={[styles.body, { color: c.textMuted }]}>
        Buat master password untuk mengunci semua akunmu. Data disimpan terenkripsi hanya di HP ini.
      </Text>

      <PasswordInput
        label="Master password"
        placeholder={`Minimal ${MIN_MASTER_PASSWORD_LENGTH} karakter`}
        value={password}
        onChangeText={setPassword}
        editable={!busy}
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        submitBehavior="submit"
        autoFocus
      />
      <PasswordInput
        ref={confirmRef}
        label="Ulangi master password"
        value={confirm}
        onChangeText={setConfirm}
        editable={!busy}
        returnKeyType="done"
        onSubmitEditing={submit}
      />

      <Notice
        tone="warning"
        text="Master password tidak disimpan di mana pun. Jika lupa, data TIDAK BISA dipulihkan oleh siapa pun. Catat di tempat fisik yang aman."
      />
      <Checkbox
        checked={understood}
        onChange={setUnderstood}
        label="Saya paham: lupa master password berarti semua data hilang."
      />

      {error && <Notice tone="error" text={error} />}

      <Button title="Buat vault" onPress={submit} loading={busy} />
      {busy && (
        <Text style={[styles.hint, { color: c.textMuted }]}>Mengamankan kunci… ini bisa memakan beberapa detik.</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '700', marginTop: 24 },
  body: { fontSize: 15, lineHeight: 22 },
  hint: { fontSize: 13, textAlign: 'center' },
});
