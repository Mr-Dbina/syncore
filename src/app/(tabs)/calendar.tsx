import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TaskCard } from '@/components/TaskCard';
import {
  AppButton,
  AppText,
  EmptyState,
  ErrorState,
  IconButton,
  InlineBanner,
  ScreenHeader,
  SectionHeader,
  Skeleton,
  SkeletonBlock,
} from '@/components/ui';
import { replaceTask, useFocusLoad, useToggleTask } from '@/features/tasks/hooks';
import { buildMonthGrid, shiftMonth, splitAgenda } from '@/features/tasks/taskLists';
import { listMonth, MONTH_LIMIT } from '@/features/tasks/taskService';
import { copy, fmt } from '@/lib/copy';
import { formatDueDate, formatDueTime, monthRange, parseLocalDate, todayLocalDate } from '@/lib/dates';
import { radius, spacing, textStyles, useTheme } from '@/theme';
import type { Task } from '@/types/domain';

// Monday-first short weekday labels in the device locale (2024-01-01 was a Monday).
const WEEKDAYS = Array.from({ length: 7 }, (_, index) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(new Date(2024, 0, 1 + index)),
);

export default function CalendarScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const today = todayLocalDate();
  const now = parseLocalDate(today);
  const [month, setMonth] = useState({ year: now.getFullYear(), monthIndex: now.getMonth() });
  const [selected, setSelected] = useState(today);
  const range = monthRange(month.year, month.monthIndex);
  const loaded = useFocusLoad(
    async (uid) => ({
      key: `${month.year}-${month.monthIndex}`,
      tasks: await listMonth(uid, range.firstDay, range.lastDay),
    }),
    [range.firstDay, range.lastDay],
  );
  const { setData } = loaded;
  const applyTask = useCallback(
    (next: Task) => setData((current) => (current ? { ...current, tasks: replaceTask(current.tasks, next) } : current)),
    [setData],
  );
  const toggle = useToggleTask(applyTask, loaded.refresh);

  const monthKey = `${month.year}-${month.monthIndex}`;
  const fresh = loaded.data?.key === monthKey;
  const tasks = useMemo(() => loaded.data?.tasks ?? [], [loaded.data]);
  const byDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      if (!task.dueDate) continue;
      map.set(task.dueDate, [...(map.get(task.dueDate) ?? []), task]);
    }
    return map;
  }, [tasks]);
  const grid = buildMonthGrid(month.year, month.monthIndex);
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
    new Date(month.year, month.monthIndex, 1),
  );
  const agenda = splitAgenda(fresh ? (byDate.get(selected) ?? []) : []);

  const go = (delta: number) => {
    const next = shiftMonth(month.year, month.monthIndex, delta);
    setMonth(next);
    const first = monthRange(next.year, next.monthIndex).firstDay;
    setSelected(today.startsWith(first.slice(0, 7)) ? today : first);
  };
  const goToday = () => {
    setMonth({ year: now.getFullYear(), monthIndex: now.getMonth() });
    setSelected(today);
  };
  const open = (task: Task) => router.push({ pathname: '/task/[id]', params: { id: task.id } });
  const firstLoad = loaded.status === 'loading' && !loaded.data;
  const switching = !fresh && !firstLoad && loaded.status !== 'error';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loaded.refreshing}
            onRefresh={() => void loaded.refresh()}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        <ScreenHeader large title={copy.calendar.title} />
        <View style={styles.monthBar}>
          <IconButton icon="chevron-back" label={copy.calendar.prevMonth} onPress={() => go(-1)} />
          <View style={styles.monthTitle}>
            <AppText variant="h3" accessibilityRole="header" accessibilityLiveRegion="polite">
              {monthLabel}
            </AppText>
            {switching ? (
              <ActivityIndicator
                size="small"
                color={colors.accent}
                accessibilityLabel={fmt(copy.calendar.monthLoading, { month: monthLabel })}
              />
            ) : null}
          </View>
          <IconButton icon="chevron-forward" label={copy.calendar.nextMonth} onPress={() => go(1)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.calendar.today}
            onPress={goToday}
            style={[styles.todayPill, { borderColor: colors.accent }]}
          >
            <AppText variant="label" color={colors.accent}>
              {copy.calendar.today}
            </AppText>
          </Pressable>
        </View>

        {loaded.status === 'error' && !fresh ? (
          <ErrorState
            title={copy.calendar.errorTitle}
            body={copy.calendar.errorBody}
            onRetry={() => void loaded.retry()}
          />
        ) : firstLoad ? (
          <Skeleton label={copy.calendar.loading}>
            <SkeletonBlock height={300} />
            <SkeletonBlock height={84} />
          </Skeleton>
        ) : (
          <>
            <View style={[styles.gridCard, { backgroundColor: colors.surface, opacity: switching ? 0.5 : 1 }]}>
              <View style={styles.week} importantForAccessibility="no-hide-descendants">
                {WEEKDAYS.map((label) => (
                  <AppText key={label} variant="caption" muted style={styles.weekday}>
                    {label}
                  </AppText>
                ))}
              </View>
              {grid.map((row, rowIndex) => (
                <View key={rowIndex} style={styles.week}>
                  {row.map((cell, cellIndex) => {
                    if (!cell.date) return <View key={cellIndex} style={styles.cell} />;
                    const date = cell.date;
                    const count = fresh ? (byDate.get(date)?.length ?? 0) : 0;
                    const isSelected = date === selected;
                    const isToday = date === today;
                    const longDate = new Intl.DateTimeFormat(undefined, {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    }).format(parseLocalDate(date));
                    const label = fmt(
                      count === 0
                        ? copy.calendar.cellNone
                        : count === 1
                          ? copy.calendar.cellOneTask
                          : copy.calendar.cellTasks,
                      { date: longDate, count },
                    );
                    return (
                      <Pressable
                        key={date}
                        accessibilityRole="button"
                        accessibilityLabel={isToday ? `${label}. ${copy.calendar.todayHint}` : label}
                        accessibilityState={{ selected: isSelected }}
                        onPress={() => setSelected(date)}
                        style={styles.cell}
                      >
                        <View
                          style={[
                            styles.dayCircle,
                            isSelected && { backgroundColor: colors.accent },
                            isToday && !isSelected && { borderColor: colors.accent, borderWidth: 1.5 },
                          ]}
                        >
                          <AppText style={textStyles.numeric} color={isSelected ? colors.onAccent : colors.text}>
                            {cell.day}
                          </AppText>
                        </View>
                        <View style={styles.dotRow}>
                          {count > 0 ? <View style={[styles.dot, { backgroundColor: colors.accent }]} /> : null}
                          {count > 3 ? (
                            <AppText variant="caption" color={colors.accent} style={styles.plus}>
                              +
                            </AppText>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
            {fresh && tasks.length >= MONTH_LIMIT ? <InlineBanner text={copy.calendar.limit} /> : null}

            <AppText variant="h2" accessibilityRole="header">
              {formatDueDate(selected)}
            </AppText>
            {!fresh ? null : agenda.timed.length + agenda.anytime.length === 0 ? (
              <EmptyState
                title={copy.calendar.emptyTitle}
                body={fmt(copy.calendar.emptyBody, { date: formatDueDate(selected) })}
                actionLabel={copy.calendar.emptyCta}
                onAction={() => router.push({ pathname: '/new-task', params: { dueDate: selected } })}
              />
            ) : (
              <View style={styles.agenda}>
                {agenda.timed.map((task) => (
                  <View key={task.id} style={styles.railRow}>
                    <AppText variant="numeric" muted style={styles.railTime}>
                      {formatDueTime(task.dueTime ?? '')}
                    </AppText>
                    <View style={[styles.rail, { backgroundColor: colors.border }]} />
                    <View style={styles.flex}>
                      <TaskCard
                        compact
                        task={task}
                        today={today}
                        onPress={() => open(task)}
                        onToggle={() => void toggle(task)}
                      />
                    </View>
                  </View>
                ))}
                {agenda.anytime.length > 0 ? (
                  <View style={styles.anytime}>
                    <SectionHeader title={copy.calendar.anytime} count={agenda.anytime.length} />
                    {agenda.anytime.map((task) => (
                      <TaskCard
                        compact
                        key={task.id}
                        task={task}
                        today={today}
                        onPress={() => open(task)}
                        onToggle={() => void toggle(task)}
                      />
                    ))}
                  </View>
                ) : null}
                <AppButton
                  label={copy.calendar.emptyCta}
                  variant="ghost"
                  icon="add"
                  onPress={() => router.push({ pathname: '/new-task', params: { dueDate: selected } })}
                />
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl * 2, gap: spacing.lg },
  monthBar: { flexDirection: 'row', alignItems: 'center' },
  monthTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  todayPill: {
    minHeight: 36,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  gridCard: { borderRadius: radius.lg, padding: spacing.sm },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: spacing.xs },
  cell: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center' },
  dayCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dotRow: { height: 8, flexDirection: 'row', alignItems: 'center', gap: 2 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  plus: { lineHeight: 10 },
  agenda: { gap: spacing.md },
  railRow: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm },
  railTime: { width: 64, paddingTop: spacing.lg, textAlign: 'right' },
  rail: { width: 2, borderRadius: 1 },
  anytime: { gap: spacing.sm },
});
