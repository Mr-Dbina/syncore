import { PROFILE_ID, readOffline, writeOffline } from '@/lib/offlineStore';
import { toDate } from '@/lib/timestamps';
import type { UserProfile } from '@/types/domain';

function mapProfile(data: Record<string, unknown>): UserProfile {
  return {
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    email: typeof data.email === 'string' ? data.email : '',
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function defaultDisplayName(name: string | null | undefined, email: string): string {
  const candidate = (name ?? '').trim() || email.split('@')[0] || 'Luca user';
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
  const saved = (await readOffline(uid)).get('profile', PROFILE_ID);
  if (saved) return mapProfile(saved);

  const profile = {
    displayName: defaultDisplayName(input.displayName, input.email),
    email: input.email.trim().toLowerCase().slice(0, 254),
  };
  await writeOffline(uid, () => ({
    changes: [{ type: 'create', col: 'profile', id: PROFILE_ID, data: profile }],
    result: undefined,
  }));
  return { ...profile, createdAt: null, updatedAt: null };
}

export async function updateDisplayName(uid: string, displayName: string): Promise<string> {
  const error = validateDisplayName(displayName);
  if (error) throw new Error(error);
  const trimmed = displayName.trim();
  await writeOffline(uid, () => ({
    changes: [{ type: 'update', col: 'profile', id: PROFILE_ID, data: { displayName: trimmed } }],
    result: undefined,
  }));
  return trimmed;
}
