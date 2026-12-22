import { deleteUser, type User } from 'firebase/auth';
import { deleteDoc, getDocs, limit, query, writeBatch, type CollectionReference } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import { projectsCol, tasksCol, userDoc } from '@/lib/paths';

import { disconnectCalendar } from '../calendar/calendarService';

export type DeleteStep = 'google' | 'firestore' | 'profile' | 'auth';
export const DELETE_STEPS: DeleteStep[] = ['google', 'firestore', 'profile', 'auth'];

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

async function deleteAll(col: CollectionReference): Promise<void> {
  for (;;) {
    const snapshot = await getDocs(query(col, limit(CHUNK)));
    if (snapshot.empty) return;
    const batch = writeBatch(db);
    snapshot.docs.forEach((item) => batch.delete(item.ref));
    await batch.commit();
    if (snapshot.size < CHUNK) return;
  }
}

// FLOW-8 order is mandatory: Worker cleanup -> tasks -> projects -> profile -> Auth user. Each step is idempotent.
export async function runDeleteStep(step: DeleteStep, user: User): Promise<void> {
  switch (step) {
    case 'google':
      await disconnectCalendar(true);
      return;
    case 'firestore':
      await deleteAll(tasksCol(user.uid));
      await deleteAll(projectsCol(user.uid));
      return;
    case 'profile':
      await deleteDoc(userDoc(user.uid));
      return;
    case 'auth':
      await deleteUser(user);
  }
}
