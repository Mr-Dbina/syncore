import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomSheet, ConfirmDialog, useToast } from '@/components/overlays';
import { TaskCard } from '@/components/TaskCard';
import {
  AppButton,
  AppText,
  EmptyState,
  ErrorState,
  IconButton,
  InlineBanner,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  Skeleton,
  SkeletonBlock,
} from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { buildHistory, vetSummary } from '@/features/projects/dog';
import { DogHistory, DogProfileCard } from '@/features/projects/DogSections';
import { deleteProjectCascade, getProject } from '@/features/projects/projectService';
import { projectTint } from '@/features/projects/projectTint';
import { useProjects } from '@/features/projects/ProjectsProvider';
import { replaceTask, useFocusLoad, useToggleTask } from '@/features/tasks/hooks';
import { countByProject } from '@/features/tasks/taskLists';
import {
  FINISHED_LIMIT,
  listFinishedTasks,
  listOpenTasks,
  listProjectStatuses,
  listTasks,
} from '@/features/tasks/taskService';
import { copy, fmt } from '@/lib/copy';
import { todayLocalDate } from '@/lib/dates';
import { radius, spacing, useTheme } from '@/theme';
import type { Task } from '@/types/domain';

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { colors, scheme } = useTheme();
  const { user } = useAuth();
  const { reload } = useProjects();
  const today = todayLocalDate();
  const loaded = useFocusLoad(
    async (uid) => {
      const [project, statuses] = await Promise.all([getProject(uid, id), listProjectStatuses(uid, id)]);
      const counts = countByProject(statuses);
      if (!project?.dog) return { project, ...(await listTasks(uid, { projectId: id })), finished: [], counts };
      // Finished care loads on its own: if it fails, upcoming care still shows.
      const [open, finished] = await Promise.all([
        listOpenTasks(uid, id),
        listFinishedTasks(uid, id).catch(() => null),
      ]);
      return { project, ...open, finished, counts };
    },
    [id],
  );
  const { setData } = loaded;
  const applyTask = useCallback(
    (next: Task) =>
      setData((current) => {
        if (!current) return current;
        const tasks = replaceTask(current.tasks, next);
        const before = current.tasks.find((task) => task.id === next.id);
        const delta =
          before && before.status !== next.status
            ? next.status === 'done'
              ? 1
              : before.status === 'done'
                ? -1
                : 0
            : 0;
        return { ...current, tasks, counts: { ...current.counts, done: current.counts.done + delta } };
      }),
    [setData],
  );
  const toggle = useToggleTask(applyTask, loaded.refresh);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const data = loaded.data;
  const project = data?.project ?? null;

  const remove = async () => {
    if (!user) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProjectCascade(user.uid, id);
      await reload().catch(() => []);
      setConfirmDelete(false);
      toast.show(copy.toast.projectDeleted);
      router.back();
    } catch {
      setDeleteError(copy.project.deleteFailed);
      setDeleting(false);
    }
  };

  if (!data || !project) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
        <View style={styles.pad}>
          <ScreenHeader onBack={() => router.back()} />
          {loaded.status === 'loading' ? (
            <Skeleton label={copy.project.loading}>
              <SkeletonBlock height={120} />
              <SkeletonBlock height={84} />
              <SkeletonBlock height={84} />
            </Skeleton>
          ) : loaded.status === 'ready' ? (
            <ErrorState
              title={copy.task.notFoundTitle}
              body={copy.task.notFoundBody}
              onRetry={() => void loaded.retry()}
              secondaryLabel={copy.action.back}
              onSecondary={() => router.back()}
            />
          ) : (
            <ErrorState title={copy.project.errorTitle} onRetry={() => void loaded.retry()} />
          )}
        </View>
      </SafeAreaView>
    );
  }

  const tint = projectTint(project.id, scheme);
  const { dog } = project;
  // A task ticked on this page moves to History right away.
  const tasks = dog ? data.tasks.filter((task) => task.status !== 'done') : data.tasks;
  const finished = [...data.tasks.filter((task) => task.status === 'done'), ...(data.finished ?? [])];
  const history = dog ? buildHistory(finished, dog.log) : [];
  const historyLimited = (data.finished?.length ?? 0) >= FINISHED_LIMIT;
  const openTask = (taskId: string) => router.push({ pathname: '/task/[id]', params: { id: taskId } });
  const addTask = () => router.push({ pathname: '/new-task', params: { projectId: project.id } });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right', 'bottom']}>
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
        <View style={[styles.band, { backgroundColor: tint.base }]}>
          <ScreenHeader
            onBack={() => router.back()}
            right={
              <IconButton
                icon="ellipsis-horizontal"
                label={copy.action.more}
                color={tint.ink}
                onPress={() => setMenuOpen(true)}
              />
            }
          />
          <AppText variant="h1" color={tint.ink} accessibilityRole="header">
            {project.name}
          </AppText>
          <AppText variant="bodySmall" color={tint.ink}>
            {fmt(copy.project.tasksProgress, data.counts)}
          </AppText>
          <ProgressBar done={data.counts.done} total={data.counts.total} label={project.name} />
        </View>
        <View style={styles.list}>
          {dog ? (
            <>
              <DogProfileCard dog={dog} />
              <SectionHeader title={copy.dog.upcoming} count={tasks.length} />
            </>
          ) : null}
          {data.truncated ? <InlineBanner text={copy.tasks.limitBanner} /> : null}
          {dog && tasks.length === 0 ? (
            <>
              <AppText variant="bodySmall" muted>
                {copy.dog.upcomingEmpty}
              </AppText>
              <AppButton label={copy.action.addTask} icon="add" onPress={addTask} />
            </>
          ) : tasks.length === 0 ? (
            <EmptyState
              title={copy.project.emptyTitle}
              body={copy.project.emptyBody}
              actionLabel={copy.action.addTask}
              onAction={addTask}
            />
          ) : (
            <>
              {tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  today={today}
                  onPress={() => openTask(task.id)}
                  onToggle={() => void toggle(task)}
                />
              ))}
              <AppButton label={copy.action.addTask} icon="add" onPress={addTask} />
            </>
          )}
          {dog && user ? (
            <DogHistory
              uid={user.uid}
              projectId={project.id}
              items={history}
              failed={data.finished === null}
              limited={historyLimited}
              summary={() => vetSummary(project, tasks, history, today, historyLimited)}
              onChanged={loaded.refresh}
              onOpenTask={openTask}
            />
          ) : null}
        </View>
      </ScrollView>

      <BottomSheet visible={menuOpen} onDismiss={() => setMenuOpen(false)} title={project.name}>
        <AppButton
          label={copy.project.renameAction}
          variant="secondary"
          icon="create-outline"
          onPress={() => {
            setMenuOpen(false);
            router.push({ pathname: '/project-editor', params: { id: project.id } });
          }}
        />
        <AppButton
          label={copy.project.deleteConfirm}
          variant="danger"
          icon="trash-outline"
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </BottomSheet>
      <ConfirmDialog
        visible={confirmDelete}
        title={copy.project.deleteTitle}
        body={dog ? copy.dog.deleteBody : copy.project.deleteBody}
        confirmLabel={copy.project.deleteConfirm}
        destructive
        pending={deleting}
        error={deleteError}
        onCancel={() => {
          setConfirmDelete(false);
          setDeleteError(null);
        }}
        onConfirm={() => void remove()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  pad: { padding: spacing.lg, gap: spacing.lg },
  content: { paddingBottom: spacing.xxxl },
  band: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  list: { padding: spacing.lg, gap: spacing.sm },
});
