import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { copy } from '@/lib/copy';
import { fonts, radius, spacing, typography, useTheme } from '@/theme';

const dogMark = require('../../../../assets/dog-mark.png');

function AuthHero() {
  const { colors } = useTheme();
  return (
    <View style={styles.hero}>
      <View style={[styles.blob, { backgroundColor: colors.accentSoft }]}>
        <Image
          source={dogMark}
          style={styles.dog}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </View>
      <Text style={[styles.wordmark, { color: colors.text }]}>{copy.app.name}</Text>
      <Text style={[styles.tagline, { color: colors.textMuted }]}>{copy.app.tagline}</Text>
    </View>
  );
}

interface AuthScaffoldProps {
  children: ReactNode;
  showHero?: boolean;
  onBack?: () => void;
}

export function AuthScaffold({ children, showHero = false, onBack }: AuthScaffoldProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.action.back}
              onPress={onBack}
              hitSlop={8}
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </Pressable>
          ) : null}
          {showHero ? <AuthHero /> : null}
          <View style={styles.body}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function FormCard({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>{children}</View>;
}

export function ErrorBanner({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[styles.banner, { backgroundColor: colors.dangerSoft }]}
    >
      <Text style={[styles.bannerText, { color: colors.dangerInk }]}>{message}</Text>
    </View>
  );
}

export function SuccessPanel({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.panel, { backgroundColor: colors.successSoft, borderColor: colors.border }]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -spacing.sm,
    marginBottom: spacing.sm,
  },
  hero: {
    alignItems: 'center',
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  blob: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  dog: { width: 72, height: 72 },
  wordmark: {
    fontFamily: fonts.bold,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '700',
  },
  tagline: {
    fontFamily: fonts.regular,
    fontSize: typography.body.size,
    lineHeight: typography.body.lineHeight,
  },
  body: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    gap: spacing.lg,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  banner: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  bannerText: {
    fontFamily: fonts.medium,
    fontSize: typography.label.size,
    lineHeight: typography.label.lineHeight,
    fontWeight: '600',
  },
  panel: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
});
