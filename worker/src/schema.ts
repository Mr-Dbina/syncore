import { z } from 'zod';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidDate(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export const dateString = z.string().refine(isValidDate, { message: 'invalid_date' });
export const timeString = z.string().regex(TIME_RE);
export const priority = z.enum(['high', 'medium', 'low']);
export type Priority = z.infer<typeof priority>;

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);

export const taskInput = z
  .strictObject({
    title: trimmed(1, 120),
    notes: z.string().max(1000).optional(),
    priority,
    dueDate: dateString.nullable().optional(),
    dueTime: timeString.nullable().optional(),
  })
  .refine((task) => task.dueTime == null || task.dueDate != null, {
    path: ['dueTime'],
    message: 'due_time_requires_date',
  });
export type TaskInput = z.infer<typeof taskInput>;

export const questionsRequest = z.strictObject({ task: taskInput });

const QUESTION_IDS = ['q1', 'q2', 'q3', 'q4', 'q5'] as const;

export const breakdownRequest = z.strictObject({
  task: taskInput,
  answers: z
    .array(
      z.strictObject({
        questionId: z.enum(QUESTION_IDS),
        prompt: trimmed(1, 140),
        answer: trimmed(1, 120),
      }),
    )
    .length(5)
    .refine((answers) => answers.every((answer, index) => answer.questionId === QUESTION_IDS[index]), {
      message: 'answers_out_of_order',
    }),
});
export type BreakdownRequest = z.infer<typeof breakdownRequest>;

// Groq output contracts (Doc 2 3.5). Extra keys are tolerated from the model but never forwarded.
export const groqQuestions = z.object({
  questions: z
    .array(
      z.object({
        prompt: trimmed(1, 140),
        options: z
          .array(trimmed(1, 60))
          .min(2)
          .max(4)
          .refine((options) => new Set(options.map((option) => option.toLowerCase())).size === options.length, {
            message: 'duplicate_options',
          }),
      }),
    )
    .length(5),
});

export const groqSubtasks = z.object({
  subtasks: z
    .array(
      z.object({
        title: trimmed(1, 120),
        priority,
        estimateMinutes: z.number().int().min(5).max(240),
      }),
    )
    .min(3)
    .max(7),
});

export interface Question {
  id: string;
  prompt: string;
  options: { id: string; label: string }[];
  allowCustom: true;
}

export interface GeneratedSubtask {
  title: string;
  priority: Priority;
  estimateMinutes: number;
}

export function normalizeQuestions(raw: z.infer<typeof groqQuestions>): Question[] {
  return raw.questions.map((question, index) => ({
    id: `q${index + 1}`,
    prompt: question.prompt,
    options: question.options.map((label, optionIndex) => ({ id: `o${optionIndex + 1}`, label })),
    allowCustom: true,
  }));
}

const RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export function normalizeSubtasks(raw: z.infer<typeof groqSubtasks>): GeneratedSubtask[] {
  // Array.prototype.sort is stable, so AI order is preserved inside each priority group.
  return raw.subtasks
    .map((item) => ({ title: item.title, priority: item.priority, estimateMinutes: item.estimateMinutes }))
    .sort((a, b) => RANK[a.priority] - RANK[b.priority]);
}
