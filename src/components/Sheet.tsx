import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/theme';
import { IconButton } from './IconButton';
import { Txt } from './Txt';

type Props = { visible: boolean; onClose: () => void; title: string; children: ReactNode };

/** Lembar bawah (bottom sheet) di atas layar yang diredupkan. */
export function Sheet({ visible, onClose, title, children }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.root}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} onPress={onClose} accessibilityLabel="Tutup" />
        <View style={[styles.sheet, { backgroundColor: c.surface, paddingBottom: insets.bottom + 20 }]} accessibilityViewIsModal>
          <View style={[styles.handle, { backgroundColor: c.border }]} />
          <View style={styles.header}>
            <Txt size={20} weight={800} style={styles.flex}>
              {title}
            </Txt>
            <IconButton icon="x" label="Tutup" variant="ghost" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bounces={false}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10, maxHeight: '88%' },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: 6 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  flex: { flex: 1 },
  body: { gap: 16, paddingBottom: 4 },
});
