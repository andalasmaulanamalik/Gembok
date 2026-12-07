import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ProfileAvatar } from '@/components/Avatar';
import { EntryList } from '@/components/EntryList';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { SearchBar } from '@/components/SearchBar';
import { Txt } from '@/components/Txt';
import { searchEntries } from '@/db/entries';
import { clipboardGuard } from '@/services/clipboard';
import { useVault } from '@/store/vault';
import { radius, useColors } from '@/theme';
import { daysSince, relativeDays } from '@/utils/relativeDays';

/** Pengingat backup dianggap "perlu perhatian" setelah sekian hari. */
const BACKUP_STALE_DAYS = 14;

export default function HomeScreen() {
  const c = useColors();
  const profiles = useVault((s) => s.profiles);
  const entries = useVault((s) => s.entries);
  const lastBackupAt = useVault((s) => s.lastBackupAt);
  const lock = useVault((s) => s.lock);
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries) m.set(e.profileId, (m.get(e.profileId) ?? 0) + 1);
    return m;
  }, [entries]);
  const results = useMemo(() => (query.trim() ? searchEntries(entries, query) : []), [entries, query]);

  const fresh = lastBackupAt !== null && daysSince(lastBackupAt) <= BACKUP_STALE_DAYS;
  const backupTone = fresh ? { bg: c.successSoft, fg: c.successText } : { bg: c.accentSoft, fg: c.accentText };

  return (
    <Screen gap={18}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Txt size={13} weight={600} muted>
            Brankas
          </Txt>
          <Txt size={26} weight={800} style={styles.brand}>
            Gembok
          </Txt>
        </View>
        <IconButton icon="settings" label="Pengaturan" onPress={() => router.push('/settings')} />
        <IconButton
          icon="lock"
          label="Kunci sekarang"
          variant="solid"
          onPress={() => {
            // Kunci manual: bersihkan juga password yang mungkin masih di clipboard.
            void clipboardGuard.clearNow();
            lock();
          }}
        />
      </View>

      <SearchBar value={query} onChange={setQuery} placeholder="Cari di semua profil…" />

      {query.trim() ? (
        results.length > 0 ? (
          <EntryList entries={results} profiles={profiles} />
        ) : (
          <Txt muted center style={styles.empty}>
            Tidak ada akun yang cocok dengan “{query.trim()}”.
          </Txt>
        )
      ) : (
        <>
          <Pressable
            onPress={() => router.push('/backup/export')}
            accessibilityRole="button"
            style={[styles.backup, { backgroundColor: backupTone.bg }]}
          >
            <Icon name={fresh ? 'shield' : 'alert-triangle'} size={19} color={backupTone.fg} />
            <Txt size={13.5} weight={600} color={backupTone.fg} style={styles.flex}>
              {lastBackupAt ? `Backup terakhir ${relativeDays(lastBackupAt)}` : 'Belum pernah backup'}
            </Txt>
            <Txt size={13} weight={800} color={backupTone.fg}>
              Backup
            </Txt>
          </Pressable>

          <View style={styles.sectionHead}>
            <Txt size={17} weight={800}>
              Profil
            </Txt>
            <Txt size={13} muted>
              {profiles.length} profil · {entries.length} akun
            </Txt>
          </View>

          <View style={styles.grid}>
            {profiles.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`${p.name}, ${counts.get(p.id) ?? 0} akun`}
                onPress={() => router.push({ pathname: '/profile/[id]', params: { id: p.id } })}
                style={({ pressed }) => [styles.card, { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.8 : 1 }]}
              >
                <ProfileAvatar name={p.name} color={p.color} />
                <View>
                  <Txt size={16} weight={700} numberOfLines={1}>
                    {p.name}
                  </Txt>
                  <Txt size={13} muted>
                    {counts.get(p.id) ?? 0} akun
                  </Txt>
                </View>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/profile/edit')}
              style={({ pressed }) => [styles.card, styles.addCard, { borderColor: c.chevron, opacity: pressed ? 0.7 : 1 }]}
            >
              <Icon name="plus" size={22} color={c.textMuted} />
              <Txt size={14} weight={700} muted>
                Tambah profil
              </Txt>
            </Pressable>
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 },
  brand: { letterSpacing: -0.4, lineHeight: 32 },
  backup: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius.md },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { width: '47.8%', flexGrow: 1, gap: 14, padding: 16, borderRadius: radius.xl, borderWidth: 1, minHeight: 128 },
  addCard: { borderStyle: 'dashed', borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', gap: 8 },
  empty: { marginTop: 48 },
});
