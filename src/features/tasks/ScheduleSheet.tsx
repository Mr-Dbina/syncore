import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText, Checkbox, DogMark, SectionHeader } from '@/components/ui';
import { copy, fmt } from '@/lib/copy';
import { formatDueTime, pad2, parseLocalDate } from '@/lib/dates';
import { radius, spacing, useTheme, type ThemeColors } from '@/theme';
import type { Task } from '@/types/domain';

import { buildTimeline, dayOfMonth, splitAgenda } from './taskLists';

const SPRING = { duration: 350, dampingRatio: 1 };
const FLICK = 500;
const PREVIEW_COUNT = 2;

export function priorityBar(task: Task, colors: ThemeColors): string {
  return { high: colors.danger, medium: colors.warning, low: colors.success }[task.priority];
}

// Dog handle, title, date strip, and room for the raised add button: the least the collapsed sheet can show.
const MIN_PEEK = 160;
const MAX_PEEK = 340;

// How much of the sheet shows on Home while it is collapsed: whatever the cards above it leave free.
export function schedulePeek(height: number, cardsBottom: number): number {
  return Math.round(Math.max(MIN_PEEK, Math.min(MAX_PEEK, height - cardsBottom - spacing.sm)));
}

function DateStrip({
  days,
  selected,
  onSelect,
}: {
  days: string[];
  selected: string;
  onSelect: (day: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.days}
    >
      {days.map((day) => {
        const active = day === selected;
        const date = parseLocalDate(day);
        const ink = active ? colors.onAccent : colors.text;
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityLabel={new Intl.DateTimeFormat(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            }).format(date)}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(day)}
            style={[styles.day, { backgroundColor: active ? colors.accent : colors.surface2 }]}
          >
            <AppText variant="caption" color={active ? ink : colors.textMuted}>
              {new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date).toUpperCase()}
            </AppText>
            <AppText variant="numeric" color={ink}>
              {pad2(dayOfMonth(day))}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function ScheduleItem({ task, onOpen, onToggle }: { task: Task; onOpen: () => void; onToggle: () => void }) {
  const { colors } = useTheme();
  const done = task.status === 'done';
  return (
    <View style={[styles.item, { backgroundColor: colors.surface2 }]}>
      <View style={[styles.bar, { backgroundColor: priorityBar(task, colors) }]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={fmt(copy.task.cardLabel, {
          title: task.title,
          priority: copy.task.priority[task.priority],
          due: task.dueTime ? fmt(copy.task.due, { date: formatDueTime(task.dueTime) }) : copy.calendar.anytime,
          status: copy.task.status[task.status],
        })}
        onPress={onOpen}
        style={({ pressed }) => [styles.itemBody, pressed && styles.pressed]}
      >
        <AppText variant="label" numberOfLines={2} muted={done} style={done ? styles.strike : undefined}>
          {task.title}
        </AppText>
        <AppText variant="caption" muted>
          {task.dueTime ? formatDueTime(task.dueTime) : copy.calendar.anytime} · {copy.task.priority[task.priority]}
        </AppText>
      </Pressable>
      <Checkbox
        checked={done}
        label={fmt(done ? copy.task.markIncomplete : copy.task.markComplete, { title: task.title })}
        onPress={onToggle}
      />
    </View>
  );
}

// Schedule card on Home. The dog handle expands it into the day timeline; dragging the top does the same.
export function ScheduleSheet({
  height,
  peek,
  days,
  tasks,
  selected,
  expanded,
  onSelect,
  onExpandedChange,
  onOpen,
  onToggle,
}: {
  height: number;
  peek: number;
  days: string[];
  tasks: Task[];
  selected: string;
  expanded: boolean;
  onSelect: (day: string) => void;
  onExpandedChange: (expanded: boolean) => void;
  onOpen: (task: Task) => void;
  onToggle: (task: Task) => void;
}) {
  const { colors } = useTheme();
  const [dragging, setDragging] = useState(false);
  const travel = height - peek;
  // 0 is collapsed, 1 is expanded.
  const progress = useSharedValue(expanded ? 1 : 0);
  const dragStart = useSharedValue(0);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.get()) * travel }] }));

  useEffect(() => {
    progress.set(withSpring(expanded ? 1 : 0, SPRING));
  }, [expanded, progress]);

  const pan = usePanGesture({
    testID: 'schedule-pan',
    // Small movements stay taps on the dog handle.
    activeOffsetY: [-8, 8],
    onActivate: () => {
      'worklet';
      dragStart.set(progress.get());
      scheduleOnRN(setDragging, true);
    },
    onUpdate: (event) => {
      'worklet';
      progress.set(Math.min(1, Math.max(0, dragStart.get() - event.translationY / travel)));
    },
    onDeactivate: (event) => {
      'worklet';
      const open = Math.abs(event.velocityY) > FLICK ? event.velocityY < 0 : progress.get() > 0.5;
      progress.set(withSpring(open ? 1 : 0, { ...SPRING, velocity: -event.velocityY / travel }));
      scheduleOnRN(setDragging, false);
      scheduleOnRN(onExpandedChange, open);
    },
  });

  const day = tasks.filter((task) => task.dueDate === selected);
  const { timed, anytime } = splitAgenda(day);
  const agenda = [...timed, ...anytime];
  const showTimeline = expanded || dragging;
  const item = (task: Task) => (
    <ScheduleItem key={task.id} task={task} onOpen={() => onOpen(task)} onToggle={() => onToggle(task)} />
  );

  return (
    <Animated.View
      testID="schedule-sheet"
      style={[styles.sheet, { height, backgroundColor: colors.surface, borderColor: colors.border }, slide]}
    >
      <GestureDetector gesture={pan}>
        <View collapsable={false}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={expanded ? copy.schedule.close : copy.schedule.open}
            accessibilityState={{ expanded }}
            onPress={() => onExpandedChange(!expanded)}
            style={({ pressed }) => [styles.handle, pressed && styles.pressed]}
          >
            <DogMark size={48} />
          </Pressable>
          <View style={styles.titleRow}>
            <AppText variant="h2" accessibilityRole="header" style={styles.flex}>
              {copy.schedule.title}
            </AppText>
            {day.length > 0 ? (
              <AppText variant="bodySmall" muted>
                {fmt(copy.schedule.progress, {
                  done: day.filter((task) => task.status === 'done').length,
                  total: day.length,
                })}
              </AppText>
            ) : null}
          </View>
        </View>
      </GestureDetector>
      <DateStrip days={days} selected={selected} onSelect={onSelect} />
      {showTimeline ? (
        <ScrollView style={styles.flex} contentContainerStyle={styles.timeline}>
          {day.length === 0 ? (
            <AppText variant="bodySmall" muted>
              {copy.schedule.empty}
            </AppText>
          ) : null}
          {anytime.length > 0 ? (
            <View style={styles.list}>
              <SectionHeader title={copy.calendar.anytime} count={anytime.length} />
              {anytime.map(item)}
            </View>
          ) : null}
          {buildTimeline(timed).map(({ hour, tasks: hourTasks }) => (
            <View key={hour} style={styles.hourRow}>
              <AppText variant="caption" muted style={styles.hourLabel}>
                {formatDueTime(`${pad2(hour)}:00`)}
              </AppText>
              <View style={[styles.hourBody, { borderTopColor: colors.border }]}>{hourTasks.map(item)}</View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.preview}>
          {agenda.length === 0 ? (
            <AppText variant="bodySmall" muted>
              {copy.schedule.empty}
            </AppText>
          ) : null}
          {agenda.slice(0, PREVIEW_COUNT).map(item)}
          {agenda.length > PREVIEW_COUNT ? (
            <AppText variant="caption" muted>
              {fmt(copy.schedule.more, { count: agenda.length - PREVIEW_COUNT })}
            </AppText>
          ) : null}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  sheet: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
  },
  handle: { alignSelf: 'center', paddingTop: spacing.xs, paddingHorizontal: spacing.xxl },
  titleRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  strip: { flexGrow: 0 },
  days: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  day: { width: 52, minHeight: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2 },
  preview: { padding: spacing.lg, paddingTop: spacing.md, gap: spacing.sm },
  timeline: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xs },
  list: { gap: spacing.sm, paddingBottom: spacing.md },
  hourRow: { flexDirection: 'row', gap: spacing.sm },
  hourLabel: { width: 64, textAlign: 'right' },
  hourBody: {
    flex: 1,
    minHeight: 56,
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  item: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, overflow: 'hidden' },
  bar: { width: 4, alignSelf: 'stretch' },
  itemBody: { flex: 1, minHeight: 52, justifyContent: 'center', paddingVertical: spacing.sm, paddingLeft: spacing.md },
  strike: { textDecorationLine: 'line-through' },
});
