import { render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { copy } from '@/lib/copy';
import { darkColors, lightColors, ThemeProvider } from '@/theme';

import { DateField } from '../DateField';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/dates', () => ({ ...jest.requireActual('@/lib/dates'), todayLocalDate: () => '2026-12-23' }));
let mockScheme = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ default: () => mockScheme }));

const onChange = jest.fn();

function Field({ mode, initial = null }: { mode: 'date' | 'time'; initial?: string | null }) {
  const [value, setValue] = useState(initial);
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 360, height: 640 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>
        <DateField
          mode={mode}
          label="Due"
          value={value}
          emptyText="None"
          clearLabel="Clear"
          onChange={(next) => {
            onChange(next);
            setValue(next);
          }}
        />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const radio = (name: string) => screen.getByRole('radio', { name });

async function open(mode: 'date' | 'time', initial?: string) {
  const user = userEvent.setup();
  await render(<Field mode={mode} initial={initial} />);
  await user.press(button(/^Due, /));
  return user;
}

beforeEach(() => {
  onChange.mockClear();
  mockScheme = 'light';
});

describe('date picker', () => {
  it.each([
    [copy.picker.today, '2026-12-23'],
    [copy.picker.tomorrow, '2026-12-24'],
    [copy.picker.nextWeek, '2026-12-30'],
  ])('%s chip confirms %s', async (chip, expected) => {
    const user = await open('date');
    await user.press(button(chip));
    expect(onChange).not.toHaveBeenCalled();
    await user.press(button(copy.picker.confirm));
    expect(onChange).toHaveBeenCalledWith(expected);
  });

  it('picks a day in another month from the grid', async () => {
    const user = await open('date', '2026-12-31');
    await user.press(button(copy.calendar.nextMonth));
    expect(screen.getByText('January 2027')).toBeOnTheScreen();
    await user.press(button('Friday, January 15, 2027'));
    await user.press(button(copy.picker.confirm));
    expect(onChange).toHaveBeenCalledWith('2027-01-15');
  });

  it('forgets a cancelled choice', async () => {
    const user = await open('date', '2026-12-25');
    await user.press(button(copy.picker.tomorrow));
    await user.press(button(copy.action.cancel));
    expect(onChange).not.toHaveBeenCalled();
    await user.press(button(/^Due, /));
    expect(button('Friday, December 25, 2026')).toBeSelected();
  });

  it('stops at the last supported month', async () => {
    await open('date', '2100-12-31');
    expect(button(copy.calendar.nextMonth)).toBeDisabled();
  });
});

describe('time picker', () => {
  it('confirms a preset', async () => {
    const user = await open('time');
    await user.press(button('1:00 PM'));
    await user.press(button(copy.picker.confirm));
    expect(onChange).toHaveBeenCalledWith('13:00');
  });

  it.each([
    ['09:00', '12', '05', 'AM', '00:05'],
    ['09:00', '12', '00', 'PM', '12:00'],
    ['00:30', '11', '59', 'PM', '23:59'],
  ])('fine-tunes %s to %s:%s %s', async (initial, hour, minute, period, expected) => {
    const user = await open('time', initial);
    await user.press(radio(`${copy.picker.hour} ${hour}`));
    await user.press(radio(`${copy.picker.minute} ${minute}`));
    await user.press(radio(`${copy.picker.period} ${period}`));
    await user.press(button(copy.picker.confirm));
    expect(onChange).toHaveBeenCalledWith(expected);
  });

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ])('uses the %s palette', async (scheme, colors) => {
    mockScheme = scheme;
    await open('time', '09:00');
    const selected = radio(`${copy.picker.hour} 9`);
    expect(selected).toBeSelected();
    expect(StyleSheet.flatten(selected.props.style).backgroundColor).toBe(colors.accent);
  });
});
