import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { copy } from '@/lib/copy';
import { radius, spacing, textStyles, useTheme, type TextVariant } from '@/theme';
import type { TaskPriority, TaskStatus } from '@/types/domain';

type IconName = keyof typeof Ionicons.glyphMap;

const dogMark = require('../../assets/dog-mark.png');

export function AppText({
  variant = 'body',
  muted = false,
  color,
  style,
  ...rest
}: TextProps & { variant?: TextVariant; muted?: boolean; color?: string }) {
  const { colors } = useTheme();
  return (
    <Text
      {...rest}
      style={[textStyles[variant] as TextStyle, { color: color ?? (muted ? colors.textMuted : colors.text) }, style]}
    />
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

// CMP-1. Disabled is a separate fill and label, not opacity alone.
export function AppButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  pending = false,
  disabled = false,
  compact = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  pending?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const blocked = disabled || pending;
  const palette = {
    primary: { bg: colors.accent, pressed: colors.accentHover, fg: colors.onAccent, border: 'transparent' },
    secondary: { bg: colors.surface, pressed: colors.surface2, fg: colors.text, border: colors.borderStrong },
    ghost: { bg: 'transparent', pressed: colors.surface2, fg: colors.accent, border: 'transparent' },
    danger: { bg: colors.danger, pressed: colors.danger, fg: colors.onDanger, border: 'transparent' },
  }[variant];
  const disabledLook = disabled && !pending && variant !== 'ghost';
  const fg = disabledLook ? colors.textMuted : disabled ? colors.textMuted : palette.fg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: blocked, busy: pending }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        {
          backgroundColor: disabledLook ? colors.neutralSoft : pressed ? palette.pressed : palette.bg,
          borderColor: disabledLook ? 'transparent' : pressed && variant === 'danger' ? colors.accent : palette.border,
        },
        style,
      ]}
    >
      {pending ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <Ionicons name={icon} size={20} color={fg} />
      ) : null}
      <AppText variant="label" color={fg}>
        {label}
      </AppText>
    </Pressable>
  );
}

// CMP-2
export function IconButton({
  icon,
  label,
  onPress,
  disabled = false,
  toggled,
  color,
  filled = false,
  size = 24,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  toggled?: boolean;
  color?: string;
  filled?: boolean;
  size?: number;
}) {
  const { colors } = useTheme();
  const tint = disabled ? colors.textMuted : toggled ? colors.accent : (color ?? colors.text);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: toggled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: toggled ? colors.accentSoft : pressed || filled ? colors.surface2 : 'transparent',
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={size} color={tint} />
    </Pressable>
  );
}

// CMP-3
export function TextField({
  label,
  value,
  onChangeText,
  error,
  helper,
  maxLength,
  counterFrom,
  multiline = false,
  disabled = false,
  inputProps,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string | null;
  helper?: string;
  maxLength: number;
  counterFrom?: number;
  multiline?: boolean;
  disabled?: boolean;
  inputProps?: Omit<TextInputProps, 'value' | 'onChangeText' | 'maxLength' | 'multiline' | 'style'>;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const showCounter = value.length >= (counterFrom ?? Math.floor(maxLength * 0.8));
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        accessibilityHint={error ?? helper}
        aria-invalid={Boolean(error)}
        value={value}
        onChangeText={onChangeText}
        maxLength={maxLength}
        multiline={multiline}
        editable={!disabled}
        onFocus={(event) => {
          setFocused(true);
          inputProps?.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          inputProps?.onBlur?.(event);
        }}
        placeholderTextColor={colors.textMuted}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          textStyles.body as TextStyle,
          styles.input,
          multiline && styles.inputMultiline,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : focused ? colors.accent : colors.borderStrong,
            borderWidth: focused || error ? 2 : 1,
          },
        ]}
      />
      <View style={styles.fieldFoot}>
        <View style={styles.flex}>
          {error ? (
            <View style={styles.errorRow} accessibilityLiveRegion="polite">
              <Ionicons name="alert-circle" size={16} color={colors.dangerInk} />
              <AppText variant="bodySmall" color={colors.dangerInk} style={styles.flex}>
                {error}
              </AppText>
            </View>
          ) : helper ? (
            <AppText variant="bodySmall" muted>
              {helper}
            </AppText>
          ) : null}
        </View>
        {showCounter ? (
          <AppText variant="caption" muted>
            {value.length}/{maxLength}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

// CMP-4
export function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={styles.chipHit}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.chip,
            {
              backgroundColor: selected ? colors.accent : pressed ? colors.surface2 : colors.surface,
              borderColor: selected ? colors.accent : colors.border,
            },
          ]}
        >
          {selected ? <Ionicons name="checkmark" size={16} color={colors.onAccent} /> : null}
          <AppText variant="label" color={selected ? colors.onAccent : colors.text}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

// CMP-6
export function PriorityPill({ priority, overdue = false }: { priority?: TaskPriority; overdue?: boolean }) {
  const { colors } = useTheme();
  const look = overdue
    ? { bg: colors.danger, fg: colors.onDanger, icon: 'alert-circle' as IconName, text: copy.tasks.overdueMarker }
    : priority === 'high'
      ? { bg: colors.dangerSoft, fg: colors.dangerInk, icon: 'flag' as IconName, text: copy.task.priority.high }
      : priority === 'low'
        ? {
            bg: colors.successSoft,
            fg: colors.successInk,
            icon: 'leaf-outline' as IconName,
            text: copy.task.priority.low,
          }
        : {
            bg: colors.warningSoft,
            fg: colors.warningInk,
            icon: 'flag-outline' as IconName,
            text: copy.task.priority.medium,
          };
  return (
    <View style={[styles.pill, { backgroundColor: look.bg }]} importantForAccessibility="no-hide-descendants">
      <Ionicons name={look.icon} size={12} color={look.fg} />
      <AppText variant="caption" color={look.fg}>
        {look.text}
      </AppText>
    </View>
  );
}

// CMP-7
export function StatusBadge({ status }: { status: TaskStatus }) {
  const { colors, scheme } = useTheme();
  const look = {
    todo: { bg: colors.neutralSoft, fg: colors.neutralInk, icon: 'ellipse-outline' as IconName },
    in_progress: {
      bg: colors.accentSoft,
      fg: scheme === 'dark' ? colors.accent : colors.accentHover,
      icon: 'time-outline' as IconName,
    },
    done: { bg: colors.successSoft, fg: colors.successInk, icon: 'checkmark-circle' as IconName },
  }[status];
  return (
    <View style={[styles.pill, { backgroundColor: look.bg }]}>
      <Ionicons name={look.icon} size={12} color={look.fg} importantForAccessibility="no" />
      <AppText variant="caption" color={look.fg}>
        {copy.task.status[status]}
      </AppText>
    </View>
  );
}

// CMP-8
export function ProgressBar({
  done,
  total,
  label,
  onBg = false,
}: {
  done: number;
  total: number;
  label: string;
  onBg?: boolean;
}) {
  const { colors } = useTheme();
  const ratio = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: Math.max(total, 1), now: done }}
      style={[styles.track, { backgroundColor: onBg ? colors.border : colors.surface2 }]}
    >
      <View
        style={[
          styles.fill,
          { width: `${ratio * 100}%`, backgroundColor: ratio >= 1 ? colors.success : colors.accent },
        ]}
      />
    </View>
  );
}

// CMP-10
export function Checkbox({
  checked,
  label,
  onPress,
  tone = 'accent',
  disabled = false,
  large = false,
}: {
  checked: boolean;
  label: string;
  onPress: () => void;
  tone?: 'accent' | 'success';
  disabled?: boolean;
  large?: boolean;
}) {
  const { colors } = useTheme();
  const fill = tone === 'success' ? colors.success : colors.accent;
  const onFill = tone === 'success' ? colors.surface : colors.onAccent;
  const size = large ? 28 : 24;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.checkboxHit}
    >
      <View
        style={[
          styles.checkbox,
          {
            width: size,
            height: size,
            backgroundColor: checked ? fill : colors.surface,
            borderColor: checked ? fill : colors.borderStrong,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        {checked ? <Ionicons name="checkmark" size={size - 6} color={onFill} /> : null}
      </View>
    </Pressable>
  );
}

// CMP-13 InlineBanner
export function InlineBanner({
  tone = 'info',
  text,
  actionLabel,
  onAction,
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  const look = {
    info: { bg: colors.accentSoft, fg: colors.text, icon: 'information-circle-outline' as IconName },
    success: { bg: colors.successSoft, fg: colors.successInk, icon: 'checkmark-circle-outline' as IconName },
    warning: { bg: colors.warningSoft, fg: colors.warningInk, icon: 'warning-outline' as IconName },
    danger: { bg: colors.dangerSoft, fg: colors.dangerInk, icon: 'alert-circle-outline' as IconName },
  }[tone];
  return (
    <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: look.bg }]}>
      <Ionicons name={look.icon} size={20} color={look.fg} />
      <AppText variant="bodySmall" color={look.fg} style={styles.flex}>
        {text}
      </AppText>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={12}>
          <AppText variant="label" color={look.fg} style={styles.underline}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

// CMP-14
export function Skeleton({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }} style={styles.skeletonWrap}>
      {children}
    </View>
  );
}

export function SkeletonBlock({ height, width = '100%' }: { height: number; width?: number | `${number}%` }) {
  const { colors } = useTheme();
  return <View style={{ height, width, borderRadius: radius.md, backgroundColor: colors.surface2 }} />;
}

// CMP-26
const DOG_PADDING: Record<number, number> = { 24: 2, 48: 6, 72: 10, 96: 12, 120: 16 };

export function DogMark({ size = 48, label }: { size?: 24 | 48 | 72 | 96 | 120; label?: string }) {
  const { colors } = useTheme();
  const pad = DOG_PADDING[size] ?? 6;
  return (
    <View
      accessible={Boolean(label)}
      accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        padding: pad,
        backgroundColor: colors.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Image source={dogMark} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
    </View>
  );
}

// CMP-15
export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.centerBlock}>
      <DogMark size={96} label={copy.app.dogLabel} />
      <AppText variant="h2" style={styles.centerText}>
        {title}
      </AppText>
      <AppText variant="bodySmall" muted style={styles.centerText}>
        {body}
      </AppText>
      {actionLabel && onAction ? <AppButton label={actionLabel} onPress={onAction} style={styles.stateAction} /> : null}
    </View>
  );
}

// CMP-16
export function ErrorState({
  title,
  body,
  onRetry,
  retrying = false,
  secondaryLabel,
  onSecondary,
}: {
  title: string;
  body?: string;
  onRetry: () => void;
  retrying?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.centerBlock}>
      <View style={[styles.errorIcon, { backgroundColor: colors.dangerSoft }]}>
        <Ionicons name="alert-circle" size={36} color={colors.dangerInk} />
      </View>
      <AppText variant="h2" accessibilityLiveRegion="polite" style={styles.centerText}>
        {title}
      </AppText>
      {body ? (
        <AppText variant="bodySmall" muted style={styles.centerText}>
          {body}
        </AppText>
      ) : null}
      <AppButton label={copy.action.tryAgain} onPress={onRetry} pending={retrying} style={styles.stateAction} />
      {secondaryLabel && onSecondary ? (
        <AppButton label={secondaryLabel} onPress={onSecondary} variant="ghost" style={styles.stateAction} />
      ) : null}
    </View>
  );
}

// CMP-17
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const { colors, scheme } = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={[styles.segTrack, { backgroundColor: colors.surface2 }]}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => onChange(option.value)}
              style={[
                styles.segment,
                selected && {
                  backgroundColor: scheme === 'light' ? colors.accentSoft : colors.surface,
                  borderColor: colors.borderStrong,
                  borderWidth: 1,
                },
              ]}
            >
              <AppText
                variant="label"
                color={selected && scheme === 'light' ? colors.accentHover : selected ? colors.text : colors.textMuted}
                style={{ fontWeight: selected ? '700' : '500' }}
              >
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// CMP-22
export function ScreenHeader({
  title,
  onBack,
  right,
  large = false,
}: {
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
  large?: boolean;
}) {
  return (
    <View style={styles.header}>
      {onBack ? <IconButton icon="chevron-back" label={copy.action.back} onPress={onBack} /> : null}
      <View style={styles.flex}>
        {title ? (
          <AppText variant={large ? 'h1' : 'h2'} accessibilityRole="header" numberOfLines={1}>
            {title}
          </AppText>
        ) : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );
}

// CMP-27
export function SectionHeader({
  title,
  count,
  actionLabel,
  actionA11y,
  onAction,
}: {
  title: string;
  count?: number;
  actionLabel?: string;
  actionA11y?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="h3" accessibilityRole="header">
        {title}
      </AppText>
      {count !== undefined ? (
        <AppText variant="caption" muted>
          {count}
        </AppText>
      ) : null}
      <View style={styles.flex} />
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionA11y ?? actionLabel}
          onPress={onAction}
          style={styles.linkHit}
        >
          <AppText variant="label" color={colors.accent}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  button: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonCompact: { minHeight: 44, paddingVertical: spacing.sm },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  field: { gap: spacing.xs + 2 },
  input: { minHeight: 48, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  inputMultiline: { minHeight: 96, paddingTop: spacing.md },
  fieldFoot: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  errorRow: { flexDirection: 'row', gap: spacing.xs, alignItems: 'center' },
  chipHit: { minHeight: 44, justifyContent: 'center' },
  chip: {
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    alignSelf: 'flex-start',
  },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill },
  checkboxHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  checkbox: { borderRadius: radius.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  underline: { textDecorationLine: 'underline' },
  skeletonWrap: { gap: spacing.md },
  centerBlock: { alignItems: 'center', padding: spacing.xxl, gap: spacing.md },
  centerText: { textAlign: 'center' },
  stateAction: { alignSelf: 'stretch' },
  errorIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  segTrack: { flexDirection: 'row', borderRadius: radius.md, padding: spacing.xs, gap: spacing.xs },
  segment: { flex: 1, minHeight: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  linkHit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg },
});
