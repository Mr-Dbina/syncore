import { render, screen, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { copy } from '@/lib/copy';
import { darkColors, lightColors, ThemeProvider } from '@/theme';

import { TaskForm, type TaskFormValues } from '../TaskForm';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
let mockScheme = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ default: () => mockScheme }));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }), usePreventRemove: () => () => {} }));
jest.mock('@/features/projects/ProjectsProvider', () => ({
  useProjects: () => ({
    projects: [{ id: 'p1', name: 'School' }],
    byId: new Map([['p1', { id: 'p1', name: 'School' }]]),
  }),
}));

const onSubmit = jest.fn(async () => {});
const LABELS = [copy.task.repeatNone, ...Object.values(copy.task.repeat)];

const field = (value: string) => screen.getByRole('button', { name: `${copy.task.field.repeat}, ${value}` });
const option = (name: string) => screen.getByRole('radio', { name });

async function renderForm(patch: Partial<TaskFormValues> = {}) {
  const initial: TaskFormValues = {
    title: 'Flea treatment',
    notes: '',
    dueDate: '2026-12-23',
    dueTime: null,
    priority: 'medium',
    projectId: null,
    repeat: null,
    ...patch,
  };
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 360, height: 640 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>
        <TaskForm heading="Task" initial={initial} submitLabel={copy.task.save} onSubmit={onSubmit} />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  return userEvent.setup();
}

beforeEach(() => {
  onSubmit.mockClear();
  mockScheme = 'light';
});

it('picks a repeat from the sheet, closes it, and saves the choice', async () => {
  const user = await renderForm();
  expect(screen.queryByText(copy.task.field.repeatHelp)).toBeNull();
  expect(screen.queryByRole('radio', { name: copy.task.repeat.weekly })).toBeNull();

  await user.press(field(copy.task.repeatNone));
  for (const label of LABELS) expect(option(label)).toBeOnTheScreen();
  expect(option(copy.task.repeatNone)).toBeSelected();

  await user.press(option(copy.task.repeat.quarterly));
  expect(screen.queryByRole('radio', { name: copy.task.repeat.quarterly })).toBeNull();
  expect(field(copy.task.repeat.quarterly)).toBeOnTheScreen();
  expect(screen.getByText(copy.task.field.repeatHelp)).toBeOnTheScreen();

  await user.press(screen.getByRole('button', { name: copy.task.save }));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ repeat: 'quarterly' }));
});

it('closes without changing the saved repeat', async () => {
  const user = await renderForm({ repeat: 'weekly' });
  await user.press(field(copy.task.repeat.weekly));
  expect(option(copy.task.repeat.weekly)).toBeSelected();
  // The form header, the backdrop, and the sheet header each have a Close button; the last is the sheet's.
  await user.press(screen.getAllByRole('button', { name: copy.action.close }).at(-1)!);
  expect(screen.queryByRole('radio', { name: copy.task.repeat.weekly })).toBeNull();
  expect(field(copy.task.repeat.weekly)).toBeOnTheScreen();
});

it('needs a due date first', async () => {
  await renderForm({ dueDate: null });
  expect(field(copy.task.repeatNone)).toBeDisabled();
});

it('still picks a project', async () => {
  const user = await renderForm();
  await user.press(screen.getByRole('button', { name: `${copy.task.field.project}, ${copy.task.projectNone}` }));
  await user.press(option('School'));
  expect(screen.getByRole('button', { name: `${copy.task.field.project}, School` })).toBeOnTheScreen();
});

it.each([
  ['light', lightColors],
  ['dark', darkColors],
])('highlights the current repeat in the %s palette', async (scheme, colors) => {
  mockScheme = scheme;
  const user = await renderForm({ repeat: 'yearly' });
  await user.press(field(copy.task.repeat.yearly));
  expect(StyleSheet.flatten(option(copy.task.repeat.yearly).props.style).backgroundColor).toBe(colors.accentSoft);
});
