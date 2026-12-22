export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskRepeat = 'weekly' | 'monthly' | 'quarterly' | 'halfYearly' | 'yearly';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface Subtask {
  id: string;
  title: string;
  priority: TaskPriority;
  estimateMinutes: number;
  isDone: boolean;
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

export interface Project {
  id: string;
  name: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface UserProfile {
  displayName: string;
  email: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}
