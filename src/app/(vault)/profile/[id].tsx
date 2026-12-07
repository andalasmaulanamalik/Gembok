import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileAvatar } from '@/components/Avatar';
import { EntryList } from '@/components/EntryList';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { SearchBar } from '@/components/SearchBar';
import { TopBar } from '@/components/TopBar';
import { Txt } from '@/components/Txt';
import { searchEntries } from '@/db/entries';
import { useVault } from '@/store/vault';
import { radius, useColors } from '@/theme';

/** Halaman satu profil: hanya akun milik profil ini, dan tempat menambah akun baru. */
export default function ProfileScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useVault((s) => s.profiles.find((p) => p.id === id));
  const all = useVault((s) => s.entries);
  const [query, setQuery] = useState('');
  const keyboardHeight = useKeyboardState((k) => (k.isVisible ? k.height : 0));

  const owned = useMemo(() => all.filter((e) => e.profileId === id), [all, id]);
  const visible = useMemo(() => searchEntries(owned, query), [owned, query]);

  if (!profile) {
    return (
      <Screen>
        <TopBar />
        <Txt muted center style={styles.empty}>
          Profil tidak ditemukan.
        </Txt>
      </Screen>
    );
  }

  return (
    <View style={styles.flex}>
      <Screen>
        <TopBar
          right={
            <IconButton
              icon="more-horizontal"
              label="Kelola profil"
              onPress={() => router.push({ pathname: '/profile/edit', params: { id: profile.id } })}
            />
          }
        />
        <View style={styles.hero}>
          <ProfileAvatar name={profile.name} color={profile.color} size={60} />
          <View style={styles.flex}>
            <Txt size={26} weight={800} numberOfLines={1} style={styles.title}>
              {profile.name}
            </Txt>
            <Txt size={14} muted>
              {owned.length} akun
            </Txt>
          </View>
        </View>

        {owned.length > 0 && <SearchBar value={query} onChange={setQuery} placeholder={`Cari akun ${profile.name}…`} />}

        {owned.length === 0 ? (
          <View style={[styles.emptyCard, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Icon name="key" size={26} color={c.textFaint} />
            <Txt weight={700} center>
              Belum ada akun
            </Txt>
            <Txt size={14} muted center>
              Ketuk “Tambah akun” untuk menyimpan akun pertama milik {profile.name}.
            </Txt>
          </View>
        ) : visible.length === 0 ? (
          <Txt muted center style={styles.empty}>
            Tidak ada akun yang cocok dengan “{query.trim()}”.
          </Txt>
        ) : (
          <EntryList entries={visible} />
        )}
        {/* Ruang agar item terakhir tidak tertutup tombol "Tambah akun". */}
        <View style={styles.fabSpace} />
      </Screen>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/entry/edit', params: { profileId: profile.id } })}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: c.primary === c.accent ? c.accent : c.primary,
            bottom: (keyboardHeight || insets.bottom) + 24,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Icon name="plus" size={20} color={c.primary === c.accent ? c.onAccent : c.accent} />
        <Txt size={15} weight={700} color={c.onPrimary}>
          Tambah akun
        </Txt>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  title: { letterSpacing: -0.4, lineHeight: 32 },
  empty: { marginTop: 40 },
  emptyCard: { alignItems: 'center', gap: 8, padding: 28, borderRadius: radius.xl, borderWidth: 1, borderStyle: 'dashed' },
  fabSpace: { height: 72 },
  fab: {
    position: 'absolute',
    right: 20,
    height: 56,
    paddingLeft: 18,
    paddingRight: 22,
    borderRadius: radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    boxShadow: '0 10px 24px rgba(15, 27, 45, 0.25)',
  },
});
