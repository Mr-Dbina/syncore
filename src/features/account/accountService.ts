import { deleteUser, type User } from 'firebase/auth';
import { deleteDoc, getDocsFromServer, limit, query, writeBatch, type CollectionReference } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import { discardOfflineData } from '@/lib/offlineStore';
import { projectsCol, tasksCol, userDoc } from '@/lib/paths';

export type DeleteStep = 'firestore' | 'profile' | 'auth';
export const DELETE_STEPS: DeleteStep[] = ['firestore', 'profile', 'auth'];

const CHUNK = 400;
const RECENT_LOGIN_MS = 5 * 60 * 1000;

// Firebase requires a sign-in within ~5 minutes to delete the Auth user; ask before deleting anything.
export function needsReauth(user: User, now: number = Date.now()): boolean {
  const last = Date.parse(user.metadata.lastSignInTime ?? '');
  return Number.isNaN(last) || now - last > RECENT_LOGIN_MS;
}

export function usesPassword(user: User): boolean {
  return user.providerData.some((provider) => provider.providerId === 'password');
}

async function deleteAll(uid: string, col: CollectionReference): Promise<void> {
  for (;;) {
    // Fails when offline, before anything is lost.
    const snapshot = await getDocsFromServer(query(col, limit(CHUNK)));
    await discardOfflineData(uid);
    if (snapshot.empty) return;
    const batch = writeBatch(db);
    snapshot.docs.forEach((item) => batch.delete(item.ref));
    await batch.commit();
    if (snapshot.size < CHUNK) return;
  }
}

// FLOW-8 order is mandatory: tasks -> projects -> profile -> Auth user. Each step is idempotent.
export async function runDeleteStep(step: DeleteStep, user: User): Promise<void> {
  switch (step) {
    case 'firestore':
      await deleteAll(user.uid, tasksCol(user.uid));
      await deleteAll(user.uid, projectsCol(user.uid));
      return;
    case 'profile':
      await deleteDoc(userDoc(user.uid));
      return;
    case 'auth':
      await deleteUser(user);
  }
}
