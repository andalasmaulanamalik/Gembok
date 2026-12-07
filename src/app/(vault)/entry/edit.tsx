import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { HeaderButton } from '@/components/HeaderButton';
import { Notice } from '@/components/Notice';
import { PasswordGenerator } from '@/components/PasswordGenerator';
import { PasswordInput } from '@/components/PasswordInput';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { EntryFields } from '@/db/entries';
import { useVault } from '@/store/vault';
import { spacing, useColors } from '@/theme';

const EMPTY: EntryFields = { title: '', username: '', password: '', url: '', notes: '' };

/** Tambah akun baru (tanpa `id`) atau edit akun yang ada (`?id=...`). */
export default function EditEntryScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useVault((s) => (id ? s.entries.find((e) => e.id === id) : undefined));
  const addEntry = useVault((s) => s.addEntry);
  const updateEntry = useVault((s) => s.updateEntry);

  const [fields, setFields] = useState<EntryFields>(() =>
    existing
      ? {
          title: existing.title,
          username: existing.username,
          password: existing.password,
          url: existing.url,
          notes: existing.notes,
        }
      : EMPTY,
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);

  const set = (key: keyof EntryFields) => (value: string) => setFields((f) => ({ ...f, [key]: value }));

  if (id && !existing) {
    return (
      <Screen centered withHeader>
        <Text style={{ color: c.textMuted, textAlign: 'center' }}>Akun tidak ditemukan.</Text>
      </Screen>
    );
  }

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      if (existing) await updateEntry(existing.id, fields);
      else await addEntry(fields);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan');
      setBusy(false);
    }
  };

  return (
    <Screen withHeader>
      <Stack.Screen
        options={{
          title: existing ? 'Edit akun' : 'Tambah akun',
          // Tombol simpan di header selalu terlihat, termasuk saat keyboard terbuka.
          headerRight: () =>
            fields.title.trim() && !busy ? <HeaderButton title="Simpan" onPress={save} /> : null,
        }}
      />

      <TextField
        label="Nama layanan *"
        placeholder="mis. Gmail Pribadi"
        value={fields.title}
        onChangeText={set('title')}
        autoFocus={!existing}
        returnKeyType="next"
      />
      <TextField
        label="Username / email"
        value={fields.username}
        onChangeText={set('username')}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />
      <View style={styles.passwordBlock}>
        <PasswordInput label="Password" value={fields.password} onChangeText={set('password')} />
        <Pressable onPress={() => setGeneratorOpen(true)} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.generate, { color: c.primary }]}>Buat password acak</Text>
        </Pressable>
      </View>
      <TextField
        label="URL"
        placeholder="https://"
        value={fields.url}
        onChangeText={set('url')}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      <TextField label="Catatan" value={fields.notes} onChangeText={set('notes')} multiline autoCorrect={false} />

      {error && <Notice tone="error" text={error} />}

      <Button title="Simpan" onPress={save} loading={busy} disabled={!fields.title.trim()} />

      <Modal
        visible={generatorOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setGeneratorOpen(false)}
      >
        <Screen>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: c.text }]}>Buat password</Text>
            <Pressable onPress={() => setGeneratorOpen(false)} accessibilityRole="button" hitSlop={10}>
              <Text style={[styles.generate, { color: c.primary }]}>Tutup</Text>
            </Pressable>
          </View>
          <PasswordGenerator
            primaryLabel="Pakai password ini"
            onPrimary={(pw) => {
              set('password')(pw);
              setGeneratorOpen(false);
            }}
          />
        </Screen>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  passwordBlock: { gap: spacing.sm },
  generate: { fontSize: 15, fontWeight: '600' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 22, fontWeight: '700' },
});
