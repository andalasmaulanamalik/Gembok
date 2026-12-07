import { useMemo, useState } from 'react';
import { PanResponder, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useColors } from '@/theme';

type Props = { value: number; min: number; max: number; onChange: (v: number) => void; label: string };

const THUMB = 26;

/** Slider sederhana (tanpa modul native): geser atau ketuk di sepanjang trek. */
export function Slider({ value, min, max, onChange, label }: Props) {
  const c = useColors();
  const [width, setWidth] = useState(0);

  // Dibuat ulang saat ukuran/rentang berubah; hanya memakai posisi sentuhan (locationX),
  // jadi aman meski handler berganti di tengah geseran.
  const pan = useMemo(() => {
    const fromX = (x: number) => {
      const w = width - THUMB;
      const ratio = w > 0 ? Math.min(1, Math.max(0, (x - THUMB / 2) / w)) : 0;
      return Math.round(min + ratio * (max - min));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => onChange(fromX(e.nativeEvent.locationX)),
      onPanResponderMove: (e) => onChange(fromX(e.nativeEvent.locationX)),
    });
  }, [width, min, max, onChange]);

  const ratio = (value - min) / (max - min);
  const left = ratio * Math.max(0, width - THUMB);

  return (
    <View
      style={styles.hit}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + 1));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - 1));
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      {...pan.panHandlers}
    >
      <View pointerEvents="none" style={[styles.track, { backgroundColor: c.border }]}>
        <View style={[styles.fill, { width: left + THUMB / 2, backgroundColor: c.primary }]} />
      </View>
      <View pointerEvents="none" style={[styles.thumb, { left, backgroundColor: c.primary, borderColor: c.surface }]}>
        <View style={[styles.dot, { backgroundColor: c.accent }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: 40, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6 },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, borderRadius: THUMB / 2, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
