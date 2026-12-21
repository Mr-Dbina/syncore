import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const TAB_META: Record<string, { label: string; icon: IconName; activeIcon: IconName }> = {
  today: { label: 'Today', icon: 'today-outline', activeIcon: 'today' },
  calendar: { label: 'Calendar', icon: 'calendar-outline', activeIcon: 'calendar' },
  projects: { label: 'Projects', icon: 'folder-outline', activeIcon: 'folder' },
  settings: { label: 'Settings', icon: 'settings-outline', activeIcon: 'settings' },
};

const TAB_HEIGHT = 64;

export function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  const router = useRouter();

  const renderTab = (routeKey: string, routeName: string, focused: boolean) => {
    const meta = TAB_META[routeName];
    if (!meta) return null;

    return (
      <Pressable
        key={routeKey}
        accessibilityRole="tab"
        accessibilityLabel={meta.label}
        accessibilityState={{ selected: focused }}
        onPress={() => navigateToTab(routeKey)}
        style={styles.slot}
      >
        <Ionicons
          name={focused ? meta.activeIcon : meta.icon}
          size={24}
          color={focused ? colors.accent : colors.textMuted}
        />
        <Text style={[styles.label, { color: focused ? colors.accent : colors.textMuted }]}>{meta.label}</Text>
      </Pressable>
    );
  };

  const routes = state.routes;
  const firstHalf = routes.slice(0, 2).map((route, index) => renderTab(route.key, route.name, state.index === index));
  const secondHalf = routes.slice(2).map((route, index) => renderTab(route.key, route.name, state.index === index + 2));

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: insets.bottom,
          height: TAB_HEIGHT + insets.bottom,
        },
      ]}
    >
      {firstHalf}
      <View style={styles.slot}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add task"
          onPress={() => router.push('/new-task')}
          style={({ pressed }) => [styles.addButton, { backgroundColor: pressed ? colors.accentHover : colors.accent }]}
        >
          <Ionicons name="add" size={30} color={colors.onAccent} />
        </Pressable>
      </View>
      {secondHalf}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
  },
  slot: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  },
  addButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
  },
});
