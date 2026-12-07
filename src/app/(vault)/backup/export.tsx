import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, ToastAndroid, View } from 'react-native';
import { isCancel, saveBackupToFolder, shareBackup } from '@/backup/files';
import { backupFileName, createBackup } from '@/backup/format';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { PasswordField } from '@/components/PasswordField';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { Txt } from '@/components/Txt';
import { useVault } from '@/store/vault';
import { radius, useColors } from '@/theme';
import { validateNewMasterPassword } from '@/utils/passwordPolicy';

type Target = 'folder' | 'share';

function Step({ n, title }: { n: number; title: string }) {
  const c = useColors();
  return (
    <View style={styles.stepRow}>
      <View style={[styles.step, { backgroundColor: c.primary === c.accent ? c.accent : c.primary }]}>
        <Txt size={12} weight={800} color={c.primary === c.accent ? c.onAccent : c.accent}>
          {n}
        </Txt>
      </View>
      <Txt size={15} weight={800}>
        {title}
      </Txt>
    </View>
  );
}

export default function ExportBackupScreen() {
  const c = useColors();
  const entries = useVault((s) => s.entries);
  const profiles = useVault((s) => s.profiles);
  const markBackupDone = useVault((s) => s.markBackupDone);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [target, setTarget] = useState<Target>('folder');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = backupFileName();
  const card = c.primary === c.accent ? c.surface : c.primary;

  const run = async () => {
    const problem = validateNewMasterPassword(password, confirm)?.replace('Master password', 'Password backup');
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);
    try {
      const content = await createBackup({ profiles, entries }, password);
      if (target === 'folder') await saveBackupToFolder(name, content);
      else await shareBackup(name, content);
      await markBackupDone();
      ToastAndroid.show(`Backup ${entries.length} akun berhasil dibuat`, ToastAndroid.LONG);
      router.back();
    } catch (e) {
      if (!isCancel(e)) setError(e instanceof Error ? e.message : 'Gagal membuat backup');
    } finally {
      setBusy(false);
    }
  };

  const option = (key: Target, title: string, subtitle: string) => {
    const on = target === key;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        onPress={() => setTarget(key)}
        style={[
          styles.opt,
          { backgroundColor: c.surface, borderColor: on ? c.primary : c.border },
          on && { boxShadow: `0 0 0 4px ${c.focusRing}` },
        ]}
      >
        <View style={[styles.radio, { borderColor: on ? c.primary : c.chevron, borderWidth: on ? 6 : 2 }]} />
        <View style={styles.flex}>
          <Txt size={14.5} weight={700}>
            {title}
          </Txt>
          <Txt size={12.5} muted>
            {subtitle}
          </Txt>
        </View>
      </Pressable>
    );
  };

  return (
    <Screen gap={18}>
      <TopBar title="Ekspor backup" />

      <View style={[styles.summary, { backgroundColor: card, borderColor: c.primary === c.accent ? c.border : card }]}>
        <View style={styles.fileIcon}>
          <Icon name="file-text" size={24} color={c.accent} />
        </View>
        <View style={styles.flex}>
          <Txt size={14} weight={700} color={c.primary === c.accent ? c.text : '#FFFFFF'} numberOfLines={1}>
            {name}
          </Txt>
          <Txt size={12.5} color={c.lock.muted}>
            {entries.length} akun · {profiles.length} profil · terenkripsi
          </Txt>
        </View>
      </View>

      <Step n={1} title="Password backup" />
      <PasswordField label="Password backup" hideLabel placeholder="Password backup (min. 8 karakter)" value={password} onChangeText={setPassword} />
      <PasswordField label="Ulangi password backup" hideLabel placeholder="Ulangi password backup" value={confirm} onChangeText={setConfirm} />
      <Txt size={12.5} color={c.accentText}>
        Tanpa password ini, file backup tidak bisa dibuka siapa pun. Boleh sama dengan master password.
      </Txt>

      <Step n={2} title="Simpan ke" />
      <View style={styles.opts} accessibilityRole="radiogroup">
        {option('folder', 'Folder di HP', 'Pilih atau buat folder, misalnya Download/Gembok')}
        {option('share', 'Bagikan', 'Google Drive, WhatsApp ke diri sendiri, email')}
      </View>

      {error && <Notice tone="error" text={error} />}
      <View style={styles.spacer} />
      <Button title="Buat backup" icon="download" onPress={run} loading={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.xl, borderWidth: 1 },
  fileIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(224,165,38,0.15)', alignItems: 'center', justifyContent: 'center' },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  step: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  opts: { gap: 10 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1.5 },
  radio: { width: 20, height: 20, borderRadius: 10 },
  spacer: { flexGrow: 1 },
});
