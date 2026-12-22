import { createProject, deleteProjectCascade, updateProject, validateProjectName } from '../projectService';
import { fnv1a32, projectTint, projectTintIndex } from '../projectTint';

const mockDb = { name: 'db' };

jest.mock('@/lib/firebase', () => ({ db: mockDb }));
jest.mock('@/lib/paths', () => ({
  projectDoc: jest.fn((uid: string, id: string) => ({ path: `users/${uid}/projects/${id}` })),
  projectsCol: jest.fn((uid: string) => ({ path: `users/${uid}/projects` })),
  tasksCol: jest.fn((uid: string) => ({ path: `users/${uid}/tasks` })),
}));

const mockGetDocs = jest.fn();
const mockAddDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockQuery = jest.fn();
const mockWhere = jest.fn();
const mockLimit = jest.fn();
const mockOrderBy = jest.fn();
const mockServerTimestamp = jest.fn(() => 'SERVER_TS');
const mockBatches: { update: jest.Mock; delete: jest.Mock; commit: jest.Mock }[] = [];

jest.mock('firebase/firestore', () => ({
  addDoc: (...args: unknown[]) => mockAddDoc(...args),
  getDoc: jest.fn(),
  getDocs: (...args: unknown[]) => mockGetDocs(...args),
  limit: (...args: unknown[]) => mockLimit(...args),
  orderBy: (...args: unknown[]) => mockOrderBy(...args),
  query: (...args: unknown[]) => mockQuery(...args),
  serverTimestamp: () => mockServerTimestamp(),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  where: (...args: unknown[]) => mockWhere(...args),
  writeBatch: jest.fn(() => {
    const batch = { update: jest.fn(), delete: jest.fn(), commit: jest.fn().mockResolvedValue(undefined) };
    mockBatches.push(batch);
    return batch;
  }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockBatches.length = 0;
});

describe('projectService', () => {
  it('validates project names', () => {
    expect(validateProjectName('')).toBe('project.editor.nameRequired');
    expect(validateProjectName('   ')).toBe('project.editor.nameRequired');
    expect(validateProjectName('x'.repeat(61))).toBe('project.editor.nameOverLimit');
    expect(validateProjectName('Health')).toBeNull();
  });

  it('creates a project with trimmed name and timestamps', async () => {
    mockQuery.mockReturnValueOnce('q');
    mockGetDocs.mockResolvedValueOnce({ size: 0 });
    mockAddDoc.mockResolvedValueOnce({ id: 'p1' });
    await expect(createProject('alice', '  Health  ')).resolves.toBe('p1');
    expect(mockAddDoc).toHaveBeenCalledWith(
      { path: 'users/alice/projects' },
      { name: 'Health', createdAt: 'SERVER_TS', updatedAt: 'SERVER_TS' },
    );
  });

  it('blocks the 101st project', async () => {
    mockGetDocs.mockResolvedValueOnce({ size: 100 });
    await expect(createProject('alice', 'Overflow')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('renames a project', async () => {
    await updateProject('alice', 'p1', '  Thesis  ');
    expect(mockUpdateDoc).toHaveBeenCalledWith(
      { path: 'users/alice/projects/p1' },
      { name: 'Thesis', updatedAt: 'SERVER_TS' },
    );
  });

  it('deletes a project cascade by unassigning all tasks in chunks, then deleting the project', async () => {
    mockGetDocs
      .mockResolvedValueOnce({
        empty: false,
        docs: [{ ref: { path: 'users/alice/tasks/t1' } }, { ref: { path: 'users/alice/tasks/t2' } }],
      })
      .mockResolvedValueOnce({ empty: true, docs: [] });

    await deleteProjectCascade('alice', 'p1');

    expect(mockWhere).toHaveBeenCalledWith('projectId', '==', 'p1');
    expect(mockLimit).toHaveBeenCalledWith(400);
    expect(mockBatches).toHaveLength(2);
    expect(mockBatches[0].update).toHaveBeenCalledTimes(2);
    expect(mockBatches[0].update).toHaveBeenCalledWith(
      { path: 'users/alice/tasks/t1' },
      { projectId: null, updatedAt: 'SERVER_TS' },
    );
    expect(mockBatches[0].delete).not.toHaveBeenCalled();
    expect(mockBatches[1].delete).toHaveBeenCalledWith({ path: 'users/alice/projects/p1' });
    expect(mockBatches.every((batch) => batch.commit.mock.calls.length === 1)).toBe(true);
  });

  it('fails with a retryable error if tasks never drain', async () => {
    for (let index = 0; index < 20; index += 1) {
      mockGetDocs.mockResolvedValueOnce({ empty: false, docs: [{ ref: { path: 't' } }] });
    }
    await expect(deleteProjectCascade('alice', 'p1')).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
      retryable: true,
    });
    expect(mockBatches).toHaveLength(20);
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
