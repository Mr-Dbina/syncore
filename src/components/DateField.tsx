import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { copy } from '@/lib/copy';
import { formatDueDate, formatDueTime, formatLongDate, pad2, parseLocalDate, toLocalDateString } from '@/lib/dates';
import { radius, spacing, useTheme } from '@/theme';

import { BottomSheet } from './overlays';
import { AppButton, AppText, IconButton } from './ui';

// CMP-20. Stores YYYY-MM-DD and HH:mm; the native picker formats for display.
export function DateField({
  mode,
  label,
  value,
  emptyText,
  onChange,
  disabled = false,
  helper,
  clearLabel,
  showYear = false,
}: {
  mode: 'date' | 'time';
  label: string;
  value: string | null;
  emptyText: string;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  helper?: string;
  clearLabel: string;
  showYear?: boolean;
}) {
  const { colors, scheme } = useTheme();
  const [iosOpen, setIosOpen] = useState(false);
  const [iosDraft, setIosDraft] = useState<Date>(new Date());

  const current = (): Date => {
    if (mode === 'date') return value ? parseLocalDate(value) : new Date();
    const date = new Date();
    if (value) {
      const [hour, minute] = value.split(':').map(Number);
      date.setHours(hour ?? 9, minute ?? 0, 0, 0);
    } else {
      date.setHours(9, 0, 0, 0);
    }
    return date;
  };

  const commit = (date: Date) =>
    onChange(mode === 'date' ? toLocalDateString(date) : `${pad2(date.getHours())}:${pad2(date.getMinutes())}`);

  const open = () => {
    if (disabled) return;
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        mode,
        value: current(),
        is24Hour: true,
        onChange: (event: DateTimePickerEvent, date?: Date) => {
          if (event.type === 'set' && date) commit(date);
        },
      });
    } else {
      setIosDraft(current());
      setIosOpen(true);
    }
  };

  const formatDate = showYear ? formatLongDate : formatDueDate;
  const display = value ? (mode === 'date' ? formatDate(value) : formatDueTime(value)) : emptyText;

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
          onPress={open}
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
      {Platform.OS !== 'android' ? (
        <BottomSheet visible={iosOpen} onDismiss={() => setIosOpen(false)} title={label}>
          <DateTimePicker
            mode={mode}
            value={iosDraft}
            display={mode === 'date' ? 'inline' : 'spinner'}
            themeVariant={scheme}
            onChange={(_event, date) => date && setIosDraft(date)}
          />
          <AppButton
            label={copy.action.done}
            onPress={() => {
              commit(iosDraft);
              setIosOpen(false);
            }}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, flex: 1 },
  flex: { flex: 1 },
  row: { minHeight: 56, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  press: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
});
