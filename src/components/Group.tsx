import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius, useColors } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

/** Kartu putih berisi baris-baris yang dipisah garis tipis, dengan judul bagian opsional. */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  const c = useColors();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.wrap}>
      {title && (
        <Txt size={12} weight={700} color={c.textFaint} style={styles.title}>
          {title.toUpperCase()}
        </Txt>
      )}
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={[styles.divider, { backgroundColor: c.divider }]} />}
            {child}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  title: string;
  subtitle?: string;
  value?: string;
  icon?: IconName;
  tint?: { bg: string; fg: string };
  /** Elemen kiri kustom (mis. avatar layanan). */
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
};

export function Row({ title, subtitle, value, icon, tint, left, right, onPress, chevron = !!onPress, destructive }: RowProps) {
  const c = useColors();
  const body = (
    <View style={styles.row}>
      {left ??
        (icon && (
          <View style={[styles.tile, { backgroundColor: tint?.bg ?? c.sunken }]}>
            <Icon name={icon} size={19} color={tint?.fg ?? c.text} />
          </View>
        ))}
      <View style={styles.text}>
        <Txt size={15} weight={600} color={destructive ? c.danger : c.text} numberOfLines={1}>
          {title}
        </Txt>
        {!!subtitle && (
          <Txt size={13} muted numberOfLines={2}>
            {subtitle}
          </Txt>
        )}
      </View>
      {!!value && (
        <Txt size={14} muted>
          {value}
        </Txt>
      )}
      {right}
      {chevron && <Icon name="chevron-right" size={18} color={c.chevron} />}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => pressed && { backgroundColor: c.sunken }}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  title: { marginLeft: 4, letterSpacing: 0.7 },
  card: { borderRadius: radius.xl, borderWidth: 1, overflow: 'hidden' },
  divider: { height: 1, marginLeft: 14 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 10 },
  tile: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 1 },
});
