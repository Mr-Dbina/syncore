import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorState, Skeleton, SkeletonBlock } from '@/components/ui';
import { useFocusLoad } from '@/features/tasks/hooks';
import { TaskForm } from '@/features/tasks/TaskForm';
import { getTask } from '@/features/tasks/taskService';
import { useToast } from '@/components/overlays';
import { useAuth } from '@/features/auth/AuthProvider';
import { deleteTaskWithEvent, saveTaskEdits } from '@/features/calendar/calendarSyncService';
import { copy } from '@/lib/copy';
import { AppError, toAppError } from '@/lib/errors';
import { spacing, useTheme } from '@/theme';

export default function EditTaskModal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const toast = useToast();
  // Loaded once: a focus refetch must not reset fields the user is editing.
  const loaded = useFocusLoad((uid) => getTask(uid, id), [id]);
  const task = loaded.data;

  if (loaded.status !== 'ready' || !task) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
        <View style={styles.pad}>
          {loaded.status === 'loading' ? (
            <Skeleton label={copy.task.loading}>
              <SkeletonBlock height={48} />
              <SkeletonBlock height={96} />
            </Skeleton>
          ) : (
            <ErrorState
              title={task === null && loaded.status === 'ready' ? copy.task.notFoundTitle : copy.task.errorTitle}
              body={task === null && loaded.status === 'ready' ? copy.task.notFoundBody : undefined}
              onRetry={() => void loaded.retry()}
              secondaryLabel={copy.action.back}
              onSecondary={() => router.back()}
            />
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <TaskForm
      key={task.id}
      heading={copy.task.editTitle}
      submitLabel={copy.task.saveChanges}
      initial={{
        title: task.title,
        notes: task.notes,
        dueDate: task.dueDate,
        dueTime: task.dueTime,
        priority: task.priority,
        projectId: task.projectId,
        repeat: task.repeat ?? null,
      }}
      canRepeat={task.status !== 'done'}
      onSubmit={async (values) => {
        if (!user) throw new Error('signed out');
        try {
          const result = await saveTaskEdits(user.uid, task, { ...task, ...values });
          if (result.error) toast.show(copy.gcal.sync.saveError);
          else if (task.calendar.enabled && !values.dueDate) toast.show(copy.gcal.sync.dueClearedRemoved);
        } catch (caught) {
          throw calendarBlocked(caught, copy.gcal.sync.removeFailed);
        }
      }}
      onDelete={async () => {
        if (!user) throw new Error('signed out');
        try {
          await deleteTaskWithEvent(user.uid, task);
        } catch (caught) {
          throw calendarBlocked(caught, copy.gcal.sync.deleteFailed);
        }
      }}
    />
  );
}

// A Google failure that blocked the local change gets its own message; TaskForm shows AppError messages as-is.
function calendarBlocked(caught: unknown, message: string): unknown {
  const error = toAppError(caught);
  return error.code.startsWith('CALENDAR_') ? new AppError(error.code, message, true) : caught;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  pad: { padding: spacing.lg },
});
