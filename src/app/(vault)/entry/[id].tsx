import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, ToastAndroid, View } from 'react-native';
import { Button } from '@/components/Button';
import { HeaderButton } from '@/components/HeaderButton';
import { Screen } from '@/components/Screen';
import { clipboardGuard } from '@/services/clipboard';
import { DEFAULT_CLEAR_AFTER_MS } from '@/services/clipboardGuard';
import { useVault } from '@/store/vault';
import { radius, spacing, useColors } from '@/theme';

const CLEAR_SECONDS = DEFAULT_CLEAR_AFTER_MS / 1000;

export default function EntryDetailScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = useVault((s) => s.entries.find((e) => e.id === id));
  const deleteEntry = useVault((s) => s.deleteEntry);
  const [showPassword, setShowPassword] = useState(false);

  // Sembunyikan lagi password saat meninggalkan layar ini.
  useFocusEffect(useCallback(() => () => setShowPassword(false), []));

  if (!entry) {
    return (
      <Screen centered withHeader>
        <Text style={{ color: c.textMuted, textAlign: 'center' }}>Akun tidak ditemukan.</Text>
      </Screen>
    );
  }

  const copy = async (label: string, value: string, sensitive: boolean) => {
    try {
      await clipboardGuard.copy(value, { sensitive });
      ToastAndroid.show(`${label} disalin · dihapus dalam ${CLEAR_SECONDS} detik`, ToastAndroid.SHORT);
    } catch {
      ToastAndroid.show('Gagal menyalin', ToastAndroid.SHORT);
    }
  };

  const openUrl = () => {
    const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(entry.url) ? entry.url : `https://${entry.url}`;
    if (!/^https?:\/\//i.test(url)) return ToastAndroid.show('Hanya URL http/https yang bisa dibuka', ToastAndroid.SHORT);
    Linking.openURL(url).catch(() => ToastAndroid.show('Tidak bisa membuka URL', ToastAndroid.SHORT));
  };

  const confirmDelete = () => {
    Alert.alert('Hapus akun?', `“${entry.title}” akan dihapus permanen dan tidak bisa dikembalikan.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteEntry(entry.id);
            router.back();
          } catch {
            ToastAndroid.show('Gagal menghapus', ToastAndroid.SHORT);
          }
        },
      },
    ]);
  };

  return (
    <Screen withHeader>
      <Stack.Screen
        options={{
          title: entry.title,
          headerRight: () => (
            <HeaderButton
              title="Edit"
              onPress={() => router.push({ pathname: '/entry/edit', params: { id: entry.id } })}
            />
          ),
        }}
      />

      <Field label="Username / email" empty={!entry.username}>
        <Text style={[styles.value, { color: c.text }]} selectable>
          {entry.username}
        </Text>
        <Action title="Salin" onPress={() => copy('Username', entry.username, false)} />
      </Field>

      <Field label="Password" empty={!entry.password}>
        <Text style={[styles.value, styles.mono, { color: c.text }]}>
          {showPassword ? entry.password : '•'.repeat(Math.min(Math.max(entry.password.length, 8), 16))}
        </Text>
        <Action
          title={showPassword ? 'Sembunyikan' : 'Lihat'}
          onPress={() => setShowPassword((v) => !v)}
          accessibilityLabel={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
        />
        <Action title="Salin" onPress={() => copy('Password', entry.password, true)} />
      </Field>

      <Field label="URL" empty={!entry.url}>
        <Text style={[styles.value, { color: c.text }]} numberOfLines={2}>
          {entry.url}
        </Text>
        <Action title="Buka" onPress={openUrl} />
      </Field>

      <Field label="Catatan" empty={!entry.notes}>
        <Text style={[styles.value, { color: c.text }]} selectable>
          {entry.notes}
        </Text>
      </Field>

      <Text style={[styles.meta, { color: c.textMuted }]}>
        Diperbarui {formatDate(entry.updatedAt)} · Dibuat {formatDate(entry.createdAt)}
      </Text>

      <View style={styles.spacer} />
      <Button title="Hapus akun" variant="danger" onPress={confirmDelete} />
    </Screen>
  );
}

function Field({ label, empty, children }: { label: string; empty?: boolean; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.field, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={[styles.label, { color: c.textMuted }]}>{label}</Text>
      {empty ? (
        <Text style={[styles.value, { color: c.textMuted }]}>—</Text>
      ) : (
        <View style={styles.fieldRow}>{children}</View>
      )}
    </View>
  );
}

function Action({ title, onPress, accessibilityLabel }: { title: string; onPress: () => void; accessibilityLabel?: string }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title}>
      <Text style={[styles.action, { color: c.primary }]}>{title}</Text>
    </Pressable>
  );
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

const styles = StyleSheet.create({
  field: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius, padding: spacing.md, gap: spacing.xs },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  label: { fontSize: 13, fontWeight: '500' },
  value: { flex: 1, fontSize: 16, lineHeight: 22 },
  mono: { fontFamily: 'monospace', letterSpacing: 1 },
  action: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 13, textAlign: 'center' },
  spacer: { flexGrow: 1 },
});
