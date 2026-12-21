import { projectTints, type ColorScheme, type ProjectTint } from '@/theme/tokens';

export function fnv1a32(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function projectTintIndex(projectId: string): number {
  return fnv1a32(projectId) % 4;
}

export function projectTint(projectId: string, scheme: ColorScheme): ProjectTint {
  return projectTints[scheme][projectTintIndex(projectId)];
}
