import { useLocalSearchParams, useRouter } from 'expo-router';

import { useAuth } from '@/features/auth/AuthProvider';
import { useProjects } from '@/features/projects/ProjectsProvider';
import { TaskForm } from '@/features/tasks/TaskForm';
import { createTask } from '@/features/tasks/taskService';
import { copy, fmt } from '@/lib/copy';
import { isValidDateString } from '@/lib/dates';

export default function NewTaskModal() {
  const router = useRouter();
  const { user } = useAuth();
  const { byId } = useProjects();
  const params = useLocalSearchParams<{ dueDate?: string; projectId?: string }>();
  const dueDate = params.dueDate && isValidDateString(params.dueDate) ? params.dueDate : null;
  const project = params.projectId ? byId.get(params.projectId) : undefined;

  return (
    <TaskForm
      heading={copy.task.newTitle}
      submitLabel={copy.task.save}
      prefillNote={project ? fmt(copy.task.addedTo, { project: project.name }) : null}
      initial={{
        title: '',
        notes: '',
        dueDate,
        dueTime: null,
        priority: 'medium',
        projectId: project?.id ?? null,
        repeat: null,
      }}
      onSubmit={async (values) => {
        if (!user) throw new Error('signed out');
        const id = await createTask(user.uid, values);
        return () => router.replace({ pathname: '/task/[id]', params: { id, showAiOffer: '1' } });
      }}
    />
  );
}
