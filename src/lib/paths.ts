import { collection, doc, type CollectionReference, type DocumentReference } from 'firebase/firestore';

import { db } from './firebase';

export function userDoc(uid: string): DocumentReference {
  return doc(db, 'users', uid);
}

export function projectsCol(uid: string): CollectionReference {
  return collection(db, 'users', uid, 'projects');
}

export function projectDoc(uid: string, projectId: string): DocumentReference {
  return doc(db, 'users', uid, 'projects', projectId);
}

export function tasksCol(uid: string): CollectionReference {
  return collection(db, 'users', uid, 'tasks');
}

export function taskDoc(uid: string, taskId: string): DocumentReference {
  return doc(db, 'users', uid, 'tasks', taskId);
}
