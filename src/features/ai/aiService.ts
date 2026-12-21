import { AppError } from '@/lib/errors';
import { callWorker, type WorkerRequest } from '@/lib/worker';
import type { Task } from '@/types/domain';

import { AI_MAX_SUBTASKS, AI_MIN_SUBTASKS, type AiSubtaskInput } from '../tasks/taskRules';

export interface AiQuestion {
  id: string;
  prompt: string;
  options: { id: string; label: string }[];
}

export interface AiAnswer {
  questionId: string;
  prompt: string;
  answer: string;
}

type Options = Pick<WorkerRequest, 'signal' | 'fetchImpl'>;

// Exactly the API-2/API-3 task shape; the Worker rejects unknown keys.
export function aiTaskInput(task: Task) {
  return {
    title: task.title,
    notes: task.notes,
    priority: task.priority,
    dueDate: task.dueDate,
    dueTime: task.dueDate ? task.dueTime : null,
  };
}

function unavailable(): AppError {
  return new AppError('AI_UNAVAILABLE', "AI couldn't build that. Your task is unchanged.", true);
}

// API-2
export async function generateQuestions(task: Task, options: Options = {}): Promise<AiQuestion[]> {
  const data = await callWorker<{ questions?: AiQuestion[] }>('/v1/ai/questions', {
    ...options,
    body: { task: aiTaskInput(task) },
  });
  const questions = data?.questions;
  if (!Array.isArray(questions) || questions.length !== 5) throw unavailable();
  return questions;
}

// API-3
export async function generateBreakdown(
  task: Task,
  answers: AiAnswer[],
  options: Options = {},
): Promise<AiSubtaskInput[]> {
  const data = await callWorker<{ subtasks?: AiSubtaskInput[] }>('/v1/ai/breakdown', {
    ...options,
    body: { task: aiTaskInput(task), answers },
  });
  const subtasks = data?.subtasks;
  if (!Array.isArray(subtasks) || subtasks.length < AI_MIN_SUBTASKS || subtasks.length > AI_MAX_SUBTASKS) {
    throw unavailable();
  }
  return subtasks;
}
