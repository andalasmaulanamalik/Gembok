import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from './IconButton';
import { Txt } from './Txt';

type Props = {
  title?: string;
  /** 'back' (panah) atau 'close' (silang); default back. */
  leading?: 'back' | 'close' | 'none';
  onLeading?: () => void;
  right?: ReactNode;
};

/** Baris atas layar: tombol kembali/tutup, judul, dan aksi di kanan. */
export function TopBar({ title, leading = 'back', onLeading, right }: Props) {
  return (
    <View style={styles.row}>
      {leading !== 'none' && (
        <IconButton
          icon={leading === 'close' ? 'x' : 'chevron-left'}
          label={leading === 'close' ? 'Tutup' : 'Kembali'}
          onPress={onLeading ?? (() => router.back())}
        />
      )}
      <View style={styles.title}>
        {!!title && (
          <Txt size={21} weight={800} numberOfLines={1}>
            {title}
          </Txt>
        )}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  title: { flex: 1, minWidth: 0 },
});
