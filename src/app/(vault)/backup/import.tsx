import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { isCancel, pickBackupFile } from '@/backup/files';
import { BackupPasswordError, decryptBackup, parseBackup, type BackupFile } from '@/backup/format';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Notice } from '@/components/Notice';
import { PasswordInput } from '@/components/PasswordInput';
import { Screen } from '@/components/Screen';
import type { Entry, ImportMode, ImportResult } from '@/db/entries';
import { useVault } from '@/store/vault';
import { useColors } from '@/theme';

export default function ImportBackupScreen() {
  const c = useColors();
  const localCount = useVault((s) => s.entries.length);
  const importEntries = useVault((s) => s.importEntries);

  const [file, setFile] = useState<{ name: string; backup: BackupFile } | null>(null);
  const [password, setPassword] = useState('');
  const [items, setItems] = useState<Entry[] | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async () => {
    setError(null);
    try {
      const picked = await pickBackupFile();
      if (!picked) return;
      setFile({ name: picked.name, backup: parseBackup(picked.text) });
      setItems(null);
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
      setItems(await decryptBackup(file.backup, password));
    } catch (e) {
      setError(e instanceof BackupPasswordError ? e.message : e instanceof Error ? e.message : 'Gagal membuka backup');
    } finally {
      setBusy(false);
    }
  };

  const apply = async (mode: ImportMode) => {
    if (!items) return;
    setBusy(true);
    try {
      setResult(await importEntries(items, mode));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memulihkan backup');
    } finally {
      setBusy(false);
    }
  };

  const confirmReplace = () =>
    Alert.alert(
      'Timpa semua akun?',
      `${localCount} akun di HP ini akan dihapus dan diganti ${items?.length ?? 0} akun dari backup. Tidak bisa dibatalkan.`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Timpa', style: 'destructive', onPress: () => void apply('replace') },
      ],
    );

  if (result) {
    return (
      <Screen withHeader>
        <Notice
          tone="warning"
          text={[
            'Backup berhasil dipulihkan.',
            `${result.added} akun ditambahkan`,
            result.updated ? `${result.updated} akun diperbarui` : null,
            result.skipped ? `${result.skipped} akun dilewati (sudah ada di HP, versi backup tidak lebih baru)` : null,
            result.removed ? `${result.removed} akun lama dihapus` : null,
          ]
            .filter(Boolean)
            .join('\n• ')}
        />
        <Button title="Selesai" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen withHeader>
      <Text style={[styles.body, { color: c.textMuted }]}>
        Pulihkan akun dari file backup Gembok (.gembok), misalnya dari HP lama.
      </Text>

      <Card title="1. File backup">
        {file ? (
          <Text style={[styles.body, { color: c.text }]}>
            {file.name}
            {'\n'}
            <Text style={{ color: c.textMuted }}>Dibuat {formatDate(file.backup.createdAt)}</Text>
          </Text>
        ) : (
          <Text style={[styles.body, { color: c.textMuted }]}>Belum ada file dipilih.</Text>
        )}
        <Button title={file ? 'Pilih file lain' : 'Pilih file backup'} variant="secondary" onPress={pick} disabled={busy} />
      </Card>

      {file && !items && (
        <Card title="2. Password backup">
          <PasswordInput
            label="Password backup"
            value={password}
            onChangeText={setPassword}
            returnKeyType="go"
            onSubmitEditing={decrypt}
            autoFocus
          />
          <Button title="Buka backup" onPress={decrypt} loading={busy} disabled={!password} />
        </Card>
      )}

      {items && (
        <Card title="3. Pulihkan">
          <Text style={[styles.body, { color: c.text }]}>
            Backup berisi {items.length} akun. Di HP ini ada {localCount} akun.
          </Text>
          <Button title="Gabungkan" onPress={() => apply('merge')} loading={busy} disabled={busy} />
          <Text style={[styles.hint, { color: c.textMuted }]}>
            Akun dari backup ditambahkan. Jika akun yang sama ada di keduanya, versi yang terakhir diubah yang dipakai.
          </Text>
          <Button title="Timpa semua akun" variant="danger" onPress={confirmReplace} disabled={busy} />
        </Card>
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
  body: { fontSize: 15, lineHeight: 22 },
  hint: { fontSize: 13, lineHeight: 18 },
});
