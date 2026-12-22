import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { copy } from '@/lib/copy';
import { fonts, radius, spacing, typography, useTheme } from '@/theme';

const heroImage = require('../../../../assets/login-hero.png');

function AuthHero() {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  // Login.png proportions (316 pt circle on a 390 x 844 screen), smaller on short phones.
  const size = Math.min(316, width * 0.81, height * 0.375);
  return (
    <View style={styles.hero}>
      <Image
        source={heroImage}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <Text accessibilityRole="header" style={[styles.headline, { color: colors.text }]}>
        {copy.auth.signIn.title}
      </Text>
      <Text style={[styles.subtitle, { color: colors.brand }]}>{copy.auth.signIn.subtitle}</Text>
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.authBg }]} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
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
    paddingHorizontal: 28,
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
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  headline: {
    fontFamily: fonts.bold,
    fontSize: typography.display.size,
    lineHeight: typography.display.lineHeight,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  subtitle: {
    textAlign: 'center',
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
