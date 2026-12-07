import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, useColors } from '@/theme';

type Props = {
  children: ReactNode;
  centered?: boolean;
  /** true jika layar punya header navigasi (header sudah menangani inset atas). */
  withHeader?: boolean;
};

/**
 * Wadah layar berbasis form. Saat keyboard muncul, input yang fokus otomatis
 * digulir ke atas keyboard (beserta ruang untuk tombol di bawahnya), dan area
 * gulir diperpanjang setinggi keyboard sehingga semua isi tetap bisa dijangkau.
 */
export function Screen({ children, centered, withHeader }: Props) {
  const c = useColors();
  return (
    <SafeAreaView
      style={[styles.flex, { backgroundColor: c.background }]}
      edges={withHeader ? ['left', 'right', 'bottom'] : undefined}
    >
      <KeyboardAwareScrollView
        // "layout": ruang keyboard ikut dihitung dalam layout, sehingga konten
        // yang di-tengahkan (layar Unlock) ikut naik di atas keyboard.
        mode="layout"
        bottomOffset={KEYBOARD_GAP}
        contentContainerStyle={[styles.content, centered && styles.centered]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

/** Jarak antara input yang fokus dan keyboard — cukup untuk memperlihatkan tombol di bawahnya. */
const KEYBOARD_GAP = 96;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
  centered: { justifyContent: 'center' },
});
