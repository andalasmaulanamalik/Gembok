import { router } from 'expo-router';
import type { Entry } from '@/db/entries';
import type { Profile } from '@/db/profiles';
import { ProfileAvatar, ServiceAvatar } from './Avatar';
import { Group, Row } from './Group';

type Props = { entries: Entry[]; profiles?: Profile[] };

/** Daftar akun dalam satu kartu. Jika `profiles` diberikan, nama profil ikut ditampilkan (hasil pencarian global). */
export function EntryList({ entries, profiles }: Props) {
  const byId = new Map(profiles?.map((p) => [p.id, p]));
  return (
    <Group>
      {entries.map((e) => {
        const owner = byId.get(e.profileId);
        return (
          <Row
            key={e.id}
            left={<ServiceAvatar title={e.title} />}
            title={e.title}
            subtitle={owner ? `${owner.name}${e.username ? ` · ${e.username}` : ''}` : e.username || undefined}
            right={owner ? <ProfileAvatar name={owner.name} color={owner.color} size={24} /> : undefined}
            onPress={() => router.push({ pathname: '/entry/[id]', params: { id: e.id } })}
          />
        );
      })}
    </Group>
  );
}
