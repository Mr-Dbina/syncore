// In-memory Firestore for tests. Refs are plain paths, and writes made offline wait for goOnline() like the real SDK.
type Data = Record<string, unknown>;
type Snapshot = { metadata: { fromCache: boolean } } & Record<string, unknown>;

export const server = new Map<string, Data>();
const listeners = new Set<{ path: string; next: (snapshot: Snapshot) => void }>();
let online = true;
let held: (() => void)[] = [];
let ids = 0;

const docSnapshot = (path: string, fromCache = false) => ({
  id: path.split('/').pop(),
  exists: () => !fromCache && server.has(path),
  data: () => server.get(path),
  metadata: { fromCache },
});

function emit(path: string, next: (snapshot: Snapshot) => void) {
  const fromCache = !online;
  if (path.split('/').length === 2) return next(docSnapshot(path, fromCache));
  const docs = fromCache ? [] : [...server.keys()].filter((key) => key.startsWith(`${path}/`));
  next({ docs: docs.map((key) => docSnapshot(key)), metadata: { fromCache } });
}

export const emitAll = () => listeners.forEach(({ path, next }) => emit(path, next));

const whenOnline = () => (online ? Promise.resolve() : new Promise<void>((resolve) => void held.push(() => resolve())));

export function goOffline() {
  online = false;
  emitAll();
}

export function goOnline() {
  online = true;
  held.forEach((resolve) => resolve());
  held = [];
  emitAll();
}

export function resetServer() {
  server.clear();
  listeners.clear();
  held = [];
  online = true;
}

// Lets queued storage and server work finish.
export async function settled() {
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(() => resolve(undefined)));
}

function update(path: string, data: Data) {
  if (!server.has(path)) throw Object.assign(new Error('missing'), { code: 'not-found' });
  server.set(path, { ...server.get(path), ...data });
}

export const firestore = {
  doc: (col: string) => ({ id: `new${(ids += 1)}`, path: col }),
  serverTimestamp: () => new Date('2026-12-24T00:00:00Z'),
  onSnapshot: (path: string, _options: unknown, next: (snapshot: Snapshot) => void) => {
    const listener = { path, next };
    listeners.add(listener);
    void Promise.resolve().then(() => listeners.has(listener) && emit(path, next));
    return () => listeners.delete(listener);
  },
  setDoc: jest.fn(async (path: string, data: Data) => {
    await whenOnline();
    server.set(path, data);
    emitAll();
  }),
  updateDoc: jest.fn(async (path: string, data: Data) => {
    await whenOnline();
    update(path, data);
    emitAll();
  }),
  deleteDoc: jest.fn(async (path: string) => {
    await whenOnline();
    server.delete(path);
    emitAll();
  }),
  runTransaction: jest.fn(async (_db: unknown, work: (transaction: unknown) => Promise<unknown>) => {
    if (!online) throw Object.assign(new Error('offline'), { code: 'unavailable' });
    const result = await work({
      get: async (path: string) => docSnapshot(path),
      set: (path: string, data: Data) => server.set(path, data),
      update,
    });
    emitAll();
    return result;
  }),
};

export const paths = {
  userDoc: (uid: string) => `users/${uid}`,
  tasksCol: (uid: string) => `users/${uid}/tasks`,
  projectsCol: (uid: string) => `users/${uid}/projects`,
  taskDoc: (uid: string, id: string) => `users/${uid}/tasks/${id}`,
  projectDoc: (uid: string, id: string) => `users/${uid}/projects/${id}`,
};
