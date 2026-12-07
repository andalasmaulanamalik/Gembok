import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { isCancel, pickBackupFile } from '@/backup/files';
import { BackupPasswordError, decryptBackup, parseBackup, type BackupContents, type BackupFile } from '@/backup/format';
import { Button } from '@/components/Button';
import { Group, Row } from '@/components/Group';
import { Notice } from '@/components/Notice';
import { PasswordField } from '@/components/PasswordField';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { Txt } from '@/components/Txt';
import type { ImportMode, ImportResult } from '@/db/entries';
import { useVault } from '@/store/vault';
import { useColors } from '@/theme';

export default function ImportBackupScreen() {
  const c = useColors();
  const localCount = useVault((s) => s.entries.length);
  const importBackup = useVault((s) => s.importBackup);

  const [file, setFile] = useState<{ name: string; backup: BackupFile } | null>(null);
  const [password, setPassword] = useState('');
  const [contents, setContents] = useState<BackupContents | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async () => {
    setError(null);
    try {
      const picked = await pickBackupFile();
      if (!picked) return;
      setFile({ name: picked.name, backup: parseBackup(picked.text) });
      setContents(null);
      setPassword('');
    } catch (e) {
      if (!isCancel(e)) setError(e instanceof Error ? e.message : 'Gagal membaca file');
    }
  };

  const decrypt = async () => {
    if (!file || !password) return;
    setError(null);
    setBusy(true);
    try {
      setContents(await decryptBackup(file.backup, password));
    } catch (e) {
      setError(e instanceof BackupPasswordError ? e.message : e instanceof Error ? e.message : 'Gagal membuka backup');
    } finally {
      setBusy(false);
    }
  };

  const apply = async (mode: ImportMode) => {
    if (!contents) return;
    setBusy(true);
    try {
      setResult(await importBackup(contents, mode));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memulihkan backup');
    } finally {
      setBusy(false);
    }
  };

  const confirmReplace = () =>
    Alert.alert(
      'Timpa semua akun?',
      `${localCount} akun dan semua profil di HP ini akan dihapus dan diganti isi backup (${contents?.entries.length ?? 0} akun). Tidak bisa dibatalkan.`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Timpa', style: 'destructive', onPress: () => void apply('replace') },
      ],
    );

  if (result) {
    return (
      <Screen gap={18}>
        <TopBar title="Impor backup" />
        <Notice
          tone="success"
          title="Backup berhasil dipulihkan."
          text={[
            `${result.added} akun ditambahkan`,
            result.updated ? `${result.updated} akun diperbarui` : null,
            result.skipped ? `${result.skipped} akun dilewati (sudah ada di HP, versi backup tidak lebih baru)` : null,
            result.removed ? `${result.removed} akun lama dihapus` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        />
        <Button title="Selesai" onPress={() => router.dismissTo('/')} />
      </Screen>
    );
  }

  return (
    <Screen gap={18}>
      <TopBar title="Impor backup" />
      <Txt size={15} muted>
        Pulihkan profil dan akun dari file backup Gembok (.gembok), misalnya dari HP lama.
      </Txt>

      <Group title="1. File backup">
        {file ? (
          <Row icon="file-text" title={file.name} subtitle={`Dibuat ${formatDate(file.backup.createdAt)}`} onPress={pick} />
        ) : (
          <Row icon="folder" title="Pilih file backup" subtitle="Dari folder HP atau Google Drive" onPress={pick} />
        )}
      </Group>

      {file && !contents && (
        <View style={styles.block}>
          <Txt size={12} weight={700} color={c.textFaint} style={styles.caps}>
            2. PASSWORD BACKUP
          </Txt>
          <PasswordField
            label="Password backup"
            hideLabel
            placeholder="Password backup"
            value={password}
            onChangeText={setPassword}
            returnKeyType="go"
            onSubmitEditing={decrypt}
            autoFocus
          />
          <Button title="Buka backup" onPress={decrypt} loading={busy} disabled={!password} />
        </View>
      )}

      {contents && (
        <View style={styles.block}>
          <Txt size={12} weight={700} color={c.textFaint} style={styles.caps}>
            3. PULIHKAN
          </Txt>
          <Txt size={15}>
            Backup berisi {contents.entries.length} akun
            {contents.profiles.length ? ` dalam ${contents.profiles.length} profil` : ''}. Di HP ini ada {localCount} akun.
          </Txt>
          <Button title="Gabungkan" onPress={() => apply('merge')} loading={busy} disabled={busy} />
          <Txt size={13} muted>
            Akun dari backup ditambahkan. Jika akun yang sama ada di keduanya, versi yang terakhir diubah yang dipakai.
          </Txt>
          <Button title="Timpa semua akun" variant="danger" onPress={confirmReplace} disabled={busy} />
        </View>
      )}

      {error && <Notice tone="error" text={error} />}
    </Screen>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  caps: { marginLeft: 4, letterSpacing: 0.7 },
});
