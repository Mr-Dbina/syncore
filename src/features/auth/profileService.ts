import { getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

import { userDoc } from '@/lib/paths';
import { toDate } from '@/lib/timestamps';
import type { UserProfile } from '@/types/domain';

function mapProfile(data: Record<string, unknown>): UserProfile {
  return {
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    email: typeof data.email === 'string' ? data.email : '',
    calendarConnected: data.calendarConnected === true,
    calendarEmail: typeof data.calendarEmail === 'string' ? data.calendarEmail : null,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function defaultDisplayName(name: string | null | undefined, email: string): string {
  const candidate = (name ?? '').trim() || email.split('@')[0] || 'Syncore user';
  return candidate.slice(0, 80);
}

export function validateDisplayName(name: string): string | null {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 80 ? null : 'validation.name';
}

export async function ensureUserProfile(
  uid: string,
  input: { displayName?: string | null; email: string },
): Promise<UserProfile> {
  const ref = userDoc(uid);
  const snapshot = await getDoc(ref);
  if (snapshot.exists()) return mapProfile(snapshot.data());

  const profile = {
    displayName: defaultDisplayName(input.displayName, input.email),
    email: input.email.trim().toLowerCase().slice(0, 254),
    calendarConnected: false,
    calendarEmail: null,
  };
  await setDoc(ref, { ...profile, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return { ...profile, createdAt: null, updatedAt: null };
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snapshot = await getDoc(userDoc(uid));
  return snapshot.exists() ? mapProfile(snapshot.data()) : null;
}

export async function updateDisplayName(uid: string, displayName: string): Promise<string> {
  const error = validateDisplayName(displayName);
  if (error) throw new Error(error);
  const trimmed = displayName.trim();
  await updateDoc(userDoc(uid), { displayName: trimmed, updatedAt: serverTimestamp() });
  return trimmed;
}

export async function setCalendarConnection(uid: string, connected: boolean, email: string | null): Promise<void> {
  await updateDoc(userDoc(uid), {
    calendarConnected: connected,
    calendarEmail: connected ? email : null,
    updatedAt: serverTimestamp(),
  });
}
