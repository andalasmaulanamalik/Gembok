import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { ProfileAvatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { Screen } from '@/components/Screen';
import { TopBar } from '@/components/TopBar';
import { Txt } from '@/components/Txt';
import { PROFILE_COLORS, type ProfileColor } from '@/db/profiles';
import { useVault } from '@/store/vault';
import { PROFILE_PALETTE, useColors } from '@/theme';

const COLOR_NAMES: Record<ProfileColor, string> = {
  navy: 'Biru tua',
  rose: 'Merah muda',
  blue: 'Biru',
  green: 'Hijau',
  violet: 'Ungu',
  amber: 'Kuning',
};

/** Tambah profil baru (tanpa `id`) atau ubah/hapus profil yang ada. */
export default function EditProfileScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useVault((s) => (id ? s.profiles.find((p) => p.id === id) : undefined));
  const profileCount = useVault((s) => s.profiles.length);
  const accountCount = useVault((s) => (id ? s.entries.filter((e) => e.profileId === id).length : 0));
  const addProfile = useVault((s) => s.addProfile);
  const updateProfile = useVault((s) => s.updateProfile);
  const deleteProfile = useVault((s) => s.deleteProfile);

  const [name, setName] = useState(existing?.name ?? '');
  const [color, setColor] = useState<ProfileColor>(existing?.color ?? 'blue');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      if (existing) {
        await updateProfile(existing.id, { name, color });
        router.back();
      } else {
        const p = await addProfile({ name, color });
        router.replace({ pathname: '/profile/[id]', params: { id: p.id } });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan profil');
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert(
      `Hapus profil “${existing.name}”?`,
      accountCount > 0
        ? `${accountCount} akun milik ${existing.name} ikut terhapus permanen dan tidak bisa dikembalikan.`
        : 'Profil ini akan dihapus.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteProfile(existing.id);
              router.dismissTo('/');
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Gagal menghapus profil');
            }
          },
        },
      ],
    );
  };

  return (
    <Screen gap={20}>
      <TopBar
        leading="close"
        title={existing ? 'Ubah profil' : 'Profil baru'}
        right={<Button title="Simpan" onPress={save} loading={busy} disabled={!name.trim()} compact />}
      />

      <View style={styles.preview}>
        <ProfileAvatar name={name || '?'} color={color} size={72} />
      </View>

      <Field
        label="Nama profil"
        placeholder="mis. Pacar, Ayah, Ibu, Adik"
        value={name}
        onChangeText={setName}
        autoFocus={!existing}
        maxLength={40}
        returnKeyType="done"
        onSubmitEditing={save}
      />

      <View style={styles.colors}>
        <Txt size={13} weight={600} muted>
          Warna
        </Txt>
        <View style={styles.swatches} accessibilityRole="radiogroup">
          {PROFILE_COLORS.map((key) => {
            const selected = key === color;
            return (
              <Pressable
                key={key}
                onPress={() => setColor(key)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={COLOR_NAMES[key]}
                style={[
                  styles.swatch,
                  { backgroundColor: PROFILE_PALETTE[key].bg, borderColor: selected ? c.text : 'transparent' },
                ]}
              >
                {selected && <Icon name="check" size={18} color={PROFILE_PALETTE[key].fg} />}
              </Pressable>
            );
          })}
        </View>
      </View>

      {error && <Notice tone="error" text={error} />}

      {existing && (
        <>
          <View style={styles.spacer} />
          <Button
            title="Hapus profil"
            icon="trash-2"
            variant="danger"
            onPress={confirmDelete}
            disabled={profileCount <= 1}
          />
          {profileCount <= 1 && (
            <Txt size={13} muted center>
              Profil terakhir tidak bisa dihapus.
            </Txt>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: 'center', paddingVertical: 8 },
  colors: { gap: 10 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: { width: 48, height: 48, borderRadius: 16, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  spacer: { flexGrow: 1 },
});
