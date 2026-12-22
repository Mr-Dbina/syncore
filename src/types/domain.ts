export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskRepeat = 'weekly' | 'monthly' | 'quarterly' | 'halfYearly' | 'yearly';
export type SyncStatus = 'none' | 'pending' | 'synced' | 'error';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface Subtask {
  id: string;
  title: string;
  priority: TaskPriority;
  estimateMinutes: number;
  isDone: boolean;
}

export interface CalendarSync {
  enabled: boolean;
  eventId: string | null;
  calendarId: string | null;
  syncStatus: SyncStatus;
  lastSyncedAt: Date | null;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: TaskPriority;
  projectId: string | null;
  subtasks: Subtask[];
  status: TaskStatus;
  completedAt: Date | null;
  calendar: CalendarSync;
  repeat?: TaskRepeat | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface TaskInput {
  title: string;
  notes?: string;
  dueDate?: string | null;
  dueTime?: string | null;
  priority?: TaskPriority;
  projectId?: string | null;
  repeat?: TaskRepeat | null;
}

export interface DogLogEntry {
  id: string;
  date: string;
  note: string;
  weightKg: number | null;
}

export interface DogDetails {
  breed: string;
  birthday: string | null;
  notes: string;
}

export interface DogProfile extends DogDetails {
  log: DogLogEntry[];
}

export interface Project {
  id: string;
  name: string;
  dog?: DogProfile | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface UserProfile {
  displayName: string;
  email: string;
  calendarConnected: boolean;
  calendarEmail: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}
