import { StyleSheet, View } from 'react-native';
import { radius, useColors } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

type Tone = 'warning' | 'error' | 'success';

export function Notice({ tone, text, title }: { tone: Tone; text: string; title?: string }) {
  const c = useColors();
  const look: Record<Tone, { bg: string; fg: string; icon: IconName }> = {
    warning: { bg: c.accentSoft, fg: c.accentText, icon: 'alert-triangle' },
    error: { bg: c.dangerSoft, fg: c.danger, icon: 'alert-circle' },
    success: { bg: c.successSoft, fg: c.successText, icon: 'check-circle' },
  };
  const l = look[tone];
  return (
    <View style={[styles.box, { backgroundColor: l.bg }]} accessibilityRole={tone === 'error' ? 'alert' : undefined}>
      <Icon name={l.icon} size={19} color={l.fg} />
      <Txt size={13.5} color={l.fg} style={styles.text}>
        {title ? <Txt size={13.5} weight={700} color={l.fg}>{title} </Txt> : null}
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: 12, padding: 14, paddingHorizontal: 16, borderRadius: radius.lg, alignItems: 'flex-start' },
  text: { flex: 1 },
});
