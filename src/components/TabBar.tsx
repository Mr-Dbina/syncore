import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { copy } from '@/lib/copy';
import { useTheme } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

export type Motion = 'hop' | 'shake' | 'pop' | 'spin';

const MOTION_MS: Record<Motion, number> = { hop: 450, shake: 450, pop: 300, spin: 600 };

// The icon's transform at progress p. Every motion is at rest at both 0 and 1.
export function motionTransform(motion: Motion, p: number) {
  'worklet';
  switch (motion) {
    case 'hop':
      return [{ translateY: interpolate(p, [0, 0.35, 0.65, 0.82, 1], [0, -8, 0, -3, 0]) }];
    case 'shake':
      return [{ rotate: `${interpolate(p, [0, 0.2, 0.5, 0.8, 1], [0, -14, 12, -6, 0])}deg` }];
    case 'pop':
      return [{ scale: interpolate(p, [0, 0.4, 0.75, 1], [1, 1.22, 0.95, 1]) }];
    case 'spin':
      return [{ rotate: `${p * 360}deg` }];
  }
}

// Plays its motion once per press. With reduced motion on, Reanimated jumps to the end, so nothing moves.
function NavButton({
  motion,
  label,
  selected,
  onPress,
  icon,
  raised = false,
  children,
}: {
  motion: Motion;
  label: string;
  // Set for tabs; the add button has no selected state.
  selected?: boolean;
  onPress: () => void;
  icon: ReactNode;
  raised?: boolean;
  children?: ReactNode;
}) {
  const progress = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: motionTransform(motion, progress.get()) }));
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'tab'}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => {
        progress.set(0);
        progress.set(withTiming(1, { duration: MOTION_MS[motion] }));
        onPress();
      }}
      style={[styles.slot, raised ? styles.raised : styles.tab]}
    >
      <Animated.View style={style}>{icon}</Animated.View>
      {children}
    </Pressable>
  );
}

// CMP-21 / B5 icons. Active tab adds a dot under the label so state is not color alone.
const TAB_META: Record<string, { label: string; icon: IconName; activeIcon: IconName; motion: Motion }> = {
  today: { label: copy.tab.today, icon: 'home-outline', activeIcon: 'home', motion: 'hop' },
  calendar: { label: copy.tab.calendar, icon: 'calendar-outline', activeIcon: 'calendar', motion: 'shake' },
  projects: { label: copy.tab.projects, icon: 'folder-open-outline', activeIcon: 'folder-open', motion: 'pop' },
  settings: { label: copy.tab.settings, icon: 'settings-outline', activeIcon: 'settings', motion: 'spin' },
};

const TAB_HEIGHT = 64;
const ADD_SIZE = 52;
// How far the add button rises above the bar.
const RAISE = 18;
const NOTCH_DEPTH = 40;
const NOTCH_HALF = 46;
const NOTCH_BEND = 34;

// The bar's outline with a smooth dip in the middle. Runs 1 px past the sides so only the top edge shows a line.
function notchPath(width: number, height: number): string {
  const mid = width / 2;
  return [
    `M-1 0.5H${mid - NOTCH_HALF}`,
    `C${mid - NOTCH_BEND} 0.5 ${mid - NOTCH_BEND} ${NOTCH_DEPTH} ${mid} ${NOTCH_DEPTH}`,
    `S${mid + NOTCH_BEND} 0.5 ${mid + NOTCH_HALF} 0.5`,
    `H${width + 1}V${height + 1}H-1Z`,
  ].join('');
}

export function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const barHeight = TAB_HEIGHT + insets.bottom;

  const renderTab = (routeKey: string, routeName: string, focused: boolean) => {
    const meta = TAB_META[routeName];
    if (!meta) return null;

    return (
      <NavButton
        key={routeKey}
        motion={meta.motion}
        label={meta.label}
        selected={focused}
        onPress={() => navigateToTab(routeKey)}
        icon={
          <Ionicons
            name={focused ? meta.activeIcon : meta.icon}
            size={24}
            color={focused ? colors.accent : colors.textMuted}
          />
        }
      >
        <Text
          style={[
            styles.label,
            { color: focused ? colors.accent : colors.textMuted, fontWeight: focused ? '700' : '500' },
          ]}
        >
          {meta.label}
        </Text>
        <View style={[styles.dot, { backgroundColor: focused ? colors.accent : 'transparent' }]} />
      </NavButton>
    );
  };

  const routes = state.routes;
  const firstHalf = routes.slice(0, 2).map((route, index) => renderTab(route.key, route.name, state.index === index));
  const secondHalf = routes.slice(2).map((route, index) => renderTab(route.key, route.name, state.index === index + 2));

  return (
    <View
      testID="tab-bar"
      pointerEvents="box-none"
      style={[styles.container, { height: RAISE + barHeight, paddingBottom: insets.bottom }]}
    >
      <View pointerEvents="none" style={[styles.bar, { height: barHeight, backgroundColor: colors.bg }]}>
        <Svg width={width} height={barHeight}>
          <Path
            testID="tab-bar-notch"
            d={notchPath(width, barHeight)}
            fill={colors.surface}
            stroke={colors.border}
            strokeWidth={1}
          />
        </Svg>
      </View>
      {firstHalf}
      <NavButton
        motion="pop"
        raised
        label={copy.tab.addLabel}
        onPress={() => router.push('/new-task')}
        icon={
          <View style={[styles.addButton, { backgroundColor: colors.accent }]}>
            <Ionicons name="add" size={28} color={colors.onAccent} />
          </View>
        }
      />
      {secondHalf}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    // Overlaps the screen above. Android ignores touches outside a parent, so the bar itself must cover the raised part.
    marginTop: -RAISE,
  },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  slot: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  tab: { marginTop: RAISE, justifyContent: 'center' },
  raised: { justifyContent: 'flex-start' },
  label: {
    fontSize: 11,
    lineHeight: 14,
  },
  dot: { width: 3, height: 3, borderRadius: 1.5 },
  addButton: {
    width: ADD_SIZE,
    height: ADD_SIZE,
    borderRadius: ADD_SIZE / 2,
    boxShadow: '0 4px 10px rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
