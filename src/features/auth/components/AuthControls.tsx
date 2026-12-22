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
  labelAsPlaceholder?: boolean;
  inputProps?: Omit<
    TextInputProps,
    'value' | 'onChangeText' | 'editable' | 'style' | 'accessibilityLabel' | 'placeholder' | 'placeholderTextColor'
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
  labelAsPlaceholder = false,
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
      {labelAsPlaceholder ? null : <Text style={[styles.label, { color: colors.text }]}>{label}</Text>}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.borderStrong,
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
          placeholder={labelAsPlaceholder ? label : undefined}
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
        { backgroundColor: pressed ? colors.brandPressed : colors.brand, opacity: disabled ? 0.6 : 1 },
      ]}
    >
      {pending ? <ActivityIndicator size="small" color={colors.onBrand} /> : null}
      <Text style={[styles.primaryText, { color: colors.onBrand }]}>{shownLabel}</Text>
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
          backgroundColor: colors.authBg,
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
  prompt?: string;
  onPress: () => void;
  disabled?: boolean;
  align?: 'left' | 'center' | 'right';
}

export function LinkButton({ label, prompt, onPress, disabled = false, align = 'left' }: LinkButtonProps) {
  const { colors } = useTheme();
  const alignSelf = align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={prompt ? `${prompt} ${label}` : label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.link, { alignSelf, opacity: disabled ? 0.6 : 1 }]}
    >
      {prompt ? (
        <Text style={[styles.promptText, { color: colors.text }]}>
          {prompt} <Text style={[styles.promptLink, { color: colors.brand }]}>{label}</Text>
        </Text>
      ) : (
        <Text style={[styles.linkText, { color: colors.brand }]}>{label}</Text>
      )}
    </Pressable>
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
    borderRadius: radius.lg,
    minHeight: 52,
  },
  input: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: spacing.lg,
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
    minHeight: 52,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  primaryText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    fontWeight: '700',
  },
  google: {
    minHeight: 52,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  googleText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    fontWeight: '700',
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
  promptText: {
    fontFamily: fonts.regular,
    fontSize: typography.body.size,
    lineHeight: typography.body.lineHeight,
  },
  promptLink: {
    fontFamily: fonts.bold,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
