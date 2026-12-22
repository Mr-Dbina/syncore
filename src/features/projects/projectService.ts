import {
  addDoc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { copy } from '@/lib/copy';
import { db } from '@/lib/firebase';
import { AppError } from '@/lib/errors';
import { projectDoc, projectsCol, tasksCol } from '@/lib/paths';
import { toDate } from '@/lib/timestamps';
import type { DogDetails, DogLogEntry, DogProfile } from '@/types/domain';

import { MAX_LOG_ENTRIES, mapDog } from './dog';

const MAX_PROJECTS = 100;
const MAX_DELETE_PASSES = 20;
const DELETE_CHUNK = 400;

export function validateProjectName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return 'project.editor.nameRequired';
  if (trimmed.length > 60) return 'project.editor.nameOverLimit';
  return null;
}

function dogFields(dog: DogDetails): DogDetails {
  return { breed: dog.breed.trim(), birthday: dog.birthday, notes: dog.notes.trim() };
}

export async function createProject(uid: string, name: string, dog: DogDetails | null = null): Promise<string> {
  const error = validateProjectName(name);
  if (error) throw new Error(error);
  const existing = await getDocs(query(projectsCol(uid), limit(MAX_PROJECTS)));
  if (existing.size >= MAX_PROJECTS) {
    throw new AppError('VALIDATION_ERROR', "You've reached 100 projects. Delete one to add another.");
  }
  const ref = await addDoc(projectsCol(uid), {
    name: name.trim(),
    ...(dog ? { dog: { ...dogFields(dog), log: [] } } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

// Dotted paths leave dog.log untouched. A null dog removes the profile and its log.
export async function updateProject(
  uid: string,
  projectId: string,
  name: string,
  dog: DogDetails | null,
): Promise<void> {
  const error = validateProjectName(name);
  if (error) throw new Error(error);
  const details = dog ? dogFields(dog) : null;
  await updateDoc(projectDoc(uid, projectId), {
    name: name.trim(),
    ...(details
      ? { 'dog.breed': details.breed, 'dog.birthday': details.birthday, 'dog.notes': details.notes }
      : { dog: null }),
    updatedAt: serverTimestamp(),
  });
}

// Reads and writes in one transaction so two phones cannot overwrite each other's entries.
async function changeLog(uid: string, projectId: string, change: (log: DogLogEntry[]) => DogLogEntry[]): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const ref = projectDoc(uid, projectId);
    const dog = mapDog((await transaction.get(ref)).data()?.dog);
    if (!dog) throw new AppError('NOT_FOUND', "We couldn't find that.");
    transaction.update(ref, { 'dog.log': change(dog.log), updatedAt: serverTimestamp() });
  });
}

export function addLogEntry(uid: string, projectId: string, entry: DogLogEntry): Promise<void> {
  return changeLog(uid, projectId, (log) => {
    if (log.length >= MAX_LOG_ENTRIES) throw new AppError('VALIDATION_ERROR', copy.dog.entryLimit);
    return [...log, entry];
  });
}

export function deleteLogEntry(uid: string, projectId: string, entryId: string): Promise<void> {
  return changeLog(uid, projectId, (log) => log.filter((entry) => entry.id !== entryId));
}

export async function getProject(uid: string, projectId: string) {
  const snapshot = await getDoc(projectDoc(uid, projectId));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  return { id: snapshot.id, name: String(data.name ?? ''), dog: mapDog(data.dog) };
}

export async function listProjects(
  uid: string,
): Promise<{ id: string; name: string; dog: DogProfile | null; updatedAt: Date | null }[]> {
  const snapshot = await getDocs(query(projectsCol(uid), orderBy('createdAt', 'desc'), limit(MAX_PROJECTS)));
  return snapshot.docs.map((item) => {
    const data = item.data();
    return { id: item.id, name: String(data.name ?? ''), dog: mapDog(data.dog), updatedAt: toDate(data.updatedAt) };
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
