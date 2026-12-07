import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, StyleSheet, Text, TextInput } from 'react-native';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PasswordInput } from '@/components/PasswordInput';
import { Screen } from '@/components/Screen';
import { WrongPasswordError } from '@/crypto/errors';
import { BiometricInvalidatedError, LockedOutError } from '@/store/errors';
import { useVault } from '@/store/vault';
import { useColors } from '@/theme';
import { FREE_ATTEMPTS } from '@/utils/lockout';
import { useCountdown } from '@/utils/useCountdown';

export default function UnlockScreen() {
  const c = useColors();
  const unlock = useVault((s) => s.unlock);
  const unlockWithBiometric = useVault((s) => s.unlockWithBiometric);
  const biometricEnabled = useVault((s) => s.settings.biometricEnabled);
  const failedAttempts = useVault((s) => s.failedAttempts);
  const lockoutUntil = useVault((s) => s.lockoutUntil);
  const secondsLeft = useCountdown(lockoutUntil);
  const lockedOut = secondsLeft > 0;

  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const promptInFlight = useRef(false);
  const promptEndedAt = useRef(0);

  const tryBiometric = useCallback(async () => {
    if (promptInFlight.current) return;
    promptInFlight.current = true;
    setError(null);
    try {
      await unlockWithBiometric();
    } catch (e) {
      // Dibatalkan pengguna → diam saja; kunci tidak berlaku → jelaskan.
      if (e instanceof BiometricInvalidatedError) setError(e.message);
    } finally {
      promptInFlight.current = false;
      promptEndedAt.current = Date.now();
    }
  }, [unlockWithBiometric]);

  // Tawarkan sidik jari otomatis: saat layar dibuka (jika aplikasi aktif) dan setiap
  // kali aplikasi kembali dari background. Android menolak menampilkan prompt untuk
  // aplikasi di background, jadi jangan mencoba sebelum aplikasi aktif.
  useEffect(() => {
    if (!biometricEnabled) return;
    const initial = AppState.currentState === 'active' ? setTimeout(() => void tryBiometric(), 0) : undefined;
    let previous = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      const cameBack = previous === 'background' && next === 'active';
      previous = next;
      // Abaikan "active" yang dipicu oleh tertutupnya prompt itu sendiri (mis. setelah batal).
      if (cameBack && Date.now() - promptEndedAt.current > 1500) void tryBiometric();
    });
    return () => {
      clearTimeout(initial);
      sub.remove();
    };
  }, [biometricEnabled, tryBiometric]);

  const submit = async () => {
    if (!password || busy || lockedOut) return;
    setError(null);
    setBusy(true);
    try {
      await unlock(password);
    } catch (e) {
      if (e instanceof WrongPasswordError) setError('Master password salah');
      else if (e instanceof LockedOutError) setError(null);
      else setError('Gagal membuka vault');
      setPassword('');
      setBusy(false);
      // Kembalikan fokus agar bisa langsung mengetik ulang.
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  // Jeda dimulai pada percobaan salah ke-(FREE_ATTEMPTS + 1).
  const remainingFree = FREE_ATTEMPTS + 1 - failedAttempts;

  return (
    <Screen centered>
      <Text style={[styles.lock, { color: c.text }]}>🔒</Text>
      <Text style={[styles.title, { color: c.text }]}>Gembok terkunci</Text>

      <PasswordInput
        ref={inputRef}
        label="Master password"
        value={password}
        onChangeText={setPassword}
        // Tetap bisa diketik selama pengecekan (submit ganda dicegah di `submit`),
        // supaya fokus & keyboard tidak hilang setelah password salah.
        editable={!lockedOut}
        returnKeyType="go"
        submitBehavior="submit"
        onSubmitEditing={submit}
        autoFocus={!biometricEnabled}
      />

      {lockedOut ? (
        <Notice
          tone="error"
          text={`Terlalu banyak percobaan salah. Coba lagi dalam ${formatSeconds(secondsLeft)}.`}
        />
      ) : (
        error && <Notice tone="error" text={error} />
      )}
      {!lockedOut && failedAttempts > 0 && remainingFree > 0 && remainingFree <= 2 && (
        <Text style={[styles.hint, { color: c.textMuted }]}>
          {remainingFree} percobaan lagi sebelum harus menunggu.
        </Text>
      )}

      <Button title="Buka" onPress={submit} loading={busy} disabled={!password || lockedOut} />
      {biometricEnabled && <Button title="Buka dengan sidik jari" variant="secondary" onPress={tryBiometric} />}
    </Screen>
  );
}

function formatSeconds(s: number) {
  if (s < 60) return `${s} detik`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} menit ${r} detik` : `${m} menit`;
}

const styles = StyleSheet.create({
  lock: { fontSize: 48, textAlign: 'center' },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center', marginBottom: 8 },
  hint: { fontSize: 13, textAlign: 'center' },
});
