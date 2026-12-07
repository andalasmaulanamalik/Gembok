import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { WrongPasswordError } from '@/crypto/errors';
import { BiometricInvalidatedError, LockedOutError } from '@/store/errors';
import { useVault } from '@/store/vault';
import { font, radius, useColors } from '@/theme';
import { FREE_ATTEMPTS } from '@/utils/lockout';
import { useCountdown } from '@/utils/useCountdown';

export default function UnlockScreen() {
  const c = useColors();
  const L = c.lock;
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
    const attempted = password;
    setError(null);
    setBusy(true);
    try {
      await unlock(attempted);
    } catch (e) {
      if (e instanceof WrongPasswordError) setError('Master password salah');
      else if (e instanceof LockedOutError) setError(null);
      else setError('Gagal membuka brankas');
      // Kosongkan hanya jika belum diketik ulang selama pengecekan berlangsung.
      setPassword((current) => (current === attempted ? '' : current));
      setBusy(false);
      // Kembalikan fokus agar bisa langsung mengetik ulang.
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  // Jeda dimulai pada percobaan salah ke-(FREE_ATTEMPTS + 1).
  const remainingFree = FREE_ATTEMPTS + 1 - failedAttempts;

  return (
    <Screen background={L.bg} gap={14}>
      <View style={styles.top}>
        <View style={styles.emblem}>
          <Icon name="lock" size={40} color={c.accent} />
        </View>
        <Txt size={26} weight={800} color={L.text} center style={styles.title}>
          Gembok terkunci
        </Txt>
        <Txt size={14} color={L.muted} center>
          Data tersimpan terenkripsi di HP ini
        </Txt>
      </View>

      <View style={styles.middle}>
        {biometricEnabled && (
          <>
            <Pressable
              onPress={tryBiometric}
              accessibilityRole="button"
              accessibilityLabel="Buka dengan sidik jari"
              style={({ pressed }) => [styles.fingerprint, { backgroundColor: c.accent, opacity: pressed ? 0.85 : 1 }]}
            >
              <Icon name="fingerprint" size={52} color={c.onAccent} />
            </Pressable>
            <Txt size={15} weight={600} color={L.text} center>
              Sentuh untuk pakai sidik jari
            </Txt>
          </>
        )}
      </View>

      {biometricEnabled && (
        <View style={styles.divider}>
          <View style={[styles.line, { backgroundColor: L.line }]} />
          <Txt size={12} weight={700} color={L.faint} style={styles.dividerText}>
            ATAU MASTER PASSWORD
          </Txt>
          <View style={[styles.line, { backgroundColor: L.line }]} />
        </View>
      )}

      <View style={[styles.field, { backgroundColor: L.field, borderColor: L.line }, lockedOut && styles.dim]}>
        <TextInput
          ref={inputRef}
          value={password}
          onChangeText={setPassword}
          placeholder="Master password"
          placeholderTextColor={L.muted}
          style={[styles.input, { color: L.text, fontFamily: font.medium }]}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          importantForAutofill="no"
          editable={!lockedOut}
          returnKeyType="go"
          submitBehavior="submit"
          onSubmitEditing={submit}
          autoFocus={!biometricEnabled}
          accessibilityLabel="Master password"
        />
        <Pressable
          onPress={submit}
          disabled={!password || busy || lockedOut}
          accessibilityRole="button"
          accessibilityLabel="Buka"
          style={[styles.go, { backgroundColor: c.accent, opacity: !password || busy || lockedOut ? 0.4 : 1 }]}
        >
          <Icon name={busy ? 'loader' : 'arrow-right'} size={20} color={c.onAccent} />
        </Pressable>
      </View>

      {lockedOut ? (
        <Notice tone="error" text={`Terlalu banyak percobaan salah. Coba lagi dalam ${formatSeconds(secondsLeft)}.`} />
      ) : (
        error && <Notice tone="error" text={error} />
      )}
      {!lockedOut && failedAttempts > 0 && remainingFree > 0 && remainingFree <= 2 && (
        <Txt size={13} color={L.muted} center>
          {remainingFree} percobaan lagi sebelum harus menunggu.
        </Txt>
      )}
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
  top: { alignItems: 'center', gap: 6, paddingTop: 56 },
  emblem: {
    width: 88,
    height: 88,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(224,165,38,0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(224,165,38,0.35)',
    marginBottom: 10,
  },
  title: { letterSpacing: -0.4 },
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 16, minHeight: 120 },
  fingerprint: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 0 10px rgba(224,165,38,0.12), 0 0 0 22px rgba(224,165,38,0.06)',
  },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1 },
  dividerText: { letterSpacing: 0.6 },
  field: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 8, borderRadius: radius.md, borderWidth: 1.5 },
  dim: { opacity: 0.5 },
  input: { flex: 1, fontSize: 16, paddingVertical: 0 },
  go: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
