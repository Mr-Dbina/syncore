import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { projectTint } from '@/features/projects/projectTint';
import { useProjects } from '@/features/projects/ProjectsProvider';
import { subtaskProgress } from '@/features/tasks/taskLists';
import { copy, fmt } from '@/lib/copy';
import { formatDueDate, formatDueTime, isOverdue, todayLocalDate } from '@/lib/dates';
import { radius, spacing, useTheme } from '@/theme';
import type { Task } from '@/types/domain';

import { AppText, Checkbox, PriorityPill } from './ui';

export function TaskCard({
  task,
  onPress,
  onToggle,
  compact = false,
  today = todayLocalDate(),
}: {
  task: Task;
  onPress: () => void;
  onToggle: () => void;
  compact?: boolean;
  today?: string;
}) {
  const { colors, scheme } = useTheme();
  const { byId } = useProjects();
  const done = task.status === 'done';
  const overdue = isOverdue(task, today);
  const project = task.projectId ? byId.get(task.projectId) : undefined;
  const progress = subtaskProgress(task);
  const dueText = task.dueDate
    ? fmt(copy.task.due, {
        date: formatDueDate(task.dueDate) + (task.dueTime ? ` ${formatDueTime(task.dueTime)}` : ''),
      })
    : copy.task.noDue;
  const label = fmt(copy.task.cardLabel, {
    title: task.title,
    priority: copy.task.priority[task.priority],
    due: overdue ? `${copy.tasks.overdueMarker}, ${dueText}` : dueText,
    status: copy.task.status[task.status],
  });
  const syncIcon =
    task.calendar.enabled && task.calendar.syncStatus === 'synced'
      ? { name: 'cloud-done-outline' as const, color: colors.success }
      : task.calendar.enabled && task.calendar.syncStatus === 'pending'
        ? { name: 'cloud-upload-outline' as const, color: colors.warning }
        : task.calendar.enabled && task.calendar.syncStatus === 'error'
          ? { name: 'cloud-offline-outline' as const, color: colors.danger }
          : null;

  return (
    <View
      style={[styles.card, { backgroundColor: done ? colors.surface2 : colors.surface, borderColor: colors.border }]}
    >
      <Checkbox
        checked={done}
        label={fmt(done ? copy.task.markIncomplete : copy.task.markComplete, { title: task.title })}
        onPress={onToggle}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [styles.body, pressed && { opacity: 0.7 }]}
      >
        <View style={styles.content}>
          <AppText variant="h3" numberOfLines={2} muted={done} style={done ? styles.strike : undefined}>
            {task.title}
          </AppText>
          <View style={styles.meta}>
            {overdue ? <PriorityPill overdue /> : null}
            <PriorityPill priority={task.priority} />
            {task.dueDate && !compact ? (
              <View style={[styles.chip, { backgroundColor: colors.surface2 }]}>
                <Ionicons name="calendar-outline" size={12} color={overdue ? colors.dangerInk : colors.textMuted} />
                <AppText variant="caption" color={overdue ? colors.dangerInk : colors.textMuted}>
                  {formatDueDate(task.dueDate)}
                </AppText>
              </View>
            ) : null}
            {task.dueTime ? (
              <View style={[styles.chip, { backgroundColor: colors.surface2 }]}>
                <Ionicons name="time-outline" size={12} color={colors.textMuted} />
                <AppText variant="caption" muted>
                  {formatDueTime(task.dueTime)}
                </AppText>
              </View>
            ) : null}
            {project && !compact ? (
              <View style={styles.chip}>
                <View style={[styles.dot, { backgroundColor: projectTint(project.id, scheme).ink }]} />
                <AppText variant="caption" muted numberOfLines={1} style={styles.projectName}>
                  {project.name}
                </AppText>
              </View>
            ) : null}
            {progress.total > 0 ? (
              <View style={styles.chip}>
                <Ionicons name="checkbox-outline" size={12} color={colors.textMuted} />
                <AppText variant="caption" muted>
                  {fmt(copy.task.subtaskCount, progress)}
                </AppText>
              </View>
            ) : null}
            {syncIcon ? <Ionicons name={syncIcon.name} size={16} color={syncIcon.color} /> : null}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.sm,
    paddingRight: spacing.md,
    paddingLeft: spacing.xs,
  },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  content: { flex: 1, gap: spacing.sm },
  strike: { textDecorationLine: 'line-through' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs + 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  projectName: { maxWidth: 140 },
});
