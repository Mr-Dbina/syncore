import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  deleteDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type CollectionReference,
  type DocumentReference,
  type DocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';

import { copy } from './copy';
import { AppError } from './errors';
import { db } from './firebase';
import { projectDoc, projectsCol, taskDoc, tasksCol, userDoc } from './paths';
import { toDate } from './timestamps';

// The Firebase JS SDK has no disk cache in React Native, so the phone keeps its own copy of the account's data.
// Screens read and write that copy. Unsent edits stay marked `pending` until Firestore confirms them.
// shortcut: Android gives AsyncStorage 6 MB (thousands of tasks), move to SQLite if someone gets close.

export type Col = 'tasks' | 'projects' | 'profile';
export type Fields = Record<string, unknown>;
// The profile is a single document, so it always uses this id.
export const PROFILE_ID = 'me';

type Pending =
  // `repeatOf`: the finished repeating task this one follows.
  { kind: 'create'; repeatOf?: string } | { kind: 'update'; fields: string[] } | { kind: 'delete' };

interface Entry {
  data: Fields;
  pending: Pending | null;
}

export type Change =
  | { type: 'create'; col: Col; id: string; data: Fields; repeatOf?: string }
  | { type: 'update'; col: Col; id: string; data: Fields }
  | { type: 'delete'; col: Col; id: string };

interface Item {
  id: string;
  data: Fields;
}

export interface Reader {
  get: (col: Col, id: string) => Fields | null;
  list: (col: Col) => Item[];
}

interface Store {
  uid: string;
  entries: Map<string, Entry>;
  hydrated: Promise<void>;
  // True once the whole account has been downloaded to this phone.
  loaded: boolean;
  synced: Set<Col>;
  listeners: Map<Col, () => void>;
  waiters: Set<{ resolve: () => void; reject: (error: unknown) => void }>;
  sending: Set<string>;
  retry: ReturnType<typeof setTimeout> | null;
  // Changes run one at a time so memory and disk never disagree.
  queue: Promise<unknown>;
  closed: boolean;
}

const COLS: Col[] = ['tasks', 'projects', 'profile'];
const DATE_FIELDS = ['createdAt', 'updatedAt', 'completedAt'];
const FIRST_LOAD_TIMEOUT_MS = 15_000;
const RETRY_MS = 30_000;

const loadedKey = (uid: string) => `luca.offline/${uid}`;
const diskKey = (uid: string, key: string) => `${loadedKey(uid)}/${key}`;
const keyOf = (col: Col, id: string) => `${col}/${id}`;
const errorCode = (error: unknown) => (error as { code?: unknown } | null)?.code;

let current: Store | null = null;
const watchers = new Set<() => void>();

// Fires when data arrives from another device, not for edits made on this phone.
export function onOfflineChange(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
}

function notify() {
  [...watchers].forEach((watcher) => watcher());
}

function parseEntry(raw: string): Entry {
  const entry = JSON.parse(raw) as Entry;
  for (const field of DATE_FIELDS) {
    const value = entry.data[field];
    if (typeof value === 'string') entry.data[field] = new Date(value);
  }
  return entry;
}

function enqueue<T>(store: Store, work: () => Promise<T>): Promise<T> {
  const result = store.queue.then(work);
  store.queue = result.catch(() => {});
  return result;
}

// Disk first: if saving fails, memory still matches what is stored. `null` removes an entry.
async function commit(store: Store, changes: Map<string, Entry | null>): Promise<void> {
  const saved: [string, string][] = [];
  const removed: string[] = [];
  changes.forEach((entry, key) => {
    if (entry) saved.push([diskKey(store.uid, key), JSON.stringify(entry)]);
    else removed.push(diskKey(store.uid, key));
  });
  if (saved.length > 0) await AsyncStorage.multiSet(saved);
  if (removed.length > 0) await AsyncStorage.multiRemove(removed);
  changes.forEach((entry, key) => {
    if (entry) store.entries.set(key, entry);
    else store.entries.delete(key);
  });
}

async function hydrate(store: Store): Promise<void> {
  const prefix = diskKey(store.uid, '');
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(prefix));
  for (const [key, raw] of await AsyncStorage.multiGet(keys)) {
    if (raw) store.entries.set(key.slice(prefix.length), parseEntry(raw));
  }
  store.loaded = (await AsyncStorage.getItem(loadedKey(store.uid))) !== null;
}

function open(uid: string): Store {
  if (current?.uid === uid) return current;
  if (current) void closeOfflineStore();
  const store: Store = {
    uid,
    entries: new Map(),
    hydrated: Promise.resolve(),
    loaded: false,
    synced: new Set(),
    listeners: new Map(),
    waiters: new Set(),
    sending: new Set(),
    retry: null,
    queue: Promise.resolve(),
    closed: false,
  };
  current = store;
  store.hydrated = hydrate(store).then(
    () => {
      listen(store);
      flush(store);
    },
    (error) => {
      if (current === store) current = null;
      throw error;
    },
  );
  return store;
}

async function ready(uid: string): Promise<Store> {
  const store = open(uid);
  await store.hydrated;
  if (store.loaded) return store;
  // Nothing on this phone yet: the first download needs internet.
  listen(store);
  let timer: ReturnType<typeof setTimeout> | undefined;
  await new Promise<void>((resolve, reject) => {
    const waiter = { resolve, reject };
    store.waiters.add(waiter);
    timer = setTimeout(() => {
      store.waiters.delete(waiter);
      reject(new AppError('OFFLINE', copy.errors.offlineForm, true));
    }, FIRST_LOAD_TIMEOUT_MS);
  }).finally(() => clearTimeout(timer));
  return store;
}

function settle(store: Store, error?: unknown) {
  store.waiters.forEach((waiter) => (error === undefined ? waiter.resolve() : waiter.reject(error)));
  store.waiters.clear();
}

function retryLater(store: Store) {
  if (store.closed || store.retry) return;
  store.retry = setTimeout(() => {
    store.retry = null;
    listen(store);
    flush(store);
  }, RETRY_MS);
}

function listen(store: Store) {
  if (store.closed) return;
  for (const col of COLS) {
    if (store.listeners.has(col)) continue;
    const receive = (fromCache: boolean, docs: DocumentSnapshot[]) => {
      // While offline Firestore reports an empty memory cache; that must never replace the phone's copy.
      if (fromCache || store.closed) return;
      const items = docs.map((item) => {
        const data = item.data({ serverTimestamps: 'estimate' }) ?? {};
        return {
          id: col === 'profile' ? PROFILE_ID : item.id,
          data: Object.fromEntries(Object.entries(data).map(([field, value]) => [field, toDate(value) ?? value])),
        };
      });
      enqueue(store, () => applyServer(store, col, items)).then(
        () => flush(store),
        () => retryLater(store),
      );
    };
    const fail = (error: unknown) => {
      store.listeners.delete(col);
      settle(store, error);
      retryLater(store);
    };
    // Metadata changes are included so a reconnect is reported even when no document changed.
    const options = { includeMetadataChanges: true };
    const stop =
      col === 'profile'
        ? onSnapshot(
            userDoc(store.uid) as DocumentReference,
            options,
            (snapshot: DocumentSnapshot) => receive(snapshot.metadata.fromCache, snapshot.exists() ? [snapshot] : []),
            fail,
          )
        : onSnapshot(
            (col === 'tasks' ? tasksCol(store.uid) : projectsCol(store.uid)) as CollectionReference,
            options,
            (snapshot: QuerySnapshot) => receive(snapshot.metadata.fromCache, snapshot.docs),
            fail,
          );
    store.listeners.set(col, stop);
  }
}

function pick(data: Fields, fields: string[]): Fields {
  return Object.fromEntries(fields.filter((field) => field in data).map((field) => [field, data[field]]));
}

function fingerprint(data: Fields): string {
  const fields = Object.keys(data).filter((field) => field !== 'updatedAt');
  return JSON.stringify(fields.sort().map((field) => [field, data[field]]));
}

// `items` is the full server state of one collection. Unsent edits on this phone stay on top of it.
async function applyServer(store: Store, col: Col, items: Item[]): Promise<void> {
  if (store.closed) return;
  const changes = new Map<string, Entry | null>();
  let visible = false;
  const seen = new Set<string>();
  for (const { id, data: server } of items) {
    const key = keyOf(col, id);
    seen.add(key);
    const entry = store.entries.get(key);
    const pending = entry?.pending ?? null;
    if (pending && pending.kind !== 'update') continue;
    const data = entry && pending ? { ...server, ...pick(entry.data, pending.fields) } : server;
    if (entry && JSON.stringify(entry.data) === JSON.stringify(data)) continue;
    changes.set(key, { data, pending });
    if (!entry || fingerprint(entry.data) !== fingerprint(data)) visible = true;
  }
  store.entries.forEach((entry, key) => {
    if (!key.startsWith(`${col}/`) || seen.has(key)) return;
    if (entry.pending?.kind === 'create' || entry.pending?.kind === 'delete') return;
    // Deleted on another device.
    changes.set(key, null);
    visible = true;
  });
  await commit(store, changes);
  store.synced.add(col);
  if (!store.loaded && store.synced.size === COLS.length) {
    await AsyncStorage.setItem(loadedKey(store.uid), '1');
    store.loaded = true;
    settle(store);
  }
  if (visible) notify();
}

function docRef(uid: string, key: string): DocumentReference {
  const [col, id] = key.split('/');
  if (col === 'profile') return userDoc(uid);
  return col === 'tasks' ? taskDoc(uid, id) : projectDoc(uid, id);
}

// Sends one unsent entry. Returns false when the entry should disappear from this phone.
async function send(store: Store, key: string, { data, pending }: Entry): Promise<boolean> {
  const ref = docRef(store.uid, key);
  const updatedAt = serverTimestamp();
  if (!pending) return true;
  if (pending.kind === 'delete') {
    await deleteDoc(ref);
    return false;
  }
  if (pending.kind === 'update') {
    try {
      await updateDoc(ref, { ...pick(data, pending.fields), updatedAt });
      return true;
    } catch (error) {
      // Deleted on another device: the delete wins.
      if (errorCode(error) === 'not-found') return false;
      throw error;
    }
  }
  if (!pending.repeatOf) {
    await setDoc(ref, { ...data, updatedAt });
    return true;
  }
  // Two devices can finish the same repeating task. Only the first one to arrive creates the next task.
  const sourceRef = taskDoc(store.uid, pending.repeatOf);
  return runTransaction(db, async (transaction) => {
    const source = await transaction.get(sourceRef);
    const own = await transaction.get(ref);
    if (!own.exists() && !source.data()?.repeat) return false;
    transaction.set(ref, { ...data, updatedAt });
    if (source.exists()) transaction.update(sourceRef, { repeat: null, updatedAt });
    return true;
  });
}

// Tries every unsent entry. Offline, Firestore holds each write until the connection returns.
function flush(store: Store) {
  if (store.closed) return;
  // A finished repeating task waits for its next one, whose transaction needs the server's `repeat` untouched.
  const held = new Set<string>();
  store.entries.forEach(({ pending }) => {
    if (pending?.kind === 'create' && pending.repeatOf) held.add(keyOf('tasks', pending.repeatOf));
  });
  store.entries.forEach((entry, key) => {
    if (!entry.pending || store.sending.has(key) || held.has(key)) return;
    store.sending.add(key);
    send(store, key, entry)
      .then((keep) =>
        enqueue(store, async () => {
          if (store.closed) return;
          const latest = store.entries.get(key);
          if (!latest) return;
          if (!keep) {
            // A task deleted here was already hidden; anything else vanishing is news to the screens.
            await commit(store, new Map([[key, null]]));
            if (entry.pending?.kind !== 'delete') notify();
          } else if (latest.pending === entry.pending) {
            await commit(store, new Map([[key, { data: latest.data, pending: null }]]));
          }
        }),
      )
      .then(
        () => {
          store.sending.delete(key);
          // Picks up edits made while this one was being sent.
          flush(store);
        },
        () => {
          store.sending.delete(key);
          retryLater(store);
        },
      );
  });
}

function reader(entries: Map<string, Entry>): Reader {
  return {
    get: (col, id) => {
      const entry = entries.get(keyOf(col, id));
      return entry && entry.pending?.kind !== 'delete' ? entry.data : null;
    },
    list: (col) => {
      const items: Item[] = [];
      entries.forEach((entry, key) => {
        if (key.startsWith(`${col}/`) && entry.pending?.kind !== 'delete') {
          items.push({ id: key.slice(col.length + 1), data: entry.data });
        }
      });
      return items;
    },
  };
}

export async function readOffline(uid: string): Promise<Reader> {
  return reader((await ready(uid)).entries);
}

function nextEntry(store: Store, change: Change, now: Date): Entry {
  const entry = store.entries.get(keyOf(change.col, change.id));
  const pending = entry?.pending ?? null;
  if (change.type === 'delete') return { data: {}, pending: { kind: 'delete' } };
  if (change.type === 'create') {
    // A source the server has never seen cannot have been finished on another device.
    const source = change.repeatOf ? store.entries.get(keyOf('tasks', change.repeatOf)) : undefined;
    const repeatOf = source && source.pending?.kind !== 'create' ? change.repeatOf : undefined;
    return { data: { ...change.data, createdAt: now, updatedAt: now }, pending: { kind: 'create', repeatOf } };
  }
  if (!entry || pending?.kind === 'delete') throw new AppError('NOT_FOUND', "We couldn't find that.");
  const fields = pending?.kind === 'update' ? pending.fields : [];
  return {
    data: { ...entry.data, ...change.data, updatedAt: now },
    pending:
      pending?.kind === 'create'
        ? { ...pending }
        : { kind: 'update', fields: [...new Set([...fields, ...Object.keys(change.data)])] },
  };
}

// Saves changes on the phone, all or nothing, then sends them in the background. `plan` sees the latest data.
export async function writeOffline<T>(
  uid: string,
  plan: (read: Reader) => { changes: Change[]; result: T },
): Promise<T> {
  const store = await ready(uid);
  const result = await enqueue(store, async () => {
    const planned = plan(reader(store.entries));
    const now = new Date();
    await commit(
      store,
      new Map(planned.changes.map((change) => [keyOf(change.col, change.id), nextEntry(store, change, now)])),
    );
    return planned.result;
  });
  flush(store);
  return result;
}

function stop(store: Store) {
  store.closed = true;
  if (current === store) current = null;
  store.listeners.forEach((unsubscribe) => unsubscribe());
  if (store.retry) clearTimeout(store.retry);
  settle(store, new AppError('UNAUTHORIZED', 'Session expired. Sign in again.'));
}

async function erase(uid: string): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((key) => key === loadedKey(uid) || key.startsWith(diskKey(uid, ''))));
}

// Sign-out: removes the account's data from the phone, unless edits are still unsent. Those stay for its next sign-in.
export async function closeOfflineStore(): Promise<void> {
  const store = current;
  if (!store) return;
  stop(store);
  try {
    await store.hydrated;
    await store.queue;
    const unsent = [...store.entries.values()].some((entry) => entry.pending);
    if (!unsent && (current as Store | null)?.uid !== store.uid) await erase(store.uid);
  } catch {
    // Storage failed; the data stays under this account's own keys.
  }
}

// Account deletion: drops everything, including unsent edits, so nothing is written back.
export async function discardOfflineData(uid: string): Promise<void> {
  const store = current;
  if (store?.uid === uid) {
    stop(store);
    await store.queue;
  }
  await erase(uid);
}
