import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  EmptyState,
  ErrorState,
  IconButton,
  InlineBanner,
  ProgressBar,
  ScreenHeader,
  Skeleton,
  SkeletonBlock,
} from '@/components/ui';
import { projectTint } from '@/features/projects/projectTint';
import { useProjects } from '@/features/projects/ProjectsProvider';
import { useFocusLoad } from '@/features/tasks/hooks';
import { countByProject } from '@/features/tasks/taskLists';
import { listProjectStatuses } from '@/features/tasks/taskService';
import { copy, fmt } from '@/lib/copy';
import { radius, spacing, useTheme } from '@/theme';

const COUNTED = 20;
const MAX_PROJECTS = 100;

export default function ProjectsScreen() {
  const { colors, scheme } = useTheme();
  const router = useRouter();
  const { reload } = useProjects();
  const loaded = useFocusLoad(
    async (uid) => {
      const projects = await reload();
      // G-15: counts only for the first 20 projects (Q-6 per project).
      const counts = await Promise.all(
        projects.slice(0, COUNTED).map((project) => listProjectStatuses(uid, project.id).then(countByProject)),
      );
      return projects.map((project, index) => ({ ...project, counts: counts[index] ?? null }));
    },
    [reload],
  );
  const projects = loaded.data ?? [];
  const atLimit = projects.length >= MAX_PROJECTS;

  let body;
  if (loaded.status === 'loading') {
    body = (
      <Skeleton label={copy.projects.loading}>
        <View style={styles.grid}>
          {[0, 1, 2, 3].map((key) => (
            <View key={key} style={styles.cell}>
              <SkeletonBlock height={150} />
            </View>
          ))}
        </View>
      </Skeleton>
    );
  } else if (loaded.status === 'error' && !loaded.data) {
    body = (
      <ErrorState title={copy.projects.errorTitle} body={copy.projects.errorBody} onRetry={() => void loaded.retry()} />
    );
  } else if (projects.length === 0) {
    body = (
      <EmptyState
        title={copy.projects.emptyTitle}
        body={copy.projects.emptyBody}
        actionLabel={copy.projects.new}
        onAction={() => router.push('/project-editor')}
      />
    );
  } else {
    body = (
      <>
        {atLimit ? <InlineBanner text={copy.projects.limit} /> : null}
        <View style={styles.grid}>
          {projects.map((project) => {
            const tint = projectTint(project.id, scheme);
            const done = project.counts?.done ?? 0;
            const total = project.counts?.total ?? 0;
            return (
              <View key={project.id} style={styles.cell}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    project.counts
                      ? fmt(copy.projects.cardLabel, { name: project.name, done, total })
                      : `${project.name}, ${copy.projects.countPending}`
                  }
                  onPress={() => router.push({ pathname: '/project/[id]', params: { id: project.id } })}
                  style={({ pressed }) => [
                    styles.card,
                    { backgroundColor: pressed ? colors.surface2 : colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.band, { backgroundColor: tint.base }]} />
                  <View style={styles.cardBody} importantForAccessibility="no-hide-descendants">
                    <View style={[styles.badge, { backgroundColor: tint.base }]}>
                      <AppText variant="label" color={tint.ink}>
                        {project.name.trim().charAt(0).toUpperCase() || '?'}
                      </AppText>
                    </View>
                    <AppText variant="h3" numberOfLines={2}>
                      {project.name}
                    </AppText>
                    <AppText variant="caption" muted>
                      {project.counts ? fmt(copy.projects.cardCount, { done, total }) : copy.projects.countPending}
                    </AppText>
                    {project.counts ? <ProgressBar done={done} total={total} label={project.name} /> : null}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>
        {projects.length > COUNTED ? (
          <AppText variant="caption" muted>
            {copy.projects.countsNote}
          </AppText>
        ) : null}
      </>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <View style={styles.headerPad}>
        <ScreenHeader
          large
          title={copy.projects.title}
          right={
            <IconButton
              icon="add"
              filled
              label={copy.projects.new}
              disabled={atLimit}
              onPress={() => router.push('/project-editor')}
            />
          }
        />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loaded.refreshing}
            onRefresh={() => void loaded.refresh()}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  headerPad: { paddingHorizontal: spacing.lg },
  content: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxxl * 2, gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  cell: { width: '50%', padding: spacing.xs },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', minHeight: 150 },
  band: { height: 8 },
  cardBody: { padding: spacing.lg, gap: spacing.sm },
  badge: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
