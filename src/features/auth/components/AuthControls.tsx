import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { copy } from '@/lib/copy';
import { fonts, radius, spacing, typography, useTheme } from '@/theme';

interface AuthFieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  error?: string | null;
  helper?: string;
  disabled?: boolean;
  inputProps?: Omit<
    TextInputProps,
    'value' | 'onChangeText' | 'editable' | 'style' | 'accessibilityLabel' | 'placeholderTextColor'
  > & { secureTextEntry?: boolean };
  passwordToggle?: {
    visible: boolean;
    onToggle: () => void;
  };
}

export function AuthField({
  label,
  value,
  onChangeText,
  onBlur,
  error,
  helper,
  disabled = false,
  inputProps,
  passwordToggle,
}: AuthFieldProps) {
  const { colors } = useTheme();
  const toggleLabel = passwordToggle
    ? passwordToggle.visible
      ? copy.auth.signIn.hidePassword
      : copy.auth.signIn.showPassword
    : undefined;

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
            opacity: disabled ? 0.6 : 1,
          },
        ]}
      >
        <TextInput
          {...inputProps}
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          onBlur={onBlur}
          editable={!disabled}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }, passwordToggle ? styles.inputWithToggle : null]}
        />
        {passwordToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={toggleLabel}
            onPress={passwordToggle.onToggle}
            disabled={disabled}
            hitSlop={8}
            style={styles.toggle}
          >
            <Ionicons
              name={passwordToggle.visible ? 'eye-off-outline' : 'eye-outline'}
              size={22}
              color={colors.textMuted}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[styles.error, { color: colors.danger }]}>
          {error}
        </Text>
      ) : helper ? (
        <Text style={[styles.helper, { color: colors.textMuted }]}>{helper}</Text>
      ) : null}
    </View>
  );
}

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  pending?: boolean;
  disabled?: boolean;
  pendingLabel?: string;
}

export function PrimaryButton({ label, onPress, pending = false, disabled = false, pendingLabel }: PrimaryButtonProps) {
  const { colors } = useTheme();
  const inactive = pending || disabled;
  const shownLabel = pending && pendingLabel ? pendingLabel : label;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shownLabel}
      accessibilityState={{ disabled: inactive, busy: pending }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        { backgroundColor: pressed ? colors.accentHover : colors.accent, opacity: disabled ? 0.6 : 1 },
      ]}
    >
      {pending ? <ActivityIndicator size="small" color={colors.onAccent} /> : null}
      <Text style={[styles.primaryText, { color: colors.onAccent }]}>{shownLabel}</Text>
    </Pressable>
  );
}

interface GoogleButtonProps {
  onPress: () => void;
  pending?: boolean;
  disabled?: boolean;
}

export function GoogleButton({ onPress, pending = false, disabled = false }: GoogleButtonProps) {
  const { colors } = useTheme();
  const inactive = pending || disabled;
  const label = pending ? copy.auth.signIn.pending : copy.auth.signIn.google;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: pending }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.google,
        {
          backgroundColor: colors.surface,
          borderColor: colors.borderStrong,
          opacity: disabled ? 0.6 : pressed ? 0.85 : 1,
        },
      ]}
    >
      {pending ? (
        <ActivityIndicator size="small" color={colors.text} />
      ) : (
        <Ionicons name="logo-google" size={20} color={colors.text} />
      )}
      <Text style={[styles.googleText, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

interface LinkButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  align?: 'left' | 'center' | 'right';
}

export function LinkButton({ label, onPress, disabled = false, align = 'left' }: LinkButtonProps) {
  const { colors } = useTheme();
  const alignSelf = align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.link, { alignSelf, opacity: disabled ? 0.6 : 1 }]}
    >
      <Text style={[styles.linkText, { color: colors.accentHover }]}>{label}</Text>
    </Pressable>
  );
}

export function Divider({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.dividerRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
      <Text style={[styles.dividerText, { color: colors.textMuted }]}>{label}</Text>
      <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: {
    fontFamily: fonts.semibold,
    fontSize: typography.label.size,
    lineHeight: typography.label.lineHeight,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    minHeight: 48,
  },
  input: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: fonts.regular,
    fontSize: typography.body.size,
  },
  inputWithToggle: { paddingRight: 48 },
  toggle: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    fontFamily: fonts.regular,
    fontSize: typography.caption.size,
    lineHeight: typography.caption.lineHeight,
  },
  helper: {
    fontFamily: fonts.regular,
    fontSize: typography.caption.size,
    lineHeight: typography.caption.lineHeight,
  },
  primary: {
    minHeight: 48,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  primaryText: {
    fontFamily: fonts.semibold,
    fontSize: typography.body.size,
    fontWeight: '600',
  },
  google: {
    minHeight: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  googleText: {
    fontFamily: fonts.semibold,
    fontSize: typography.body.size,
    fontWeight: '600',
  },
  link: {
    minHeight: 44,
    justifyContent: 'center',
  },
  linkText: {
    fontFamily: fonts.semibold,
    fontSize: typography.label.size,
    lineHeight: typography.label.lineHeight,
    fontWeight: '600',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: {
    fontFamily: fonts.regular,
    fontSize: typography.caption.size,
  },
});
