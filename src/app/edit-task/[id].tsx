import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorState, Skeleton, SkeletonBlock } from '@/components/ui';
import { useFocusLoad } from '@/features/tasks/hooks';
import { TaskForm } from '@/features/tasks/TaskForm';
import { deleteTask, getTask, updateTask } from '@/features/tasks/taskService';
import { useAuth } from '@/features/auth/AuthProvider';
import { copy } from '@/lib/copy';
import { spacing, useTheme } from '@/theme';

export default function EditTaskModal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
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
        await updateTask(user.uid, { ...task, ...values, dueTime: values.dueDate ? values.dueTime : null });
      }}
      onDelete={async () => {
        if (!user) throw new Error('signed out');
        await deleteTask(user.uid, task.id);
      }}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  pad: { padding: spacing.lg },
});
