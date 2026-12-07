import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HeaderButton } from '@/components/HeaderButton';
import { searchEntries, type Entry } from '@/db/entries';
import { clipboardGuard } from '@/services/clipboard';
import { useVault } from '@/store/vault';
import { radius, spacing, useColors } from '@/theme';

export default function VaultHome() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const entries = useVault((s) => s.entries);
  const lock = useVault((s) => s.lock);
  const [query, setQuery] = useState('');

  // Tinggi keyboard (0 jika tertutup): tombol + dan item terakhir diletakkan di atasnya.
  const keyboardHeight = useKeyboardState((k) => (k.isVisible ? k.height : 0));
  const bottomSpace = keyboardHeight > 0 ? keyboardHeight : insets.bottom;

  const visible = useMemo(() => searchEntries(entries, query), [entries, query]);

  return (
    <View style={styles.flex}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.headerActions}>
              <HeaderButton title="Pengaturan" onPress={() => router.push('/settings')} />
              <HeaderButton
                title="Kunci"
                onPress={() => {
                  // Kunci manual: bersihkan juga password yang mungkin masih di clipboard.
                  void clipboardGuard.clearNow();
                  lock();
                }}
              />
            </View>
          ),
        }}
      />

      <View style={styles.searchWrap}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={`Cari di ${entries.length} akun…`}
          placeholderTextColor={c.textMuted}
          style={[styles.search, { backgroundColor: c.surface, borderColor: c.border, color: c.text }]}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
          accessibilityLabel="Cari akun"
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: bottomSpace + 96 }]}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderItem={({ item }) => <EntryRow entry={item} />}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: c.textMuted }]}>
            {entries.length === 0
              ? 'Belum ada akun.\nKetuk + untuk menambahkan.'
              : `Tidak ada akun yang cocok dengan “${query.trim()}”.`}
          </Text>
        }
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tambah akun"
        onPress={() => router.push('/entry/edit')}
        style={({ pressed }) => [
          styles.fab,
          { backgroundColor: c.primary, bottom: bottomSpace + 24, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Text style={[styles.fabText, { color: c.onPrimary }]}>+</Text>
      </Pressable>
    </View>
  );
}

function EntryRow({ entry }: { entry: Entry }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/entry/[id]', params: { id: entry.id } })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={[styles.avatar, { backgroundColor: c.background }]}>
        <Text style={[styles.avatarText, { color: c.primary }]}>{entry.title.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.flex}>
        <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
          {entry.title}
        </Text>
        {!!entry.username && (
          <Text style={[styles.subtitle, { color: c.textMuted }]} numberOfLines={1}>
            {entry.username}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerActions: { flexDirection: 'row', gap: spacing.md },
  searchWrap: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  search: { minHeight: 46, borderWidth: 1, borderRadius: radius, paddingHorizontal: spacing.md, fontSize: 16 },
  list: { paddingHorizontal: spacing.md, paddingTop: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius,
    borderWidth: StyleSheet.hairlineWidth,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: '700' },
  title: { fontSize: 16, fontWeight: '600' },
  subtitle: { fontSize: 14, marginTop: 2 },
  empty: { textAlign: 'center', marginTop: 64, fontSize: 15, lineHeight: 22 },
  fab: {
    position: 'absolute',
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  fabText: { fontSize: 32, lineHeight: 36, fontWeight: '400' },
});
