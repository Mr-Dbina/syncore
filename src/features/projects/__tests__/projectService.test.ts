import { firestore, resetServer, server, settled } from '@/lib/testing/fakeFirestore';

import { createProject, updateProject, validateProjectName } from '../projectService';
import { fnv1a32, projectTint, projectTintIndex } from '../projectTint';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('firebase/firestore', () => jest.requireActual('@/lib/testing/fakeFirestore').firestore);
jest.mock('@/lib/paths', () => jest.requireActual('@/lib/testing/fakeFirestore').paths);
jest.mock('@/lib/firebase', () => ({ db: {} }));

beforeEach(resetServer);

describe('projectService', () => {
  it('validates project names', () => {
    expect(validateProjectName('')).toBe('project.editor.nameRequired');
    expect(validateProjectName('   ')).toBe('project.editor.nameRequired');
    expect(validateProjectName('x'.repeat(61))).toBe('project.editor.nameOverLimit');
    expect(validateProjectName('Health')).toBeNull();
  });

  it('creates and renames a project with a trimmed name', async () => {
    const id = await createProject('alice', '  Health  ');
    await settled();
    expect(server.get(`users/alice/projects/${id}`)).toMatchObject({ name: 'Health', createdAt: expect.any(Date) });
    await updateProject('alice', id, '  Thesis  ');
    await settled();
    expect(server.get(`users/alice/projects/${id}`)).toMatchObject({ name: 'Thesis' });
  });

  it('blocks the 101st project', async () => {
    for (let n = 0; n < 100; n += 1) server.set(`users/bob/projects/p${n}`, { name: `P${n}` });
    await expect(createProject('bob', 'Overflow')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(firestore.setDoc).not.toHaveBeenCalledWith(expect.stringContaining('bob/projects'), expect.anything());
  });
});

describe('projectTint', () => {
  it('is deterministic and stays in the four-tint range', () => {
    expect(fnv1a32('proj-health')).toBe(fnv1a32('proj-health'));
    for (const id of ['proj-health', 'proj-thesis', 'abc', 'xyz', '']) {
      const index = projectTintIndex(id);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(4);
      expect(projectTint(id, 'light')).toBe(projectTint(id, 'light'));
      expect(projectTint(id, 'dark')).not.toBe(projectTint(id, 'light'));
    }
  });
});
