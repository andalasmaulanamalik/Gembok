import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ToastAndroid, View } from 'react-native';
import { Group, Row } from '@/components/Group';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { Toggle } from '@/components/Toggle';
import { TopBar } from '@/components/TopBar';
import { Txt } from '@/components/Txt';
import { autoLock } from '@/services/autoLock';
import { biometricVault } from '@/services/biometric';
import { AUTO_LOCK_MINUTE_OPTIONS, BACKGROUND_LOCK_SECOND_OPTIONS } from '@/store/settings';
import { useVault } from '@/store/vault';
import { useColors } from '@/theme';
import { relativeDays } from '@/utils/relativeDays';

const minuteLabel = (m: number) => `${m} menit`;
const backgroundLabel = (s: number) => (s === 0 ? 'Langsung' : `${s} detik`);

export default function SettingsScreen() {
  const c = useColors();
  const settings = useVault((s) => s.settings);
  const profileCount = useVault((s) => s.profiles.length);
  const lastBackupAt = useVault((s) => s.lastBackupAt);
  const updateSettings = useVault((s) => s.updateSettings);
  const enableBiometric = useVault((s) => s.enableBiometric);
  const disableBiometric = useVault((s) => s.disableBiometric);

  const [bioAvailable, setBioAvailable] = useState<boolean | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'idle' | 'background' | null>(null);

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

  const optionRows = <T extends number>(options: readonly T[], current: T, label: (v: T) => string, pick: (v: T) => void) => (
    <Group>
      {options.map((v) => (
        <Row
          key={v}
          title={label(v)}
          chevron={false}
          right={v === current ? <Icon name="check" size={20} color={c.success} /> : undefined}
          onPress={() => {
            pick(v);
            setSheet(null);
          }}
        />
      ))}
    </Group>
  );

  return (
    <Screen gap={20}>
      <TopBar title="Pengaturan" />

      <View>
        <Group title="Keamanan">
          <Row
            icon="lock"
            tint={{ bg: c.accentSoft, fg: c.accentText }}
            title="Buka dengan sidik jari"
            subtitle={bioAvailable === false && !settings.biometricEnabled ? 'Daftarkan sidik jari di pengaturan HP dulu' : undefined}
            right={
              <Toggle
                value={settings.biometricEnabled}
                onChange={toggleBiometric}
                label="Buka dengan sidik jari"
                disabled={bioBusy || (bioAvailable === false && !settings.biometricEnabled)}
              />
            }
          />
          <Row icon="clock" title="Kunci saat tidak aktif" value={minuteLabel(settings.autoLockMinutes)} onPress={() => setSheet('idle')} />
          <Row
            icon="log-out"
            title="Kunci saat keluar"
            value={backgroundLabel(settings.backgroundLockSeconds)}
            onPress={() => setSheet('background')}
          />
        </Group>
        {error && (
          <View style={{ marginTop: 10 }}>
            <Notice tone="error" text={error} />
          </View>
        )}
      </View>

      <Group title="Data">
        <Row
          icon="download"
          tint={{ bg: c.successSoft, fg: c.successText }}
          title="Ekspor backup"
          subtitle={lastBackupAt ? `Terakhir ${relativeDays(lastBackupAt)}` : 'Belum pernah backup'}
          onPress={() => router.push('/backup/export')}
        />
        <Row icon="upload" tint={{ bg: c.successSoft, fg: c.successText }} title="Impor backup" onPress={() => router.push('/backup/import')} />
      </Group>

      <Group title="Alat">
        <Row icon="zap" tint={{ bg: c.accentSoft, fg: c.accentText }} title="Generator password" onPress={() => router.push('/generator')} />
        <Row icon="users" title="Kelola profil" value={String(profileCount)} onPress={() => router.dismissTo('/')} />
      </Group>

      <View style={{ flexGrow: 1 }} />
      <Txt size={12.5} color={c.textFaint} center>
        Gembok 0.1.0 · Data hanya tersimpan di HP ini
      </Txt>

      <Sheet visible={sheet === 'idle'} onClose={() => setSheet(null)} title="Kunci saat tidak aktif">
        {optionRows(AUTO_LOCK_MINUTE_OPTIONS, settings.autoLockMinutes as (typeof AUTO_LOCK_MINUTE_OPTIONS)[number], minuteLabel, (v) =>
          updateSettings({ autoLockMinutes: v }),
        )}
      </Sheet>
      <Sheet visible={sheet === 'background'} onClose={() => setSheet(null)} title="Kunci saat keluar aplikasi">
        {optionRows(
          BACKGROUND_LOCK_SECOND_OPTIONS,
          settings.backgroundLockSeconds as (typeof BACKGROUND_LOCK_SECOND_OPTIONS)[number],
          backgroundLabel,
          (v) => updateSettings({ backgroundLockSeconds: v }),
        )}
        <Txt size={13} muted>
          Pilih 30/60 detik jika sering berpindah ke aplikasi lain untuk menempelkan password.
        </Txt>
      </Sheet>
    </Screen>
  );
}
