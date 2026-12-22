import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { formatDueDate, formatDueTime } from '@/lib/dates';
import { radius, spacing, useTheme } from '@/theme';

import { DatePickerSheet, TimePickerSheet } from './PickerSheets';
import { AppText, IconButton } from './ui';

// CMP-20. Stores YYYY-MM-DD and HH:mm.
export function DateField({
  mode,
  label,
  value,
  emptyText,
  onChange,
  disabled = false,
  helper,
  clearLabel,
}: {
  mode: 'date' | 'time';
  label: string;
  value: string | null;
  emptyText: string;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  helper?: string;
  clearLabel: string;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  // A new key per opening starts the sheet from the saved value, not the last cancelled one.
  const [opening, setOpening] = useState(0);
  const Sheet = mode === 'date' ? DatePickerSheet : TimePickerSheet;
  const display = value ? (mode === 'date' ? formatDueDate(value) : formatDueTime(value)) : emptyText;

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.row,
          { backgroundColor: colors.surface, borderColor: colors.borderStrong, opacity: disabled ? 0.6 : 1 },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${display}`}
          accessibilityHint={disabled ? helper : undefined}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => {
            Keyboard.dismiss();
            setOpening((count) => count + 1);
            setOpen(true);
          }}
          style={styles.press}
        >
          <Ionicons name={mode === 'date' ? 'calendar-outline' : 'time-outline'} size={20} color={colors.textMuted} />
          <View style={styles.flex}>
            <AppText variant="caption" muted>
              {label}
            </AppText>
            <AppText variant="body" muted={!value}>
              {display}
            </AppText>
          </View>
        </Pressable>
        {value && !disabled ? (
          <IconButton icon="close-circle" label={clearLabel} onPress={() => onChange(null)} />
        ) : null}
      </View>
      {disabled && helper ? (
        <AppText variant="bodySmall" muted>
          {helper}
        </AppText>
      ) : null}
      <Sheet
        key={opening}
        visible={open}
        title={label}
        value={value}
        onCancel={() => setOpen(false)}
        onConfirm={(next) => {
          onChange(next);
          setOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, flex: 1 },
  flex: { flex: 1 },
  row: { minHeight: 56, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  press: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
});
