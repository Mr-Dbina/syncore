import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LinkButton, PrimaryButton } from '@/features/auth/components/AuthControls';
import { copy } from '@/lib/copy';
import type { AppError } from '@/lib/errors';
import { fonts, spacing, typography, useTheme } from '@/theme';

const dogMark = require('../../../../assets/dog-mark.png');

interface BootScreenProps {
  error: AppError | null;
  busy: boolean;
  onRetry: () => void;
  onSignOut: () => void;
}

export function BootScreen({ error, busy, onRetry, onSignOut }: BootScreenProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.content}>
        <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
          <Image
            source={dogMark}
            style={styles.mark}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </View>
        {error ? (
          <>
            <Text style={[styles.title, { color: colors.text }]}>{copy.auth.profileError.title}</Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>{error.message}</Text>
            <View style={styles.actions}>
              <PrimaryButton label={copy.action.tryAgain} pending={busy} disabled={busy} onPress={onRetry} />
              <LinkButton label={copy.settings.signOut} align="center" disabled={busy} onPress={onSignOut} />
            </View>
          </>
        ) : (
          <ActivityIndicator accessibilityLabel={copy.auth.loading} size="small" color={colors.accent} />
        )}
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
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  mark: { width: 72, height: 72 },
  title: {
    fontFamily: fonts.bold,
    fontSize: typography.title.size,
    lineHeight: typography.title.lineHeight,
    fontWeight: '700',
    textAlign: 'center',
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: typography.body.size,
    lineHeight: typography.body.lineHeight,
    textAlign: 'center',
  },
  actions: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
