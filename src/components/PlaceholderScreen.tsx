import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, spacing, typography, useTheme } from '@/theme';

const dogMark = require('../../assets/dog-mark.png');

export function PlaceholderScreen({ title, note, children }: { title: string; note: string; children?: ReactNode }) {
  const { colors, scheme, preference, setPreference } = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <View style={styles.content}>
        <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
          <Image source={dogMark} style={styles.mark} resizeMode="contain" accessibilityIgnoresInvertColors />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.note, { color: colors.textMuted }]}>{note}</Text>
        <Text style={[styles.scheme, { color: colors.textMuted }]}>
          Theme: {preference} ({scheme})
        </Text>
        {(['system', 'light', 'dark'] as const).map((option) => (
          <Text
            key={option}
            onPress={() => setPreference(option)}
            accessibilityRole="button"
            style={[
              styles.switch,
              {
                color: preference === option ? colors.accentHover : colors.textMuted,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            {option === 'system' ? 'System' : option === 'light' ? 'Light' : 'Dark'}
          </Text>
        ))}
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  badge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { width: 56, height: 56 },
  title: { fontSize: typography.display.size, lineHeight: typography.display.lineHeight, fontWeight: '700' },
  note: { fontSize: typography.body.size, lineHeight: typography.body.lineHeight, textAlign: 'center' },
  scheme: { fontSize: typography.caption.size, marginTop: spacing.lg },
  switch: {
    fontSize: typography.label.size,
    fontWeight: '600',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    overflow: 'hidden',
  },
});
