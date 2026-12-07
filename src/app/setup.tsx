import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { PasswordField } from '@/components/PasswordField';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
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

  const matches = confirm.length > 0 && confirm === password;

  const submit = async () => {
    const problem = validateNewMasterPassword(password, confirm);
    if (problem) return setError(problem);
    if (!understood) return setError('Centang pernyataan di atas untuk melanjutkan');
    setError(null);
    setBusy(true);
    try {
      await setup(password, confirm);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal membuat brankas');
      setBusy(false);
    }
  };

  return (
    <Screen gap={20}>
      <View style={[styles.emblem, { backgroundColor: c.primary === c.accent ? c.surface : c.primary }]}>
        <Icon name="lock" size={30} color={c.accent} />
      </View>
      <View style={styles.intro}>
        <Txt size={28} weight={800} style={styles.title}>
          Amankan semua akunmu
        </Txt>
        <Txt size={15} muted>
          Satu master password untuk membuka Gembok. Semua data dienkripsi dan hanya tersimpan di HP ini.
        </Txt>
      </View>

      <View style={styles.group}>
        <PasswordField
          label="Master password"
          placeholder={`Minimal ${MIN_MASTER_PASSWORD_LENGTH} karakter`}
          value={password}
          onChangeText={setPassword}
          editable={!busy}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => confirmRef.current?.focus()}
          showStrength
          autoFocus
        />
      </View>
      <Field
        ref={confirmRef}
        label="Ulangi master password"
        value={confirm}
        onChangeText={setConfirm}
        editable={!busy}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="done"
        onSubmitEditing={submit}
        right={
          matches ? (
            <View style={styles.check} accessibilityLabel="Password cocok">
              <Icon name="check" size={20} color={c.success} />
            </View>
          ) : undefined
        }
      />

      <Notice
        tone="warning"
        title="Tidak bisa dipulihkan."
        text="Master password tidak disimpan di mana pun. Catat di tempat fisik yang aman."
      />
      <Checkbox checked={understood} onChange={setUnderstood} label="Saya paham: lupa master password berarti semua data hilang." />

      {error && <Notice tone="error" text={error} />}

      <View style={styles.spacer} />
      <Button title="Buat brankas" onPress={submit} loading={busy} />
      {busy && (
        <Txt size={13} muted center>
          Mengamankan kunci… ini bisa memakan beberapa detik.
        </Txt>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  emblem: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  intro: { gap: 8 },
  title: { letterSpacing: -0.5, lineHeight: 34 },
  group: { gap: 6 },
  check: { width: 40, alignItems: 'center' },
  spacer: { flexGrow: 1 },
});
