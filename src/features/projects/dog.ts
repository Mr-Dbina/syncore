import { copy, fmt } from '@/lib/copy';
import { formatLongDate, isValidDateString, parseLocalDate, toLocalDateString } from '@/lib/dates';
import type { DogDetails, DogLogEntry, DogProfile, Task } from '@/types/domain';

export const MAX_LOG_ENTRIES = 200;
const MAX_AI_NOTES = 1000;

function mapLogEntry(value: unknown): DogLogEntry[] {
  const entry = value as Partial<DogLogEntry> | null;
  if (!entry || typeof entry.id !== 'string') return [];
  if (typeof entry.date !== 'string' || !isValidDateString(entry.date)) return [];
  return [
    {
      id: entry.id,
      date: entry.date,
      note: typeof entry.note === 'string' ? entry.note : '',
      weightKg: typeof entry.weightKg === 'number' ? entry.weightKg : null,
    },
  ];
}

export function mapDog(value: unknown): DogProfile | null {
  if (!value || typeof value !== 'object') return null;
  const dog = value as Record<string, unknown>;
  return {
    breed: typeof dog.breed === 'string' ? dog.breed : '',
    birthday: typeof dog.birthday === 'string' && isValidDateString(dog.birthday) ? dog.birthday : null,
    notes: typeof dog.notes === 'string' ? dog.notes : '',
    log: Array.isArray(dog.log) ? dog.log.flatMap(mapLogEntry) : [],
  };
}

export function validateDog(dog: DogDetails, today: string): string | null {
  if (dog.breed.trim().length > 60) return 'dog.breedOverLimit';
  if (dog.notes.trim().length > 500) return 'dog.notesOverLimit';
  if (dog.birthday !== null && (!isValidDateString(dog.birthday) || dog.birthday > today)) return 'dog.birthdayInvalid';
  return null;
}

// Accepts "12.5" and "12,5". Empty means no weight; NaN fails validation.
export function parseWeight(text: string): number | null {
  const trimmed = text.trim().replace(',', '.');
  return trimmed === '' ? null : Number(trimmed);
}

export function validateLogEntry(entry: Omit<DogLogEntry, 'id'>, today: string): string | null {
  if (!isValidDateString(entry.date) || entry.date > today) return 'dog.entryDateInvalid';
  if (entry.weightKg !== null && !(entry.weightKg >= 0.1 && entry.weightKg <= 150)) return 'dog.entryWeightInvalid';
  if (entry.note.trim().length > 300) return 'dog.entryNoteOverLimit';
  if (entry.note.trim() === '' && entry.weightKg === null) return 'dog.entryEmpty';
  return null;
}

export function dogAge(birthday: string, today: string): string {
  const born = parseLocalDate(birthday);
  const now = parseLocalDate(today);
  const months =
    (now.getFullYear() - born.getFullYear()) * 12 +
    (now.getMonth() - born.getMonth()) -
    (now.getDate() < born.getDate() ? 1 : 0);
  const years = Math.floor(months / 12);
  if (years > 1) return fmt(copy.dog.age.years, { count: years });
  if (years === 1) return copy.dog.age.year;
  if (months > 1) return fmt(copy.dog.age.months, { count: months });
  return months === 1 ? copy.dog.age.month : copy.dog.age.new;
}

export interface HistoryItem {
  id: string;
  date: string | null;
  title: string;
  detail: string;
  source: 'task' | 'log';
}

export function buildHistory(finished: Task[], log: DogLogEntry[]): HistoryItem[] {
  const items: HistoryItem[] = [
    ...finished.map((task) => ({
      id: task.id,
      date: task.completedAt ? toLocalDateString(task.completedAt) : null,
      title: task.title,
      detail: task.notes,
      source: 'task' as const,
    })),
    ...log.map((entry) => {
      const weight = entry.weightKg === null ? '' : fmt(copy.dog.weight, { kg: entry.weightKg });
      return {
        id: entry.id,
        date: entry.date,
        title: weight || entry.note,
        detail: weight ? entry.note : '',
        source: 'log' as const,
      };
    }),
  ];
  return items.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

export interface DogProject {
  name: string;
  dog?: DogProfile | null;
}

export function vetSummary(
  project: DogProject,
  upcoming: Task[],
  history: HistoryItem[],
  today: string,
  historyLimited: boolean,
): string {
  const { dog } = project;
  const date = (value: string | null) => (value ? formatLongDate(value) : copy.dog.noDate);
  const list = (lines: string[]) => (lines.length > 0 ? lines.map((line) => `- ${line}`) : [`- ${copy.dog.none}`]);
  return [
    fmt(copy.dog.summaryTitle, { name: project.name }),
    formatLongDate(today),
    '',
    ...(dog?.breed ? [`${copy.dog.breed}: ${dog.breed}`] : []),
    ...(dog?.birthday ? [`${copy.dog.birthday}: ${date(dog.birthday)} (${dogAge(dog.birthday, today)})`] : []),
    ...(dog?.notes ? [`${copy.dog.notes}: ${dog.notes}`] : []),
    '',
    copy.dog.upcoming,
    ...list(upcoming.map((task) => `${date(task.dueDate)}: ${task.title}`)),
    '',
    copy.dog.history,
    ...list(history.map((item) => `${date(item.date)}: ${item.title}${item.detail ? ` (${item.detail})` : ''}`)),
    ...(historyLimited ? ['', copy.dog.historyLimit] : []),
  ].join('\n');
}

// The Worker accepts only the task shape, so dog details travel inside notes. The task's own notes come
// first; only dog text is cut at the Worker's limit. The result is for the AI request and is never saved.
export function withDogContext(task: Task, project: DogProject | null, today: string): Task {
  const dog = project?.dog;
  if (!project || !dog) return task;
  const about = [
    `This task is for a dog named ${project.name}.`,
    dog.breed ? `Breed: ${dog.breed}.` : '',
    dog.birthday ? `Age: ${dogAge(dog.birthday, today)}.` : '',
    dog.notes ? `About the dog: ${dog.notes}` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return { ...task, notes: [task.notes, about].filter(Boolean).join('\n').slice(0, MAX_AI_NOTES) };
}
