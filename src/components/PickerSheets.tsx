import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { buildMonthGrid, shiftMonth } from '@/features/tasks/taskLists';
import { copy } from '@/lib/copy';
import {
  addDays,
  formatDueDate,
  formatDueTime,
  isValidDateString,
  monthRange,
  pad2,
  parseLocalDate,
  todayLocalDate,
  WEEKDAYS,
} from '@/lib/dates';
import { radius, spacing, textStyles, useTheme } from '@/theme';

import { BottomSheet } from './overlays';
import { AppButton, AppText, FilterChip, IconButton } from './ui';

interface PickerSheetProps {
  visible: boolean;
  title: string;
  value: string | null;
  onCancel: () => void;
  onConfirm: (value: string) => void;
}

function PickerFooter({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <View style={styles.footer}>
      <AppButton label={copy.action.cancel} variant="secondary" onPress={onCancel} style={styles.flex} />
      <AppButton label={copy.picker.confirm} onPress={onConfirm} style={styles.flex} />
    </View>
  );
}

export function DatePickerSheet({ visible, title, value, onCancel, onConfirm }: PickerSheetProps) {
  const { colors } = useTheme();
  const today = todayLocalDate();
  const [draft, setDraft] = useState(value ?? today);
  const [month, setMonth] = useState(() => {
    const date = parseLocalDate(value ?? today);
    return { year: date.getFullYear(), monthIndex: date.getMonth() };
  });
  const pick = (date: string) => {
    const parsed = parseLocalDate(date);
    setDraft(date);
    setMonth({ year: parsed.getFullYear(), monthIndex: parsed.getMonth() });
  };
  const previous = shiftMonth(month.year, month.monthIndex, -1);
  const next = shiftMonth(month.year, month.monthIndex, 1);
  const allowed = (target: typeof month) => isValidDateString(monthRange(target.year, target.monthIndex).firstDay);
  const chips = [
    { label: copy.picker.today, date: today },
    { label: copy.picker.tomorrow, date: addDays(today, 1) },
    { label: copy.picker.nextWeek, date: addDays(today, 7) },
  ];

  return (
    <BottomSheet
      visible={visible}
      title={title}
      onDismiss={onCancel}
      footer={<PickerFooter onCancel={onCancel} onConfirm={() => onConfirm(draft)} />}
    >
      <View style={styles.chips}>
        {chips.map((chip) => (
          <FilterChip
            key={chip.label}
            label={chip.label}
            selected={draft === chip.date}
            onPress={() => pick(chip.date)}
          />
        ))}
      </View>
      <View style={[styles.panel, { backgroundColor: colors.surface2 }]}>
        <View style={styles.monthBar}>
          <IconButton
            icon="chevron-back"
            label={copy.calendar.prevMonth}
            disabled={!allowed(previous)}
            onPress={() => setMonth(previous)}
          />
          <AppText variant="h3" accessibilityLiveRegion="polite" style={styles.monthTitle}>
            {new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
              new Date(month.year, month.monthIndex, 1),
            )}
          </AppText>
          <IconButton
            icon="chevron-forward"
            label={copy.calendar.nextMonth}
            disabled={!allowed(next)}
            onPress={() => setMonth(next)}
          />
        </View>
        <View style={styles.week} importantForAccessibility="no-hide-descendants">
          {WEEKDAYS.map((label) => (
            <AppText key={label} variant="caption" muted style={styles.weekday}>
              {label}
            </AppText>
          ))}
        </View>
        {buildMonthGrid(month.year, month.monthIndex).map((row, rowIndex) => (
          <View key={rowIndex} style={styles.week}>
            {row.map((cell, cellIndex) => {
              const { date } = cell;
              if (!date) return <View key={cellIndex} style={styles.cell} />;
              const selected = date === draft;
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(
                    parseLocalDate(date),
                  )}
                  accessibilityState={{ selected }}
                  onPress={() => setDraft(date)}
                  style={styles.cell}
                >
                  <View
                    style={[
                      styles.day,
                      selected && { backgroundColor: colors.accent },
                      date === today && !selected && { borderColor: colors.accent, borderWidth: 1.5 },
                    ]}
                  >
                    <AppText style={textStyles.numeric} color={selected ? colors.onAccent : colors.text}>
                      {cell.day}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <AppText variant="label" accessibilityLiveRegion="polite" style={styles.center}>
        {formatDueDate(draft)}
      </AppText>
    </BottomSheet>
  );
}

const PRESETS = ['09:00', '13:00', '18:00'];
const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = Array.from({ length: 60 }, (_, minute) => minute);
const OPTION_HEIGHT = 44;

function Column<T extends string | number>({
  label,
  options,
  value,
  format,
  onChange,
}: {
  label: string;
  options: T[];
  value: T;
  format: (option: T) => string;
  onChange: (option: T) => void;
}) {
  const { colors } = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // One option stays visible above the selected one.
  const offset = Math.max(0, options.indexOf(value) - 1) * OPTION_HEIGHT;
  const first = useRef(true);
  useEffect(() => {
    scroll.current?.scrollTo({ y: offset, animated: !first.current });
    first.current = false;
  }, [offset]);
  return (
    <View style={styles.flex}>
      <AppText variant="caption" muted style={styles.center}>
        {label}
      </AppText>
      <ScrollView
        ref={scroll}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        onLayout={() => scroll.current?.scrollTo({ y: offset, animated: false })}
        style={[styles.column, { backgroundColor: colors.surface2 }]}
      >
        {options.map((option) => {
          const selected = option === value;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={`${label} ${format(option)}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(option)}
              style={[styles.option, selected && { backgroundColor: colors.accent }]}
            >
              <AppText variant="h3" color={selected ? colors.onAccent : colors.text}>
                {format(option)}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function TimePickerSheet({ visible, title, value, onCancel, onConfirm }: PickerSheetProps) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState(value ?? PRESETS[0]);
  const [hour, minute] = draft.split(':').map(Number);
  const set = (hour12: number, nextMinute: number, pm: boolean) =>
    setDraft(`${pad2((hour12 % 12) + (pm ? 12 : 0))}:${pad2(nextMinute)}`);
  const hour12 = hour % 12 || 12;
  const pm = hour >= 12;

  return (
    <BottomSheet
      visible={visible}
      title={title}
      onDismiss={onCancel}
      footer={<PickerFooter onCancel={onCancel} onConfirm={() => onConfirm(draft)} />}
    >
      <AppText variant="display" color={colors.accent} accessibilityLiveRegion="polite" style={styles.center}>
        {formatDueTime(draft)}
      </AppText>
      <View style={styles.chips}>
        {PRESETS.map((preset) => (
          <FilterChip
            key={preset}
            label={formatDueTime(preset)}
            selected={draft === preset}
            onPress={() => setDraft(preset)}
          />
        ))}
      </View>
      <View style={styles.columns}>
        <Column
          label={copy.picker.hour}
          options={HOURS}
          value={hour12}
          format={String}
          onChange={(next) => set(next, minute, pm)}
        />
        <Column
          label={copy.picker.minute}
          options={MINUTES}
          value={minute}
          format={pad2}
          onChange={(next) => set(hour12, next, pm)}
        />
        <Column
          label={copy.picker.period}
          options={['AM', 'PM']}
          value={pm ? 'PM' : 'AM'}
          format={String}
          onChange={(next) => set(hour12, minute, next === 'PM')}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  footer: { flexDirection: 'row', gap: spacing.md, paddingTop: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.sm },
  panel: { borderRadius: radius.xl, padding: spacing.sm },
  monthBar: { flexDirection: 'row', alignItems: 'center' },
  monthTitle: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: spacing.xs },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  columns: { flexDirection: 'row', gap: spacing.sm },
  // Four and a half options, so the cut-off one shows that the column scrolls.
  column: { height: OPTION_HEIGHT * 4.5, borderRadius: radius.lg, marginTop: spacing.xs, flexGrow: 0 },
  option: { height: OPTION_HEIGHT, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
});
