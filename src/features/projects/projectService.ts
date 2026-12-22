import {
  addDoc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { db } from '@/lib/firebase';
import { AppError } from '@/lib/errors';
import { projectDoc, projectsCol, tasksCol } from '@/lib/paths';
import { toDate } from '@/lib/timestamps';

const MAX_PROJECTS = 100;
const MAX_DELETE_PASSES = 20;
const DELETE_CHUNK = 400;

export function validateProjectName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return 'project.editor.nameRequired';
  if (trimmed.length > 60) return 'project.editor.nameOverLimit';
  return null;
}

export async function createProject(uid: string, name: string): Promise<string> {
  const error = validateProjectName(name);
  if (error) throw new Error(error);
  const existing = await getDocs(query(projectsCol(uid), limit(MAX_PROJECTS)));
  if (existing.size >= MAX_PROJECTS) {
    throw new AppError('VALIDATION_ERROR', "You've reached 100 projects. Delete one to add another.");
  }
  const ref = await addDoc(projectsCol(uid), {
    name: name.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateProject(uid: string, projectId: string, name: string): Promise<void> {
  const error = validateProjectName(name);
  if (error) throw new Error(error);
  await updateDoc(projectDoc(uid, projectId), {
    name: name.trim(),
    updatedAt: serverTimestamp(),
  });
}

export async function getProject(uid: string, projectId: string) {
  const snapshot = await getDoc(projectDoc(uid, projectId));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, name: String(snapshot.data().name ?? '') };
}

export async function listProjects(uid: string): Promise<{ id: string; name: string; updatedAt: Date | null }[]> {
  const snapshot = await getDocs(query(projectsCol(uid), orderBy('createdAt', 'desc'), limit(MAX_PROJECTS)));
  return snapshot.docs.map((item) => {
    const data = item.data();
    return { id: item.id, name: String(data.name ?? ''), updatedAt: toDate(data.updatedAt) };
  });
}

// Idempotent: re-queries tasks by projectId until none remain, then removes the project doc.
// shortcut: no multi-document transaction across chunks; a failed run is safe to retry, when partial progress matters to UI add a resumable cursor.
export async function deleteProjectCascade(uid: string, projectId: string): Promise<void> {
  for (let pass = 0; pass < MAX_DELETE_PASSES; pass += 1) {
    const snapshot = await getDocs(query(tasksCol(uid), where('projectId', '==', projectId), limit(DELETE_CHUNK)));
    if (snapshot.empty) {
      const batch = writeBatch(db);
      batch.delete(projectDoc(uid, projectId));
      await batch.commit();
      return;
    }
    const batch = writeBatch(db);
    for (const item of snapshot.docs) {
      batch.update(item.ref, { projectId: null, updatedAt: serverTimestamp() });
    }
    await batch.commit();
  }
  throw new AppError('INTERNAL_ERROR', "Couldn't delete the project. Try again.", true);
}
