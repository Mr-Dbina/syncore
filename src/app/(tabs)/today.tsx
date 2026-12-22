import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TaskCard } from '@/components/TaskCard';
import {
  AppButton,
  AppText,
  Card,
  DogMark,
  EmptyState,
  ErrorState,
  InlineBanner,
  ProgressBar,
  SectionHeader,
  Skeleton,
  SkeletonBlock,
} from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { replaceTask, useFocusLoad, useToggleTask } from '@/features/tasks/hooks';
import { buildToday, greetingKey, type TodaySummary } from '@/features/tasks/taskLists';
import { listToday } from '@/features/tasks/taskService';
import { copy, fmt } from '@/lib/copy';
import { todayLocalDate } from '@/lib/dates';
import { spacing, useTheme } from '@/theme';
import type { Task } from '@/types/domain';

function firstName(name: string | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] ?? '';
}

export default function TodayScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { profile } = useAuth();
  const today = todayLocalDate();
  const loaded = useFocusLoad((uid) => listToday(uid, today), [today]);
  const { setData } = loaded;

  const applyTask = useCallback(
    (next: Task) =>
      setData((current: TodaySummary | null) =>
        current
          ? {
              ...buildToday([replaceTask(current.overdue, next)], replaceTask(current.dueToday, next)),
              overdueTruncated: current.overdueTruncated,
            }
          : current,
      ),
    [setData],
  );
  const toggle = useToggleTask(applyTask, loaded.refresh);
  const now = new Date();
  const greeting = fmt(copy.today.greeting[greetingKey(now)], { name: firstName(profile?.displayName) });
  const dateLine = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(now);

  const open = (task: Task) => router.push({ pathname: '/task/[id]', params: { id: task.id } });
  const data = loaded.data;
  // Overdue only lists tasks that are still open (done ones drop out after a toggle).
  const overdue = data?.overdue.filter((task) => task.status !== 'done') ?? [];

  let body;
  if (loaded.status === 'loading' && !data) {
    body = (
      <Skeleton label={copy.today.loading}>
        <SkeletonBlock height={120} />
        <SkeletonBlock height={84} />
        <SkeletonBlock height={84} />
      </Skeleton>
    );
  } else if (loaded.status === 'error' && !data) {
    body = <ErrorState title={copy.today.errorTitle} body={copy.today.errorBody} onRetry={() => void loaded.retry()} />;
  } else if (data) {
    const empty = overdue.length === 0 && data.dueToday.length === 0;
    body = (
      <>
        <Card style={styles.summary}>
          <AppText variant="h3">{copy.today.progressTitle}</AppText>
          <AppText variant="bodySmall" muted>
            {fmt(copy.today.progressCount, { done: data.done, total: data.total })}
          </AppText>
          <ProgressBar done={data.done} total={data.total} label={copy.today.progressTitle} />
          <View style={styles.stats}>
            <View style={[styles.stat, { backgroundColor: colors.dangerSoft }]}>
              <AppText variant="numeric" color={colors.dangerInk}>
                {overdue.length}
              </AppText>
              <AppText variant="caption" color={colors.dangerInk}>
                {copy.today.statsOverdue}
              </AppText>
            </View>
            <View style={[styles.stat, { backgroundColor: colors.accentSoft }]}>
              <AppText variant="numeric">{data.total}</AppText>
              <AppText variant="caption">{copy.today.statsToday}</AppText>
            </View>
          </View>
        </Card>
        {empty ? (
          <EmptyState
            title={copy.today.emptyTitle}
            body={copy.today.emptyBody}
            actionLabel={copy.action.addTask}
            onAction={() => router.push('/new-task')}
          />
        ) : null}
        {overdue.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title={copy.today.sectionOverdue} count={overdue.length} />
            {data.overdueTruncated ? <InlineBanner text={copy.today.overdueLimit} /> : null}
            {overdue.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                today={today}
                onPress={() => open(task)}
                onToggle={() => void toggle(task)}
              />
            ))}
          </View>
        ) : null}
        {data.dueToday.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title={copy.today.sectionToday} count={data.dueToday.length} />
            {data.dueToday.map((task) => (
              <TaskCard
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
          label={copy.today.seeAll}
          variant="ghost"
          icon="list-outline"
          onPress={() => router.push('/tasks')}
        />
      </>
    );
  }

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
        <View style={styles.greetingRow}>
          <View style={styles.flex}>
            <AppText variant="h1" accessibilityRole="header">
              {greeting}
            </AppText>
            <AppText variant="body" muted>
              {dateLine}
            </AppText>
          </View>
          <DogMark size={48} />
        </View>
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl * 2, gap: spacing.lg },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  summary: { gap: spacing.sm },
  stats: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
  stat: { flex: 1, borderRadius: 12, padding: spacing.md, gap: 2 },
  section: { gap: spacing.sm },
});
