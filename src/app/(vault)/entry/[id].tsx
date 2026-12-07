import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, ToastAndroid, View } from 'react-native';
import { ProfileAvatar, ServiceAvatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Group, Row } from '@/components/Group';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { Txt } from '@/components/Txt';
import type { ExtraField } from '@/db/entries';
import { clipboardGuard } from '@/services/clipboard';
import { DEFAULT_CLEAR_AFTER_MS } from '@/services/clipboardGuard';
import { useVault } from '@/store/vault';
import { PROFILE_PALETTE, radius, useColors } from '@/theme';
import { passwordStrength } from '@/utils/passwordStrength';

const CLEAR_SECONDS = DEFAULT_CLEAR_AFTER_MS / 1000;
const mask = (s: string) => '•'.repeat(Math.min(Math.max(s.length, 8), 16));

async function copy(label: string, value: string, sensitive: boolean) {
  try {
    await clipboardGuard.copy(value, { sensitive });
    ToastAndroid.show(`${label} disalin · dihapus dalam ${CLEAR_SECONDS} detik`, ToastAndroid.SHORT);
  } catch {
    ToastAndroid.show('Gagal menyalin', ToastAndroid.SHORT);
  }
}

export default function EntryDetailScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = useVault((s) => s.entries.find((e) => e.id === id));
  const profile = useVault((s) => s.profiles.find((p) => p.id === entry?.profileId));
  const deleteEntry = useVault((s) => s.deleteEntry);
  const [showPassword, setShowPassword] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  // Sembunyikan lagi semua yang rahasia saat meninggalkan layar ini.
  useFocusEffect(
    useCallback(
      () => () => {
        setShowPassword(false);
        setRevealed({});
      },
      [],
    ),
  );

  if (!entry) {
    return (
      <Screen>
        <TopBar />
        <Txt muted center style={styles.missing}>
          Akun tidak ditemukan.
        </Txt>
      </Screen>
    );
  }

  const strength = entry.password ? passwordStrength(entry.password) : null;
  const strong = strength && strength.score >= 3;
  // Kartu password: biru tua di tema terang, permukaan gelap di tema gelap.
  const card = c.primary === c.accent ? { bg: c.surface, border: c.border } : { bg: c.primary, border: c.primary };

  const openUrl = () => {
    const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(entry.url) ? entry.url : `https://${entry.url}`;
    if (!/^https?:\/\//i.test(url)) return ToastAndroid.show('Hanya alamat http/https yang bisa dibuka', ToastAndroid.SHORT);
    Linking.openURL(url).catch(() => ToastAndroid.show('Tidak bisa membuka situs', ToastAndroid.SHORT));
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

  const extraRow = (x: ExtraField) => {
    const shown = !x.secret || revealed[x.id];
    return (
      <Row
        key={x.id}
        title={shown ? x.value || '—' : mask(x.value)}
        subtitle={x.label}
        right={
          <View style={styles.actions}>
            {x.secret && (
              <IconButton
                icon={shown ? 'eye-off' : 'eye'}
                label={shown ? `Sembunyikan ${x.label}` : `Tampilkan ${x.label}`}
                variant="ghost"
                size={40}
                color={c.textMuted}
                onPress={() => setRevealed((r) => ({ ...r, [x.id]: !r[x.id] }))}
              />
            )}
            {!!x.value && (
              <IconButton icon="copy" label={`Salin ${x.label}`} variant="ghost" size={40} color={c.text} onPress={() => copy(x.label, x.value, x.secret)} />
            )}
          </View>
        }
      />
    );
  };

  return (
    <Screen gap={18}>
      <TopBar
        right={
          <IconButton icon="edit-2" label="Edit akun" onPress={() => router.push({ pathname: '/entry/edit', params: { id: entry.id } })} />
        }
      />

      <View style={styles.hero}>
        <ServiceAvatar title={entry.title} size={56} />
        <View style={styles.flex}>
          <Txt size={24} weight={800} numberOfLines={2} style={styles.title}>
            {entry.title}
          </Txt>
          {profile && (
            <Pressable
              onPress={() => router.push({ pathname: '/profile/[id]', params: { id: profile.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Profil ${profile.name}`}
              style={[styles.chip, { backgroundColor: PROFILE_PALETTE[profile.color].bg }]}
            >
              <ProfileAvatar name={profile.name} color={profile.color} size={20} />
              <Txt size={12.5} weight={700} color={PROFILE_PALETTE[profile.color].fg}>
                {profile.name}
              </Txt>
            </Pressable>
          )}
        </View>
      </View>

      <View style={[styles.passCard, { backgroundColor: card.bg, borderColor: card.border }]}>
        <View style={styles.passHead}>
          <Txt size={12} weight={700} color={c.lock.muted} style={styles.caps}>
            PASSWORD
          </Txt>
          {strength && (
            <View style={[styles.badge, { backgroundColor: strong ? 'rgba(46,179,116,0.18)' : 'rgba(224,165,38,0.18)' }]}>
              <View style={[styles.dot, { backgroundColor: strong ? '#7CE0AE' : '#F2C66B' }]} />
              <Txt size={12} weight={700} color={strong ? '#7CE0AE' : '#F2C66B'}>
                {strength.label}
              </Txt>
            </View>
          )}
        </View>
        <Txt size={20} mono color="#FFFFFF" selectable={showPassword} style={styles.passText}>
          {entry.password ? (showPassword ? entry.password : mask(entry.password)) : '—'}
        </Txt>
        {!!entry.password && (
          <View style={styles.passButtons}>
            <View style={styles.flex}>
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                style={[styles.ghostBtn, { borderColor: 'rgba(255,255,255,0.18)' }]}
              >
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={18} color="#FFFFFF" />
                <Txt size={14} weight={700} color="#FFFFFF">
                  {showPassword ? 'Sembunyikan' : 'Lihat'}
                </Txt>
              </Pressable>
            </View>
            <View style={styles.flex}>
              <Pressable
                onPress={() => copy('Password', entry.password, true)}
                accessibilityRole="button"
                accessibilityLabel="Salin password"
                style={[styles.ghostBtn, { backgroundColor: c.accent, borderColor: c.accent }]}
              >
                <Icon name="copy" size={18} color={c.onAccent} />
                <Txt size={14} weight={800} color={c.onAccent}>
                  Salin
                </Txt>
              </Pressable>
            </View>
          </View>
        )}
      </View>

      <Group>
        {!!entry.username && (
          <Row
            title={entry.username}
            subtitle="Username / email"
            right={<IconButton icon="copy" label="Salin username" variant="ghost" size={40} color={c.text} onPress={() => copy('Username', entry.username, false)} />}
          />
        )}
        {entry.extras.map(extraRow)}
        {!!entry.url && (
          <Row
            title={entry.url}
            subtitle="Situs"
            right={<IconButton icon="external-link" label="Buka situs" variant="ghost" size={40} color={c.text} onPress={openUrl} />}
          />
        )}
        {!!entry.notes && (
          <View style={styles.notes}>
            <Txt size={13} muted>
              Catatan
            </Txt>
            <Txt size={15} selectable>
              {entry.notes}
            </Txt>
          </View>
        )}
        {!entry.username && !entry.url && !entry.notes && entry.extras.length === 0 && (
          <View style={styles.notes}>
            <Txt size={14} muted>
              Tidak ada info lain. Ketuk ikon edit untuk menambahkan username, nomor telepon, atau catatan.
            </Txt>
          </View>
        )}
      </Group>

      <Txt size={12.5} color={c.textFaint} center>
        Diubah {formatDate(entry.updatedAt)} · Dibuat {formatDate(entry.createdAt)}
      </Txt>

      <View style={styles.spacer} />
      <Button title="Hapus akun" icon="trash-2" variant="danger" onPress={confirmDelete} />
    </Screen>
  );
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  missing: { marginTop: 40 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  title: { letterSpacing: -0.3, lineHeight: 30 },
  chip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, paddingVertical: 3, paddingLeft: 4, paddingRight: 10, borderRadius: 999 },
  passCard: { borderRadius: radius.xxl, borderWidth: 1, padding: 18, gap: 14 },
  passHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  caps: { letterSpacing: 0.6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  passText: { letterSpacing: 2 },
  passButtons: { flexDirection: 'row', gap: 10 },
  ghostBtn: { height: 46, borderRadius: radius.md, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  notes: { padding: 14, gap: 4 },
  spacer: { flexGrow: 1 },
});
