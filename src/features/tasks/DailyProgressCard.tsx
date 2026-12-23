import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { BottomSheet } from '@/components/overlays';
import { AppButton, AppText, IconButton } from '@/components/ui';
import { copy, fmt } from '@/lib/copy';
import { radius, spacing, useTheme } from '@/theme';
import type { Task } from '@/types/domain';

import { dailyProgress } from './taskLists';

const STROKE = 7;

function ProgressRing({ percent, size, label }: { percent: number; size: number; label: string }) {
  const { colors } = useTheme();
  const center = size / 2;
  const r = (size - STROKE) / 2;
  const length = 2 * Math.PI * r;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={[styles.ring, { width: size, height: size }]}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={center} cy={center} r={r} stroke={colors.accentSoft} strokeWidth={STROKE} fill="none" />
        {percent > 0 ? (
          <Circle
            testID="progress-arc"
            cx={center}
            cy={center}
            r={r}
            stroke={colors.accent}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={[length, length]}
            strokeDashoffset={length * (1 - percent / 100)}
            transform={`rotate(-90 ${center} ${center})`}
            fill="none"
          />
        ) : null}
      </Svg>
      <AppText variant="label" maxFontSizeMultiplier={1.2}>
        {percent}%
      </AppText>
    </View>
  );
}

// Today's completion on Home. `compact` fits it on short phones.
export function DailyProgressCard({
  tasks,
  compact,
  onViewTasks,
  onViewCompleted,
  onAddTask,
}: {
  tasks: Pick<Task, 'status'>[];
  compact: boolean;
  onViewTasks: () => void;
  onViewCompleted: () => void;
  onAddTask: () => void;
}) {
  const { colors } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const { done, total, percent, state } = dailyProgress(tasks);
  const choose = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, padding: compact ? spacing.sm : spacing.md },
      ]}
    >
      <View style={styles.body}>
        <AppText variant={compact ? 'label' : 'h3'} numberOfLines={2}>
          {copy.today.progress.headline[state]}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.today.progress.view}
          onPress={onViewTasks}
          hitSlop={6}
          style={({ pressed }) => [
            styles.view,
            { minHeight: compact ? 32 : 36, backgroundColor: pressed ? colors.accentHover : colors.accent },
          ]}
        >
          <AppText variant="label" color={colors.onAccent}>
            {copy.today.progress.view}
          </AppText>
        </Pressable>
      </View>
      <ProgressRing
        percent={percent}
        size={compact ? 64 : 76}
        label={fmt(copy.today.progress.ringLabel, { done, total })}
      />
      <View style={styles.menu}>
        <IconButton
          icon="ellipsis-vertical"
          size={18}
          color={colors.textMuted}
          label={copy.action.more}
          onPress={() => setMenuOpen(true)}
        />
      </View>
      <BottomSheet visible={menuOpen} onDismiss={() => setMenuOpen(false)} title={copy.today.progress.title}>
        <AppButton
          label={copy.today.progress.viewCompleted}
          variant="secondary"
          icon="checkmark-done"
          onPress={choose(onViewCompleted)}
        />
        <AppButton label={copy.action.addTask} variant="secondary" icon="add" onPress={choose(onAddTask)} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1, gap: spacing.sm, paddingLeft: spacing.xs },
  view: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
  },
  ring: { alignItems: 'center', justifyContent: 'center' },
  // Pulls the 44 pt button into the corner.
  menu: { alignSelf: 'flex-start', marginTop: -spacing.xs, marginRight: -spacing.sm },
});
