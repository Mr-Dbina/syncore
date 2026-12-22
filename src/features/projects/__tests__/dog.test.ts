import { defaultCalendarSync } from '@/features/tasks/taskRules';
import type { Task } from '@/types/domain';

import {
  buildHistory,
  dogAge,
  mapDog,
  parseWeight,
  validateDog,
  validateLogEntry,
  vetSummary,
  withDogContext,
} from '../dog';

const TODAY = '2026-12-22';
const dog = { breed: 'Aspin', birthday: '2023-05-01', notes: 'Allergic to chicken', log: [] };

function task(patch: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Deworm',
    notes: '',
    dueDate: null,
    dueTime: null,
    priority: 'medium',
    projectId: 'p1',
    subtasks: [],
    status: 'todo',
    completedAt: null,
    calendar: defaultCalendarSync(),
    createdAt: null,
    updatedAt: null,
    ...patch,
  };
}

it('reads stored dogs and drops broken log entries', () => {
  expect(mapDog(undefined)).toBeNull();
  expect(mapDog({ breed: 5, birthday: 'soon', log: [null, { id: 'a' }, { id: 'b', date: '2026-01-02' }] })).toEqual({
    breed: '',
    birthday: null,
    notes: '',
    log: [{ id: 'b', date: '2026-01-02', note: '', weightKg: null }],
  });
});

it('counts age by full months and years', () => {
  expect(dogAge('2026-12-01', TODAY)).toBe('Under 1 month old');
  expect(dogAge('2026-11-22', TODAY)).toBe('1 month old');
  expect(dogAge('2025-12-23', TODAY)).toBe('11 months old');
  expect(dogAge('2025-12-22', TODAY)).toBe('1 year old');
  expect(dogAge('2023-05-01', TODAY)).toBe('3 years old');
});

it('validates profiles and log entries', () => {
  expect(validateDog(dog, TODAY)).toBeNull();
  expect(validateDog({ ...dog, birthday: '2026-12-23' }, TODAY)).toBe('dog.birthdayInvalid');
  const entry = { date: TODAY, note: '', weightKg: parseWeight('12,5') };
  expect(validateLogEntry(entry, TODAY)).toBeNull();
  expect(validateLogEntry({ ...entry, weightKg: parseWeight('abc') }, TODAY)).toBe('dog.entryWeightInvalid');
  expect(validateLogEntry({ ...entry, weightKg: parseWeight('') }, TODAY)).toBe('dog.entryEmpty');
  expect(validateLogEntry({ ...entry, date: '2026-12-23' }, TODAY)).toBe('dog.entryDateInvalid');
});

it('merges finished care and log entries, newest first, into a vet summary', () => {
  const finished = [task({ title: 'Rabies shot', notes: 'Batch 7', completedAt: new Date(2026, 5, 2) })];
  const log = [
    { id: 'a', date: '2026-08-01', note: 'After bath', weightKg: 12.5 },
    { id: 'b', date: '2026-01-01', note: 'Limping', weightKg: null },
  ];
  const history = buildHistory(finished, log);
  expect(history.map((item) => item.title)).toEqual(['12.5 kg', 'Rabies shot', 'Limping']);
  const text = vetSummary({ name: 'Mocha', dog }, [task({ dueDate: '2027-01-05' })], history, TODAY, true);
  expect(text).toContain('Mocha: care summary');
  expect(text).toContain('3 years old');
  expect(text).toMatch(/2027: Deworm/);
  expect(text).toContain('Rabies shot (Batch 7)');
  expect(text).toContain('Only the latest 100');
});

it('adds dog details to AI notes, keeps task notes first, and stays within 1,000 characters', () => {
  const project = { name: 'Mocha', dog };
  const original = task({ notes: 'Morning only' });
  const sent = withDogContext(original, project, TODAY);
  expect(sent.notes).toMatch(/^Morning only\nThis task is for a dog named Mocha\. Breed: Aspin\. Age: 3 years old\./);
  expect(original.notes).toBe('Morning only');
  expect(withDogContext(task({ notes: 'x'.repeat(995) }), project, TODAY).notes).toHaveLength(1000);
  expect(withDogContext(original, { name: 'School', dog: null }, TODAY)).toBe(original);
});
