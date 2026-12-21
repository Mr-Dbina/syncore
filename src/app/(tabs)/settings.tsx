import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { PlaceholderScreen } from '@/components/PlaceholderScreen';
import { useAuth } from '@/features/auth/AuthProvider';
import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { radius, spacing, typography, useTheme } from '@/theme';

export default function SettingsScreen() {
  const { colors } = useTheme();
  const { signOut } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignOut = async () => {
    setError(null);
    setPending(true);
    try {
      await signOut();
    } catch (caught) {
      setError(toAppError(caught).message);
      setPending(false);
    }
  };

  return (
    <PlaceholderScreen title="Settings" note="Profile, calendar, and account settings arrive in Phase 5.">
      <View style={styles.account}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={pending ? copy.settings.signingOut : copy.settings.signOut}
          accessibilityState={{ disabled: pending, busy: pending }}
          disabled={pending}
          onPress={() => {
            void handleSignOut();
          }}
          style={({ pressed }) => [
            styles.signOut,
            { borderColor: colors.borderStrong, backgroundColor: colors.surface, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          {pending ? <ActivityIndicator size="small" color={colors.text} /> : null}
          <Text style={[styles.signOutText, { color: colors.text }]}>
            {pending ? copy.settings.signingOut : copy.settings.signOut}
          </Text>
        </Pressable>
        {error ? (
          <Text accessibilityLiveRegion="polite" style={[styles.error, { color: colors.danger }]}>
            {error}
          </Text>
        ) : null}
      </View>
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({
  account: {
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  signOut: {
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  signOutText: {
    fontSize: typography.label.size,
    lineHeight: typography.label.lineHeight,
    fontWeight: '600',
  },
  error: {
    fontSize: typography.caption.size,
    lineHeight: typography.caption.lineHeight,
  },
});
