import { doc } from 'firebase/firestore';

import { AppError } from '@/lib/errors';
import { readOffline, writeOffline, type Change } from '@/lib/offlineStore';
import { projectsCol } from '@/lib/paths';
import { toDate } from '@/lib/timestamps';

const MAX_PROJECTS = 100;

export function validateProjectName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return 'project.editor.nameRequired';
  if (trimmed.length > 60) return 'project.editor.nameOverLimit';
  return null;
}

export async function createProject(uid: string, name: string): Promise<string> {
  const error = validateProjectName(name);
  if (error) throw new Error(error);
  const { id } = doc(projectsCol(uid));
  return writeOffline(uid, (read) => {
    if (read.list('projects').length >= MAX_PROJECTS) {
      throw new AppError('VALIDATION_ERROR', "You've reached 100 projects. Delete one to add another.");
    }
    return { changes: [{ type: 'create', col: 'projects', id, data: { name: name.trim() } }], result: id };
  });
}

export async function updateProject(uid: string, projectId: string, name: string): Promise<void> {
  const error = validateProjectName(name);
  if (error) throw new Error(error);
  await writeOffline(uid, () => ({
    changes: [{ type: 'update', col: 'projects', id: projectId, data: { name: name.trim() } }],
    result: undefined,
  }));
}

export async function getProject(uid: string, projectId: string) {
  const data = (await readOffline(uid)).get('projects', projectId);
  return data ? { id: projectId, name: String(data.name ?? '') } : null;
}

export async function listProjects(uid: string): Promise<{ id: string; name: string; updatedAt: Date | null }[]> {
  const created = (value: unknown) => toDate(value)?.getTime() ?? 0;
  return (await readOffline(uid))
    .list('projects')
    .sort((a, b) => created(b.data.createdAt) - created(a.data.createdAt))
    .slice(0, MAX_PROJECTS)
    .map(({ id, data }) => ({ id, name: String(data.name ?? ''), updatedAt: toDate(data.updatedAt) }));
}

// Unassigns the project's tasks and removes the project in one step on the phone.
export async function deleteProjectCascade(uid: string, projectId: string): Promise<void> {
  await writeOffline(uid, (read) => {
    const unassign = read
      .list('tasks')
      .filter((task) => task.data.projectId === projectId)
      .map((task): Change => ({ type: 'update', col: 'tasks', id: task.id, data: { projectId: null } }));
    return { changes: [...unassign, { type: 'delete', col: 'projects', id: projectId }], result: undefined };
  });
}
