import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, ToastAndroid } from 'react-native';
import { backupFileName, createBackup } from '@/backup/format';
import { isCancel, saveBackupToFolder, shareBackup } from '@/backup/files';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PasswordInput } from '@/components/PasswordInput';
import { Screen } from '@/components/Screen';
import { useVault } from '@/store/vault';
import { useColors } from '@/theme';
import { validateNewMasterPassword } from '@/utils/passwordPolicy';

type Target = 'folder' | 'share';

export default function ExportBackupScreen() {
  const c = useColors();
  const entries = useVault((s) => s.entries);
  const markBackupDone = useVault((s) => s.markBackupDone);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState<Target | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (target: Target) => {
    const problem = validateNewMasterPassword(password, confirm)?.replace('Master password', 'Password backup');
    if (problem) return setError(problem);
    setError(null);
    setBusy(target);
    try {
      const content = await createBackup(entries, password);
      const name = backupFileName();
      if (target === 'folder') await saveBackupToFolder(name, content);
      else await shareBackup(name, content);
      await markBackupDone();
      ToastAndroid.show(`Backup ${entries.length} akun berhasil dibuat`, ToastAndroid.LONG);
      router.back();
    } catch (e) {
      if (!isCancel(e)) setError(e instanceof Error ? e.message : 'Gagal membuat backup');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen withHeader>
      <Text style={[styles.body, { color: c.textMuted }]}>
        Semua {entries.length} akun akan disimpan dalam satu file terenkripsi. File ini aman disimpan di Google Drive
        atau dikirim ke diri sendiri, dan bisa dipulihkan di HP lain.
      </Text>

      <PasswordInput label="Password backup" placeholder="Minimal 8 karakter" value={password} onChangeText={setPassword} />
      <PasswordInput label="Ulangi password backup" value={confirm} onChangeText={setConfirm} />

      <Notice
        tone="warning"
        text="Ingat password ini. Tanpa password backup, file tidak bisa dibuka oleh siapa pun. Boleh sama dengan master password."
      />
      {error && <Notice tone="error" text={error} />}

      <Button title="Simpan ke folder…" onPress={() => run('folder')} loading={busy === 'folder'} disabled={busy !== null} />
      <Text style={[styles.hint, { color: c.textMuted }]}>
        Android tidak mengizinkan folder Download utama. Pilih atau buat folder di dalamnya, misalnya Download/Gembok.
      </Text>
      <Button
        title="Bagikan (Drive, WhatsApp, …)"
        variant="secondary"
        onPress={() => run('share')}
        loading={busy === 'share'}
        disabled={busy !== null}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 15, lineHeight: 22 },
  hint: { fontSize: 13, lineHeight: 18 },
});
