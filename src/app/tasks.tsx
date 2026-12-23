import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TaskCard } from '@/components/TaskCard';
import {
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  InlineBanner,
  ScreenHeader,
  SectionHeader,
  Skeleton,
  SkeletonBlock,
} from '@/components/ui';
import { replaceTask, useFocusLoad, useToggleTask } from '@/features/tasks/hooks';
import { groupByDueDate, type DateGroup, type StatusFilter } from '@/features/tasks/taskLists';
import { listTasks } from '@/features/tasks/taskService';
import { copy, fmt } from '@/lib/copy';
import { formatDueDate, todayLocalDate } from '@/lib/dates';
import { spacing, useTheme } from '@/theme';
import type { Task } from '@/types/domain';

const FILTERS: StatusFilter[] = ['all', 'todo', 'in_progress', 'done'];

function groupTitle(group: DateGroup): string {
  if ((group.key === 'upcoming' || group.key === 'past') && group.date) return formatDueDate(group.date);
  return copy.tasks.group[group.key as keyof typeof copy.tasks.group];
}

export default function AllTasksScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { status } = useLocalSearchParams<{ status?: string }>();
  const [filter, setFilter] = useState<StatusFilter>(FILTERS.find((value) => value === status) ?? 'all');
  const today = todayLocalDate();
  const loaded = useFocusLoad((uid) => listTasks(uid, { status: filter }), [filter]);
  const { setData } = loaded;
  const applyTask = useCallback(
    (next: Task) => setData((current) => (current ? { ...current, tasks: replaceTask(current.tasks, next) } : current)),
    [setData],
  );
  const toggle = useToggleTask(applyTask, loaded.refresh);
  const tasks = loaded.data?.tasks ?? [];
  const count = tasks.length === 1 ? copy.tasks.countOne : fmt(copy.tasks.count, { count: tasks.length });

  let body;
  if (loaded.status === 'loading') {
    body = (
      <Skeleton label={copy.tasks.loading}>
        <SkeletonBlock height={84} />
        <SkeletonBlock height={84} />
        <SkeletonBlock height={84} />
      </Skeleton>
    );
  } else if (loaded.status === 'error') {
    body = <ErrorState title={copy.tasks.errorTitle} body={copy.tasks.errorBody} onRetry={() => void loaded.retry()} />;
  } else if (tasks.length === 0) {
    const empty = copy.tasks.empty[filter];
    body = (
      <EmptyState
        title={empty.title}
        body={empty.body}
        actionLabel={filter === 'all' ? copy.action.addTask : undefined}
        onAction={filter === 'all' ? () => router.push('/new-task') : undefined}
      />
    );
  } else {
    body = (
      <>
        {loaded.data?.truncated ? <InlineBanner text={copy.tasks.limitBanner} /> : null}
        {groupByDueDate(tasks, today).map((group) => (
          <View key={`${group.key}-${group.date ?? ''}`} style={styles.section}>
            <SectionHeader title={groupTitle(group)} count={group.tasks.length} />
            {group.tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                today={today}
                onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
                onToggle={() => void toggle(task)}
              />
            ))}
          </View>
        ))}
      </>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.top}>
        <ScreenHeader title={copy.tasks.title} onBack={() => router.back()} />
        {loaded.status === 'ready' ? (
          <AppText variant="bodySmall" muted style={styles.count}>
            {count}
          </AppText>
        ) : null}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel={copy.tasks.filterGroup}
          contentContainerStyle={styles.filters}
        >
          {FILTERS.map((value) => (
            <FilterChip
              key={value}
              label={copy.tasks.filter[value]}
              selected={filter === value}
              onPress={() => setFilter(value)}
            />
          ))}
        </ScrollView>
      </View>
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
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  top: { paddingHorizontal: spacing.lg, gap: spacing.xs },
  count: { marginLeft: 52 },
  filters: { gap: spacing.sm, paddingVertical: spacing.xs },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.lg },
  section: { gap: spacing.sm },
});
