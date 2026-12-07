import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PasswordInput } from '@/components/PasswordInput';
import { Screen } from '@/components/Screen';
import { WrongPasswordError } from '@/crypto/errors';
import { useVault } from '@/store/vault';
import { useColors } from '@/theme';

export default function UnlockScreen() {
  const c = useColors();
  const unlock = useVault((s) => s.unlock);

  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!password || busy) return;
    setError(null);
    setBusy(true);
    try {
      await unlock(password);
      // Guard di root layout otomatis berpindah ke vault.
    } catch (e) {
      setError(e instanceof WrongPasswordError ? 'Master password salah' : 'Gagal membuka vault');
      setPassword('');
      setBusy(false);
    }
  };

  return (
    <Screen centered>
      <Text style={[styles.lock, { color: c.text }]}>🔒</Text>
      <Text style={[styles.title, { color: c.text }]}>Gembok terkunci</Text>

      <PasswordInput
        label="Master password"
        value={password}
        onChangeText={setPassword}
        editable={!busy}
        returnKeyType="go"
        onSubmitEditing={submit}
        autoFocus
      />

      {error && <Notice tone="error" text={error} />}

      <Button title="Buka" onPress={submit} loading={busy} disabled={!password} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  lock: { fontSize: 48, textAlign: 'center' },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center', marginBottom: 8 },
});
