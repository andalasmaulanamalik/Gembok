import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, useColors } from '@/theme';

type Props = {
  children: ReactNode;
  centered?: boolean;
  /** Warna latar khusus (mis. layar kunci yang gelap). */
  background?: string;
  gap?: number;
};

/**
 * Wadah layar. Saat keyboard muncul, input yang fokus digulir ke atas keyboard
 * (dengan ruang untuk tombol di bawahnya) dan area gulir diperpanjang setinggi keyboard.
 */
export function Screen({ children, centered, background, gap = 16 }: Props) {
  const c = useColors();
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: background ?? c.bg }]}>
      <KeyboardAwareScrollView
        mode="layout"
        bottomOffset={96}
        contentContainerStyle={[styles.content, { gap }, centered && styles.centered]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: 12, paddingBottom: 24 },
  centered: { justifyContent: 'center' },
});
