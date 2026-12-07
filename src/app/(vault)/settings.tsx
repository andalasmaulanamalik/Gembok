import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, ToastAndroid, View } from 'react-native';
import { Card } from '@/components/Card';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { SwitchRow } from '@/components/SwitchRow';
import { autoLock } from '@/services/autoLock';
import { biometricVault } from '@/services/biometric';
import { AUTO_LOCK_MINUTE_OPTIONS, BACKGROUND_LOCK_SECOND_OPTIONS } from '@/store/settings';
import { useVault } from '@/store/vault';
import { spacing, useColors } from '@/theme';

const minuteOptions = AUTO_LOCK_MINUTE_OPTIONS.map((m) => ({ value: m, label: `${m} menit` }));
const backgroundOptions = BACKGROUND_LOCK_SECOND_OPTIONS.map((s) => ({
  value: s,
  label: s === 0 ? 'Langsung' : `${s} detik`,
}));

export default function SettingsScreen() {
  const c = useColors();
  const settings = useVault((s) => s.settings);
  const updateSettings = useVault((s) => s.updateSettings);
  const enableBiometric = useVault((s) => s.enableBiometric);
  const disableBiometric = useVault((s) => s.disableBiometric);
  const lastBackupAt = useVault((s) => s.lastBackupAt);

  const [bioAvailable, setBioAvailable] = useState<boolean | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    biometricVault.isAvailable().then(setBioAvailable, () => setBioAvailable(false));
  }, []);

  const toggleBiometric = async (on: boolean) => {
    setError(null);
    setBioBusy(true);
    try {
      if (on) {
        // Prompt sidik jari membuat aplikasi sementara "ke background" — jangan dikunci.
        await autoLock.suppress(() => enableBiometric());
        ToastAndroid.show('Buka dengan sidik jari aktif', ToastAndroid.SHORT);
      } else {
        await disableBiometric();
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      setError(/cancel/i.test(msg) ? null : msg || 'Gagal mengubah pengaturan sidik jari');
    } finally {
      setBioBusy(false);
    }
  };

  return (
    <Screen withHeader>
      <Card title="Buka kunci">
        <SwitchRow
          label="Buka dengan sidik jari"
          description={
            bioAvailable === false
              ? 'Belum tersedia. Daftarkan sidik jari di pengaturan HP terlebih dahulu.'
              : 'Master password tetap diperlukan jika sidik jari gagal atau berubah.'
          }
          value={settings.biometricEnabled}
          onChange={toggleBiometric}
          disabled={bioBusy || (bioAvailable === false && !settings.biometricEnabled)}
        />
        {error && <Notice tone="error" text={error} />}
      </Card>

      <Card title="Kunci otomatis">
        <View style={styles.group}>
          <Text style={[styles.label, { color: c.text }]}>Saat tidak ada aktivitas selama</Text>
          <Segmented
            options={minuteOptions}
            value={settings.autoLockMinutes}
            onChange={(v) => updateSettings({ autoLockMinutes: v })}
            accessibilityLabel="Kunci saat tidak aktif"
          />
        </View>
        <View style={styles.group}>
          <Text style={[styles.label, { color: c.text }]}>Saat keluar dari aplikasi</Text>
          <Segmented
            options={backgroundOptions}
            value={settings.backgroundLockSeconds}
            onChange={(v) => updateSettings({ backgroundLockSeconds: v })}
            accessibilityLabel="Kunci saat keluar aplikasi"
          />
          <Text style={[styles.hint, { color: c.textMuted }]}>
            Pilih 30/60 detik jika sering berpindah ke aplikasi lain untuk menempelkan password.
          </Text>
        </View>
      </Card>

      <Card title="Backup">
        <Text style={[styles.hint, { color: c.textMuted }]}>
          {lastBackupAt
            ? `Backup terakhir: ${new Date(lastBackupAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`
            : 'Belum pernah backup. Data akan hilang jika HP rusak atau aplikasi dihapus.'}
        </Text>
        <Pressable onPress={() => router.push('/backup/export')} accessibilityRole="button" style={styles.link}>
          <Text style={[styles.label, { color: c.text }]}>Ekspor backup</Text>
          <Text style={{ color: c.textMuted, fontSize: 18 }}>›</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/backup/import')} accessibilityRole="button" style={styles.link}>
          <Text style={[styles.label, { color: c.text }]}>Impor backup</Text>
          <Text style={{ color: c.textMuted, fontSize: 18 }}>›</Text>
        </Pressable>
      </Card>

      <Card title="Alat">
        <Pressable onPress={() => router.push('/generator')} accessibilityRole="button" style={styles.link}>
          <Text style={[styles.label, { color: c.text }]}>Generator password</Text>
          <Text style={{ color: c.textMuted, fontSize: 18 }}>›</Text>
        </Pressable>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  label: { fontSize: 16 },
  hint: { fontSize: 13, lineHeight: 18 },
  link: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40 },
});
