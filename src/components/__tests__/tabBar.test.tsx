import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import * as Reanimated from 'react-native-reanimated';

import { motionTransform, TabBar, type Motion } from '@/components/TabBar';
import { copy } from '@/lib/copy';
import { ThemeProvider } from '@/theme';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const navigateToTab = jest.fn();
const props = {
  state: { index: 0, routes: ['today', 'calendar', 'projects', 'settings'].map((name) => ({ key: name, name })) },
  navigateToTab,
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
} as unknown as ComponentProps<typeof TabBar>;

const timing = jest.spyOn(Reanimated, 'withTiming');
const repeat = jest.spyOn(Reanimated, 'withRepeat');
beforeEach(() => jest.clearAllMocks());

it.each([copy.tab.today, copy.tab.calendar, copy.tab.addLabel, copy.tab.projects, copy.tab.settings])(
  '%s starts one animation per tap, never on mount, and never loops',
  async (label) => {
    await render(<TabBar {...props} />, { wrapper: ThemeProvider });
    expect(timing).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText(label));
    expect(timing).toHaveBeenCalledTimes(1);
    // No reduceMotion override, so Reanimated follows the system setting.
    expect(timing).toHaveBeenCalledWith(1, { duration: expect.any(Number) });
    expect(repeat).not.toHaveBeenCalled();
  },
);

it.each<[Motion, object, object]>([
  ['hop', { translateY: 0 }, { translateY: 0 }],
  ['shake', { rotate: '0deg' }, { rotate: '0deg' }],
  ['pop', { scale: 1 }, { scale: 1 }],
  ['spin', { rotate: '0deg' }, { rotate: '360deg' }],
])('%s moves in the middle and is at rest at both ends', (motion, start, end) => {
  expect(motionTransform(motion, 0)).toEqual([start]);
  expect(motionTransform(motion, 1)).toEqual([end]);
  expect([[start], [end]]).not.toContainEqual(motionTransform(motion, 0.4));
});

it('cuts a centered notch and raises the bar over the screen without covering its touches', async () => {
  await render(<TabBar {...props} insets={{ ...props.insets, bottom: 48 }} />, { wrapper: ThemeProvider });
  // Jest's window is 750 wide, so the notch bottom sits at x = 375.
  expect(screen.getByTestId('tab-bar-notch').props.d).toContain(' 375 40S');
  const bar = screen.getByTestId('tab-bar');
  expect(bar.props.pointerEvents).toBe('box-none');
  // 64 of bar plus the system inset stay in the layout; the other 18 overlap the screen.
  const style = StyleSheet.flatten(bar.props.style);
  expect(style.height + style.marginTop).toBe(64 + 48);
  expect(style.marginTop).toBe(-18);
  expect(style.paddingBottom).toBe(48);
});

it('still navigates on tap', async () => {
  await render(<TabBar {...props} />, { wrapper: ThemeProvider });
  await fireEvent.press(screen.getByLabelText(copy.tab.calendar));
  expect(navigateToTab).toHaveBeenCalledWith('calendar');
  await fireEvent.press(screen.getByLabelText(copy.tab.addLabel));
  expect(mockPush).toHaveBeenCalledWith('/new-task');
});
