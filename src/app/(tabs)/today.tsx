import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  BackHandler,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppButton,
  AppText,
  ErrorState,
  FilterChip,
  IconButton,
  SectionHeader,
  Skeleton,
  SkeletonBlock,
} from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useProjects } from '@/features/projects/ProjectsProvider';
import { projectTint } from '@/features/projects/projectTint';
import { replaceTask, useFocusLoad, useToggleTask } from '@/features/tasks/hooks';
import { priorityBar, schedulePeek, ScheduleSheet } from '@/features/tasks/ScheduleSheet';
import { greetingKey, matchesSearch } from '@/features/tasks/taskLists';
import { listHome } from '@/features/tasks/taskService';
import { copy, fmt } from '@/lib/copy';
import { addDays, formatDueDate, formatDueTime, formatUpdated, isOverdue, todayLocalDate } from '@/lib/dates';
import { radius, spacing, textStyles, useTheme } from '@/theme';
import type { Task } from '@/types/domain';

type Filter = keyof typeof copy.today.filter;
const FILTERS = Object.keys(copy.today.filter) as Filter[];

// The date strip starts two days back so today is visible without scrolling.
const DAYS_BACK = 2;
const DAYS_SHOWN = 14;

// Where the cards end at the default font size. Used until the real position is measured.
const CARDS_BOTTOM = 336;

const FILTER_TASKS: Record<Exclude<Filter, 'projects'>, (task: Task) => boolean> = {
  tasks: () => true,
  notes: (task) => task.notes.trim().length > 0,
  reminders: (task) => task.dueTime !== null,
};

function firstName(name: string | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] ?? '';
}

function HomeCard({
  title,
  bar,
  lines,
  danger = false,
  onPress,
}: {
  title: string;
  bar: string;
  lines: string[];
  danger?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, ...lines].join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: pressed ? colors.surface2 : colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.cardBar, { backgroundColor: bar }]} />
      <View style={styles.cardBody}>
        <AppText variant="h3" numberOfLines={2} style={styles.flex}>
          {title}
        </AppText>
        {lines.map((line, index) => (
          <AppText
            key={line}
            variant="caption"
            numberOfLines={1}
            color={danger && index === 0 ? colors.dangerInk : colors.textMuted}
          >
            {line}
          </AppText>
        ))}
      </View>
    </Pressable>
  );
}

export default function TodayScreen() {
  const { colors, scheme } = useTheme();
  const router = useRouter();
  const { profile } = useAuth();
  const { projects } = useProjects();
  const window = useWindowDimensions();
  const [height, setHeight] = useState(window.height);
  const [cardsBottom, setCardsBottom] = useState(CARDS_BOTTOM);
  const peek = schedulePeek(height, cardsBottom);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('tasks');
  const today = todayLocalDate();
  const [selected, setSelected] = useState(today);
  const [expanded, setExpanded] = useState(false);
  const days = Array.from({ length: DAYS_SHOWN }, (_, index) => addDays(today, index - DAYS_BACK));
  const loaded = useFocusLoad((uid) => listHome(uid, days[0], days[DAYS_SHOWN - 1]), [today]);
  const { data, setData } = loaded;

  const applyTask = useCallback(
    (next: Task) =>
      setData(
        (current) =>
          current && { open: replaceTask(current.open, next), scheduled: replaceTask(current.scheduled, next) },
      ),
    [setData],
  );
  const toggle = useToggleTask(applyTask, loaded.refresh);

  useFocusEffect(
    useCallback(() => {
      if (!expanded) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        setExpanded(false);
        return true;
      });
      return () => subscription.remove();
    }, [expanded]),
  );

  const now = new Date();
  const name = firstName(profile?.displayName);
  const greeting = copy.today.greeting[greetingKey(now)];
  const dateLine = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'long' }).format(now);
  const open = (task: Task) => router.push({ pathname: '/task/[id]', params: { id: task.id } });
  const updated = (date: Date | null | undefined) =>
    date ? [fmt(copy.today.updated, { when: formatUpdated(date, today) })] : [];

  const cards =
    filter === 'projects'
      ? projects
          .filter((project) => matchesSearch(search, project.name))
          .map((project) => (
            <HomeCard
              key={project.id}
              title={project.name}
              bar={projectTint(project.id, scheme).ink}
              lines={updated(project.updatedAt)}
              onPress={() => router.push({ pathname: '/project/[id]', params: { id: project.id } })}
            />
          ))
      : (data?.open ?? [])
          .filter((task) => task.status !== 'done' && FILTER_TASKS[filter](task))
          .filter((task) => matchesSearch(search, task.title, task.notes))
          .map((task) => {
            const overdue = isOverdue(task, today);
            const due = task.dueDate
              ? formatDueDate(task.dueDate) + (task.dueTime ? ` · ${formatDueTime(task.dueTime)}` : '')
              : copy.tasks.group.noDate;
            return (
              <HomeCard
                key={task.id}
                title={task.title}
                bar={priorityBar(task, colors)}
                danger={overdue}
                lines={[overdue ? `${copy.tasks.overdueMarker} · ${due}` : due, ...updated(task.updatedAt)]}
                onPress={() => open(task)}
              />
            );
          });

  let body;
  if (loaded.status === 'loading' && !data) {
    body = (
      <Skeleton label={copy.today.loading}>
        <SkeletonBlock height={112} />
      </Skeleton>
    );
  } else if (loaded.status === 'error' && !data) {
    body = <ErrorState title={copy.today.errorTitle} body={copy.today.errorBody} onRetry={() => void loaded.retry()} />;
  } else {
    const seeAll = filter === 'projects' ? 'projects' : 'tasks';
    body = (
      <View
        testID="home-cards"
        onLayout={({ nativeEvent: { layout } }) => {
          // Only cards move the sheet, so it does not jump between filters.
          if (cards.length > 0) setCardsBottom(layout.y + layout.height);
        }}
      >
        <SectionHeader
          title={copy.today.filter[filter]}
          count={cards.length}
          actionLabel={copy.today.seeAll}
          actionA11y={copy.today.seeAllLabel[seeAll]}
          onAction={() => (seeAll === 'projects' ? router.navigate('/projects') : router.push('/tasks'))}
        />
        {cards.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.bleed}
            contentContainerStyle={styles.row}
          >
            {cards}
          </ScrollView>
        ) : (
          <View style={styles.empty}>
            <AppText variant="body" muted>
              {search.trim() ? copy.today.empty.search : copy.today.empty[filter]}
            </AppText>
            {filter === 'tasks' && !search.trim() ? (
              <AppButton
                label={copy.action.addTask}
                variant="secondary"
                icon="add"
                onPress={() => router.push('/new-task')}
              />
            ) : null}
          </View>
        )}
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <View testID="home-stage" style={styles.stage} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
        <ScrollView
          // The expanded Schedule covers this content, so screen readers skip it.
          accessibilityElementsHidden={expanded}
          importantForAccessibility={expanded ? 'no-hide-descendants' : 'auto'}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: peek + spacing.lg }]}
          refreshControl={
            <RefreshControl
              refreshing={loaded.refreshing}
              onRefresh={() => void loaded.refresh()}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        >
          <View style={styles.header}>
            <View style={styles.flex}>
              <View style={styles.greeting}>
                <AppText variant="bodySmall" muted>
                  {greeting}
                </AppText>
                <AppText variant="bodySmall" muted numberOfLines={1} style={styles.date}>
                  {dateLine}
                </AppText>
              </View>
              {name ? (
                <AppText variant="h1" accessibilityRole="header" numberOfLines={1}>
                  {name}
                </AppText>
              ) : null}
            </View>
            <IconButton
              icon="settings-outline"
              label={copy.today.openSettings}
              onPress={() => router.navigate('/settings')}
            />
          </View>

          <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search" size={20} color={colors.textMuted} />
            <TextInput
              accessibilityLabel={copy.today.search}
              placeholder={copy.today.search}
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              autoCorrect={false}
              style={[textStyles.body, styles.searchInput, { color: colors.text }]}
            />
            {search ? (
              <IconButton icon="close" size={20} label={copy.today.clearSearch} onPress={() => setSearch('')} />
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            accessibilityLabel={copy.today.filterGroup}
            style={styles.bleed}
            contentContainerStyle={styles.row}
          >
            {FILTERS.map((value) => (
              <FilterChip
                key={value}
                label={copy.today.filter[value]}
                selected={filter === value}
                onPress={() => setFilter(value)}
              />
            ))}
            <FilterChip label={copy.today.schedule} selected={expanded} onPress={() => setExpanded(true)} />
          </ScrollView>
          {body}
        </ScrollView>
        <ScheduleSheet
          height={height}
          peek={peek}
          days={days}
          tasks={data?.scheduled ?? []}
          selected={selected}
          expanded={expanded}
          onSelect={setSelected}
          onExpandedChange={setExpanded}
          onOpen={open}
          onToggle={(task) => void toggle(task)}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  stage: { flex: 1, overflow: 'hidden' },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  greeting: { flexDirection: 'row', gap: spacing.sm },
  date: { flexShrink: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingLeft: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  searchInput: { flex: 1, minHeight: 48, paddingVertical: 0 },
  bleed: { marginHorizontal: -spacing.lg },
  row: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  card: {
    width: 208,
    minHeight: 112,
    flexDirection: 'row',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.md,
  },
  cardBar: { width: 4, borderRadius: 2 },
  cardBody: { flex: 1, gap: spacing.xs },
  empty: { gap: spacing.md },
});
