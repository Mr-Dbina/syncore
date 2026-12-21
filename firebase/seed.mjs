import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const projectId = process.env.FIREBASE_PROJECT_ID;
const firestoreEmulator = process.env.FIRESTORE_EMULATOR_HOST;
const authEmulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const password = process.env.SEED_PASSWORD;

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!firestoreEmulator || !authEmulator) {
  fail('Seed refuses to run: set FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST.');
}
if (!projectId || !['demo-syncore-rules', 'syncore-dev'].includes(projectId)) {
  fail('Seed refuses to run: FIREBASE_PROJECT_ID must be demo-syncore-rules or syncore-dev.');
}
if (!password || password.length < 8) {
  fail('Seed refuses to run: SEED_PASSWORD must be at least 8 characters.');
}

const email = 'dev@syncore.local';
const authBase = `http://${authEmulator}/identitytoolkit.googleapis.com/v1/accounts`;
const apiKey = 'demo-api-key';

async function authRequest(path, body) {
  const response = await fetch(`${authBase}:${path}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { response, json: await response.json() };
}

async function ensureAuthUser() {
  const signUp = await authRequest('signUp', { email, password, returnSecureToken: true });
  if (signUp.response.ok) return signUp.json.localId;
  const signIn = await authRequest('signInWithPassword', { email, password, returnSecureToken: true });
  if (signIn.response.ok) return signIn.json.localId;
  fail(`Could not create or sign in seed user: ${signIn.json?.error?.message ?? 'unknown error'}`);
}

function localDate(offsetDays) {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function subtaskId(n) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

function sub(n, title, priority, estimateMinutes, isDone = false) {
  return { id: subtaskId(n), title, priority, estimateMinutes, isDone };
}

const calendarOff = {
  enabled: false,
  eventId: null,
  calendarId: null,
  syncStatus: 'none',
  lastSyncedAt: null,
};

const app = initializeApp({ projectId });
const db = getFirestore(app);
const uid = await ensureAuthUser();
const now = Timestamp.now();
const userRef = db.doc(`users/${uid}`);

await userRef.set({
  displayName: 'Dev Tester',
  email,
  calendarConnected: false,
  calendarEmail: null,
  createdAt: now,
  updatedAt: now,
});

const projects = [
  { id: 'proj-health', name: 'Health' },
  { id: 'proj-thesis', name: 'Thesis' },
];
for (const project of projects) {
  await db.doc(`users/${uid}/projects/${project.id}`).set({
    name: project.name,
    createdAt: now,
    updatedAt: now,
  });
}

const tasks = [
  {
    id: 'task-today-timed',
    title: 'Review for biology exam',
    dueDate: localDate(0),
    dueTime: '09:00',
    priority: 'high',
    projectId: 'proj-thesis',
    status: 'in_progress',
    completedAt: null,
    subtasks: [
      sub(1, 'Review cell division diagrams', 'high', 25, true),
      sub(2, 'Practice genetics problems', 'high', 30),
      sub(3, 'Summarize ecology chapter', 'medium', 20),
      sub(4, 'Skim chapter 6 key terms', 'low', 10),
    ],
    calendar: calendarOff,
  },
  {
    id: 'task-overdue',
    title: 'Submit library book',
    dueDate: localDate(-3),
    dueTime: null,
    priority: 'medium',
    projectId: null,
    status: 'todo',
    completedAt: null,
    subtasks: [],
    calendar: calendarOff,
  },
  {
    id: 'task-today-done',
    title: 'Drink water',
    dueDate: localDate(0),
    dueTime: null,
    priority: 'low',
    projectId: 'proj-health',
    status: 'done',
    completedAt: now,
    subtasks: [],
    calendar: calendarOff,
  },
  {
    id: 'task-undated',
    title: 'Plan weekend trip',
    dueDate: null,
    dueTime: null,
    priority: 'high',
    projectId: null,
    status: 'todo',
    completedAt: null,
    subtasks: [sub(5, 'Pick a destination', 'high', 15), sub(6, 'Compare travel times', 'medium', 20), sub(7, 'Book a place to stay', 'low', 10)],
    calendar: calendarOff,
  },
  {
    id: 'task-tomorrow',
    title: 'Buy groceries',
    dueDate: localDate(1),
    dueTime: '18:30',
    priority: 'medium',
    projectId: null,
    status: 'todo',
    completedAt: null,
    subtasks: [],
    calendar: calendarOff,
  },
  {
    id: 'task-synced-demo',
    title: 'Call dentist',
    dueDate: localDate(2),
    dueTime: '10:00',
    priority: 'medium',
    projectId: 'proj-health',
    status: 'todo',
    completedAt: null,
    subtasks: [],
    calendar: {
      enabled: true,
      eventId: 'evt_demo_00001',
      calendarId: 'demo@group.calendar.google.com',
      syncStatus: 'synced',
      lastSyncedAt: now,
    },
  },
];

for (const task of tasks) {
  const { id, ...data } = task;
  await db.doc(`users/${uid}/tasks/${id}`).set({ ...data, notes: '', createdAt: now, updatedAt: now });
}

console.log(`Seed complete: ${email} owns ${projects.length} projects and ${tasks.length} tasks.`);
process.exit(0);
