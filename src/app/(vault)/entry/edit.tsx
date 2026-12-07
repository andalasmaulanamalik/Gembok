import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type KeyboardTypeOptions } from 'react-native';
import { ProfileAvatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { GeneratorPanel } from '@/components/GeneratorPanel';
import { Group, Row } from '@/components/Group';
import { Icon, type IconName } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Notice } from '@/components/Notice';
import { PasswordField } from '@/components/PasswordField';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { TopBar } from '@/components/TopBar';
import { Txt } from '@/components/Txt';
import { newId, type EntryFields, type ExtraField } from '@/db/entries';
import { useVault } from '@/store/vault';
import { radius, useColors } from '@/theme';

/** Pilihan cepat saat menambah kolom; "Kolom lain" untuk label bebas. */
const SUGGESTIONS: { label: string; icon: IconName; secret: boolean }[] = [
  { label: 'Nomor telepon', icon: 'phone', secret: false },
  { label: 'Email pemulihan', icon: 'mail', secret: false },
  { label: 'PIN', icon: 'hash', secret: true },
  { label: 'Kode cadangan 2FA', icon: 'shield', secret: true },
  { label: 'Pertanyaan keamanan', icon: 'help-circle', secret: false },
  { label: '', icon: 'plus', secret: false },
];

function keyboardFor(label: string): KeyboardTypeOptions {
  if (/telepon|telp|hp|phone|whatsapp|\bwa\b/i.test(label)) return 'phone-pad';
  if (/\bpin\b/i.test(label)) return 'number-pad';
  if (/email|surel/i.test(label)) return 'email-address';
  return 'default';
}

/** Tambah akun baru (`?profileId=`) atau edit akun yang ada (`?id=`). */
export default function EditEntryScreen() {
  const c = useColors();
  const params = useLocalSearchParams<{ id?: string; profileId?: string }>();
  const existing = useVault((s) => (params.id ? s.entries.find((e) => e.id === params.id) : undefined));
  const profiles = useVault((s) => s.profiles);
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
          profileId: existing.profileId,
          extras: existing.extras.map((x) => ({ ...x })),
        }
      : {
          title: '',
          username: '',
          password: '',
          url: '',
          notes: '',
          profileId: params.profileId ?? profiles[0]?.id ?? '',
          extras: [],
        },
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<'profile' | 'generator' | 'extra' | null>(null);
  const [focusExtra, setFocusExtra] = useState<string | null>(null);

  const profile = profiles.find((p) => p.id === fields.profileId);
  const set = (key: 'title' | 'username' | 'password' | 'url' | 'notes') => (value: string) =>
    setFields((f) => ({ ...f, [key]: value }));
  const setExtra = (id: string, patch: Partial<ExtraField>) =>
    setFields((f) => ({ ...f, extras: f.extras.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const removeExtra = (id: string) => setFields((f) => ({ ...f, extras: f.extras.filter((x) => x.id !== id) }));
  const addExtra = (label: string, secret: boolean) => {
    const id = newId();
    setFields((f) => ({ ...f, extras: [...f.extras, { id, label, value: '', secret }] }));
    setFocusExtra(id);
    setSheet(null);
  };

  if (params.id && !existing) {
    return (
      <Screen>
        <TopBar leading="close" />
        <Txt muted center style={styles.missing}>
          Akun tidak ditemukan.
        </Txt>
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
    <Screen>
      <TopBar
        leading="close"
        title={existing ? 'Edit akun' : 'Akun baru'}
        right={<Button title="Simpan" onPress={save} loading={busy} disabled={!fields.title.trim()} compact />}
      />

      <Pressable
        onPress={() => setSheet('profile')}
        accessibilityRole="button"
        accessibilityLabel={`Disimpan di profil ${profile?.name ?? ''}. Ketuk untuk mengganti.`}
        style={[styles.profilePick, { backgroundColor: c.surface, borderColor: c.border }]}
      >
        {profile && <ProfileAvatar name={profile.name} color={profile.color} size={32} />}
        <Txt size={14} style={styles.flex}>
          <Txt size={14} muted>
            Disimpan di profil{' '}
          </Txt>
          <Txt size={14} weight={700}>
            {profile?.name ?? '—'}
          </Txt>
        </Txt>
        <Icon name="chevron-down" size={18} color={c.textMuted} />
      </Pressable>

      <Field label="Nama layanan" placeholder="mis. Gmail Pribadi" value={fields.title} onChangeText={set('title')} autoFocus={!existing} />
      <Field
        label="Username / email"
        value={fields.username}
        onChangeText={set('username')}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />
      <View style={styles.group}>
        <PasswordField label="Password" value={fields.password} onChangeText={set('password')} onGenerate={() => setSheet('generator')} showStrength />
      </View>

      {fields.extras.map((x) => (
        <View key={x.id} style={[styles.extra, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.extraHead}>
            <View style={styles.flex}>
              <Field
                label="Nama kolom"
                hideLabel
                placeholder="Nama kolom (mis. Nomor telepon)"
                value={x.label}
                onChangeText={(label) => setExtra(x.id, { label })}
              />
            </View>
            <IconButton
              icon={x.secret ? 'lock' : 'unlock'}
              label={x.secret ? 'Rahasia: disembunyikan. Ketuk untuk tampilkan biasa' : 'Biasa. Ketuk untuk jadikan rahasia'}
              variant="ghost"
              color={x.secret ? c.accent : c.textMuted}
              onPress={() => setExtra(x.id, { secret: !x.secret })}
            />
            <IconButton icon="x" label={`Hapus kolom ${x.label}`} variant="ghost" color={c.danger} onPress={() => removeExtra(x.id)} />
          </View>
          <Field
            label={x.label || 'Isi kolom'}
            hideLabel
            placeholder={x.label ? `Isi ${x.label.toLowerCase()}` : 'Isi kolom'}
            value={x.value}
            onChangeText={(value) => setExtra(x.id, { value })}
            keyboardType={keyboardFor(x.label)}
            secureTextEntry={x.secret}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={focusExtra === x.id}
          />
          {x.secret && (
            <Txt size={12.5} muted>
              Rahasia: disembunyikan seperti password dan tidak ikut dicari.
            </Txt>
          )}
        </View>
      ))}

      <Pressable
        onPress={() => setSheet('extra')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.addExtra, { borderColor: c.chevron, opacity: pressed ? 0.7 : 1 }]}
      >
        <Icon name="plus" size={18} color={c.text} />
        <Txt size={14} weight={700}>
          Tambah kolom
        </Txt>
        <Txt size={13} muted>
          (nomor telepon, PIN, …)
        </Txt>
      </Pressable>

      <Field label="Situs" placeholder="mis. netflix.com" value={fields.url} onChangeText={set('url')} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <Field label="Catatan" placeholder="Opsional" value={fields.notes} onChangeText={set('notes')} multiline autoCorrect={false} />

      {error && <Notice tone="error" text={error} />}

      <Sheet visible={sheet === 'profile'} onClose={() => setSheet(null)} title="Simpan di profil">
        <Group>
          {profiles.map((p) => (
            <Row
              key={p.id}
              left={<ProfileAvatar name={p.name} color={p.color} size={36} />}
              title={p.name}
              right={p.id === fields.profileId ? <Icon name="check" size={20} color={c.success} /> : undefined}
              chevron={false}
              onPress={() => {
                setFields((f) => ({ ...f, profileId: p.id }));
                setSheet(null);
              }}
            />
          ))}
        </Group>
      </Sheet>

      <Sheet visible={sheet === 'generator'} onClose={() => setSheet(null)} title="Buat password">
        <GeneratorPanel
          primaryLabel="Pakai password ini"
          onPrimary={(pw) => {
            set('password')(pw);
            setSheet(null);
          }}
        />
      </Sheet>

      <Sheet visible={sheet === 'extra'} onClose={() => setSheet(null)} title="Tambah kolom">
        <Group>
          {SUGGESTIONS.map((s) => (
            <Row
              key={s.label || 'custom'}
              icon={s.icon}
              tint={s.secret ? { bg: c.accentSoft, fg: c.accentText } : undefined}
              title={s.label || 'Kolom lain'}
              subtitle={s.secret ? 'Rahasia (disembunyikan)' : s.label ? undefined : 'Tulis nama kolom sendiri'}
              onPress={() => addExtra(s.label, s.secret)}
            />
          ))}
        </Group>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  missing: { marginTop: 40 },
  profilePick: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingLeft: 8, paddingRight: 14, borderRadius: radius.md, borderWidth: 1.5 },
  group: { gap: 6 },
  extra: { gap: 10, padding: 12, borderRadius: radius.lg, borderWidth: 1 },
  extraHead: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  addExtra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed' },
});
