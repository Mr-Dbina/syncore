import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomSheet, ConfirmDialog, useToast } from '@/components/overlays';
import {
  AppButton,
  AppText,
  Card,
  Checkbox,
  DogMark,
  ErrorState,
  IconButton,
  PriorityPill,
  ProgressBar,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  SkeletonBlock,
  StatusBadge,
  TextField,
} from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { deleteTaskWithEvent } from '@/features/calendar/calendarSyncService';
import { SyncCard } from '@/features/calendar/SyncCard';
import { projectTint } from '@/features/projects/projectTint';
import { useProjects } from '@/features/projects/ProjectsProvider';
import { useFocusLoad, useNextTask } from '@/features/tasks/hooks';
import { subtaskProgress } from '@/features/tasks/taskLists';
import {
  MANUAL_MAX_ESTIMATE,
  MANUAL_MIN_ESTIMATE,
  MAX_SUBTASKS,
  addSubtask,
  changeSubtaskPriority,
  deleteSubtask,
  editSubtask,
  moveSubtask,
  toggleAllSubtasks,
  toggleSubtask,
  validateSubtaskInput,
} from '@/features/tasks/taskRules';
import { getTask, newSubtaskId, saveChecklist } from '@/features/tasks/taskService';
import { copy, copyText, fmt } from '@/lib/copy';
import { formatDueDate, formatDueTime, isOverdue } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { radius, spacing, useTheme } from '@/theme';
import type { Subtask, Task, TaskPriority } from '@/types/domain';

const GROUPS: TaskPriority[] = ['high', 'medium', 'low'];
const PRIORITIES = GROUPS.map((value) => ({ value, label: copy.task.priority[value] }));

interface EditorState {
  subtaskId: string | null;
  title: string;
  priority: TaskPriority;
  estimate: number;
}

export default function TaskDetailScreen() {
  const { id, showAiOffer } = useLocalSearchParams<{ id: string; showAiOffer?: string }>();
  const router = useRouter();
  const toast = useToast();
  const { colors, scheme } = useTheme();
  const { user } = useAuth();
  const { byId } = useProjects();
  const announceNext = useNextTask();
  const loaded = useFocusLoad((uid) => getTask(uid, id), [id]);
  const task = loaded.data;
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [announce, setAnnounce] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [rowMenu, setRowMenu] = useState<Subtask | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [confirmSubtask, setConfirmSubtask] = useState<Subtask | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // SCR-9 shows once after a new task is saved; the param is cleared so back/reload never reshows it.
  const [offerOpen, setOfferOpen] = useState(showAiOffer === '1');
  useEffect(() => {
    if (showAiOffer === '1') router.setParams({ showAiOffer: undefined });
  }, [showAiOffer, router]);

  // Optimistic write: show the new state, revert and toast on failure. One write at a time.
  const mutate = async (next: Task, onDone?: () => void) => {
    if (!user || !task || savingRef.current) return false;
    savingRef.current = true;
    setSaving(true);
    setOfferOpen(false);
    const previous = task;
    loaded.setData(() => next);
    try {
      const { task: saved, created } = await saveChecklist(user.uid, next);
      if (created) {
        loaded.setData(() => saved);
        void announceNext(saved, created);
      }
      onDone?.();
      return true;
    } catch {
      loaded.setData(() => previous);
      toast.show(copy.toast.saveFailed);
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (!task) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
        <View style={styles.pad}>
          <ScreenHeader onBack={() => router.back()} />
          {loaded.status === 'loading' ? (
            <Skeleton label={copy.task.loading}>
              <SkeletonBlock height={64} />
              <SkeletonBlock height={110} />
              <SkeletonBlock height={56} />
              <SkeletonBlock height={56} />
            </Skeleton>
          ) : loaded.status === 'ready' ? (
            <ErrorState
              title={copy.task.notFoundTitle}
              body={copy.task.notFoundBody}
              onRetry={() => void loaded.retry()}
              secondaryLabel={copy.action.back}
              onSecondary={() => router.back()}
            />
          ) : (
            <ErrorState title={copy.task.errorTitle} onRetry={() => void loaded.retry()} />
          )}
        </View>
      </SafeAreaView>
    );
  }

  const done = task.status === 'done';
  const progress = subtaskProgress(task);
  const project = task.projectId ? byId.get(task.projectId) : undefined;
  const atLimit = task.subtasks.length >= MAX_SUBTASKS;

  const openEditor = (subtask?: Subtask) => {
    setEditorError(null);
    setRowMenu(null);
    setEditor(
      subtask
        ? { subtaskId: subtask.id, title: subtask.title, priority: subtask.priority, estimate: subtask.estimateMinutes }
        : { subtaskId: null, title: '', priority: 'medium', estimate: 15 },
    );
  };

  const saveEditor = async () => {
    if (!editor) return;
    const issue = validateSubtaskInput({ title: editor.title, estimateMinutes: editor.estimate });
    if (issue) {
      setEditorError(copyText(issue));
      return;
    }
    let next: Task;
    try {
      if (editor.subtaskId) {
        next = editSubtask(task, editor.subtaskId, { title: editor.title, estimateMinutes: editor.estimate });
        const current = task.subtasks.find((item) => item.id === editor.subtaskId);
        if (current && current.priority !== editor.priority) {
          next = changeSubtaskPriority(next, editor.subtaskId, editor.priority);
        }
      } else {
        next = addSubtask(
          task,
          { title: editor.title, priority: editor.priority, estimateMinutes: editor.estimate },
          newSubtaskId(),
        );
      }
    } catch (caught) {
      setEditorError(copyText(caught instanceof Error ? caught.message : ''));
      return;
    }
    const closed = editor;
    setEditor(null);
    const ok = await mutate(next);
    if (!ok) setEditor(closed);
  };

  const move = (subtask: Subtask, direction: 'up' | 'down') => {
    const result = moveSubtask(task, subtask.id, direction);
    if (!result.moved) return;
    void mutate(result.task, () =>
      setAnnounce(fmt(direction === 'up' ? copy.subtask.movedUp : copy.subtask.movedDown, { title: subtask.title })),
    );
  };

  const removeTask = async () => {
    if (!user) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteTaskWithEvent(user.uid, task);
      setConfirmDelete(false);
      toast.show(copy.toast.taskDeleted);
      router.back();
    } catch (caught) {
      const code = toAppError(caught).code;
      setDeleteError(code.startsWith('CALENDAR_') ? copy.gcal.sync.deleteFailed : copy.task.deleteFailed);
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.headerPad}>
        <ScreenHeader
          onBack={() => router.back()}
          right={<IconButton icon="ellipsis-horizontal" label={copy.action.more} onPress={() => setMenuOpen(true)} />}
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
        <View style={styles.titleRow}>
          <Checkbox
            large
            checked={done}
            disabled={saving}
            label={fmt(done ? copy.task.markIncomplete : copy.task.markComplete, { title: task.title })}
            onPress={() => void mutate(toggleAllSubtasks(task))}
          />
          <AppText variant="h1" accessibilityRole="header" muted={done} style={[styles.flex, done && styles.strike]}>
            {task.title}
          </AppText>
        </View>
        <View style={styles.meta}>
          {isOverdue(task) ? <PriorityPill overdue /> : null}
          <PriorityPill priority={task.priority} />
          <StatusBadge status={task.status} />
          {task.dueDate ? (
            <View style={[styles.chip, { backgroundColor: colors.surface2 }]}>
              <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
              <AppText variant="caption" muted>
                {formatDueDate(task.dueDate)}
                {task.dueTime ? ` · ${formatDueTime(task.dueTime)}` : ''}
              </AppText>
            </View>
          ) : null}
          {task.repeat ? (
            <View style={[styles.chip, { backgroundColor: colors.surface2 }]}>
              <Ionicons name="repeat-outline" size={14} color={colors.textMuted} />
              <AppText variant="caption" muted>
                {copy.task.repeat[task.repeat]}
              </AppText>
            </View>
          ) : null}
          {project ? (
            <View style={[styles.chip, { backgroundColor: projectTint(project.id, scheme).base }]}>
              <AppText variant="caption" color={projectTint(project.id, scheme).ink} numberOfLines={1}>
                {project.name}
              </AppText>
            </View>
          ) : null}
        </View>
        {task.notes ? (
          <View style={styles.notes}>
            <AppText variant="label" muted>
              {copy.task.detail.notesLabel}
            </AppText>
            <AppText variant="body">{task.notes}</AppText>
          </View>
        ) : null}

        <Card style={styles.progressCard}>
          <AppText variant="h3" accessibilityRole="header">
            {copy.task.detail.checklist}
          </AppText>
          {progress.total > 0 ? (
            <>
              <AppText variant="bodySmall" muted>
                {fmt(copy.task.detail.progress, progress)}
              </AppText>
              <ProgressBar done={progress.done} total={progress.total} label={copy.task.detail.progressLabel} />
            </>
          ) : (
            <AppText variant="bodySmall" muted>
              {copy.task.detail.emptyChecklist}
            </AppText>
          )}
        </Card>

        <AppText variant="caption" accessibilityLiveRegion="polite" style={styles.srOnly}>
          {announce}
        </AppText>

        {GROUPS.map((priority) => {
          const items = task.subtasks.filter((item) => item.priority === priority);
          if (items.length === 0) return null;
          return (
            <View key={priority} style={styles.group}>
              <AppText variant="label" muted accessibilityRole="header">
                {copy.task.priority[priority]}
              </AppText>
              <Card style={styles.groupCard}>
                {items.map((subtask, index) => (
                  <View
                    key={subtask.id}
                    style={[
                      styles.row,
                      index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
                      saving && styles.dim,
                    ]}
                  >
                    <Checkbox
                      tone="success"
                      checked={subtask.isDone}
                      disabled={saving}
                      label={fmt(copy.subtask.markDone, { title: subtask.title })}
                      onPress={() => void mutate(toggleSubtask(task, subtask.id))}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${copy.subtask.editTitle}: ${subtask.title}`}
                      onPress={() => openEditor(subtask)}
                      disabled={saving}
                      style={styles.rowBody}
                    >
                      <AppText variant="body" muted={subtask.isDone} style={subtask.isDone ? styles.strike : undefined}>
                        {subtask.title}
                      </AppText>
                      <AppText variant="caption" muted>
                        {fmt(copy.subtask.estimateValue, { minutes: subtask.estimateMinutes })}
                        {subtask.isDone ? ` · ${copy.subtask.done}` : ''}
                      </AppText>
                    </Pressable>
                    <IconButton
                      icon="chevron-up"
                      size={20}
                      disabled={saving || index === 0}
                      label={
                        index === 0
                          ? fmt(copy.subtask.moveBlockedTop, { priority: copy.task.priority[priority] })
                          : fmt(copy.subtask.moveUp, { title: subtask.title })
                      }
                      onPress={() => move(subtask, 'up')}
                    />
                    <IconButton
                      icon="chevron-down"
                      size={20}
                      disabled={saving || index === items.length - 1}
                      label={
                        index === items.length - 1
                          ? fmt(copy.subtask.moveBlockedBottom, { priority: copy.task.priority[priority] })
                          : fmt(copy.subtask.moveDown, { title: subtask.title })
                      }
                      onPress={() => move(subtask, 'down')}
                    />
                    <IconButton
                      icon="ellipsis-vertical"
                      size={20}
                      disabled={saving}
                      label={fmt(copy.subtask.menu, { title: subtask.title })}
                      onPress={() => setRowMenu(subtask)}
                    />
                  </View>
                ))}
              </Card>
            </View>
          );
        })}

        {task.subtasks.length === 0 ? (
          <Card style={styles.aiCard}>
            <DogMark size={48} />
            <AppText variant="h3">{copy.task.detail.aiTitle}</AppText>
            <AppText variant="bodySmall" muted>
              {copy.task.detail.aiBody}
            </AppText>
            <AppButton label={copy.task.detail.aiCta} icon="sparkles-outline" onPress={() => setOfferOpen(true)} />
          </Card>
        ) : null}

        <AppButton
          label={copy.task.detail.addSubtask}
          variant="ghost"
          icon="add"
          disabled={atLimit || saving}
          onPress={() => openEditor()}
        />
        {atLimit ? (
          <AppText variant="bodySmall" muted style={styles.center}>
            {copy.task.detail.subtaskLimit}
          </AppText>
        ) : null}
        <SyncCard task={task} onChange={(next) => loaded.setData(() => next)} />
        <AppButton
          label={copy.task.deleteAction}
          variant="ghost"
          icon="trash-outline"
          onPress={() => setConfirmDelete(true)}
        />
      </ScrollView>

      <BottomSheet
        visible={offerOpen && task.subtasks.length === 0}
        onDismiss={() => setOfferOpen(false)}
        title={copy.ai.offer.title}
      >
        <DogMark size={48} />
        <AppText variant="body">{copy.ai.offer.body}</AppText>
        <AppText variant="bodySmall" muted>
          {copy.ai.offer.privacy}
        </AppText>
        <AppButton
          label={copy.ai.offer.yes}
          onPress={() => {
            setOfferOpen(false);
            router.push({ pathname: '/ai-wizard/[id]', params: { id: task.id } });
          }}
        />
        <AppButton label={copy.ai.offer.no} variant="secondary" onPress={() => setOfferOpen(false)} />
      </BottomSheet>

      <BottomSheet visible={menuOpen} onDismiss={() => setMenuOpen(false)} title={task.title}>
        <AppButton
          label={copy.action.edit}
          variant="secondary"
          icon="create-outline"
          onPress={() => {
            setMenuOpen(false);
            router.push({ pathname: '/edit-task/[id]', params: { id: task.id } });
          }}
        />
        <AppButton
          label={copy.task.deleteAction}
          variant="danger"
          icon="trash-outline"
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </BottomSheet>

      <BottomSheet visible={rowMenu !== null} onDismiss={() => setRowMenu(null)} title={rowMenu?.title}>
        <AppButton
          label={copy.subtask.menuEdit}
          variant="secondary"
          icon="create-outline"
          onPress={() => rowMenu && openEditor(rowMenu)}
        />
        <AppButton
          label={copy.subtask.menuChangePriority}
          variant="secondary"
          icon="flag-outline"
          onPress={() => rowMenu && openEditor(rowMenu)}
        />
        <AppButton
          label={copy.subtask.menuDelete}
          variant="danger"
          icon="trash-outline"
          onPress={() => {
            setConfirmSubtask(rowMenu);
            setRowMenu(null);
          }}
        />
      </BottomSheet>

      <BottomSheet
        visible={editor !== null}
        onDismiss={() => setEditor(null)}
        title={editor?.subtaskId ? copy.subtask.editTitle : copy.subtask.addTitle}
      >
        {editor ? (
          <>
            <TextField
              label={copy.subtask.field.title}
              value={editor.title}
              maxLength={120}
              error={editorError}
              onChangeText={(title) => {
                setEditor({ ...editor, title });
                setEditorError(null);
              }}
              inputProps={{ autoFocus: !editor.subtaskId }}
            />
            <SegmentedControl
              label={copy.subtask.field.priority}
              options={PRIORITIES}
              value={editor.priority}
              onChange={(priority) => setEditor({ ...editor, priority })}
            />
            <View style={styles.field}>
              <AppText variant="label">{copy.subtask.field.estimate}</AppText>
              <View style={[styles.stepper, { borderColor: colors.borderStrong, backgroundColor: colors.surface }]}>
                <IconButton
                  icon="remove"
                  label={copy.subtask.decrease}
                  disabled={editor.estimate <= MANUAL_MIN_ESTIMATE}
                  onPress={() => setEditor({ ...editor, estimate: Math.max(MANUAL_MIN_ESTIMATE, editor.estimate - 5) })}
                />
                <AppText variant="numeric" style={styles.stepValue} accessibilityLiveRegion="polite">
                  {fmt(copy.subtask.estimateValue, { minutes: editor.estimate })}
                </AppText>
                <IconButton
                  icon="add"
                  label={copy.subtask.increase}
                  disabled={editor.estimate >= MANUAL_MAX_ESTIMATE}
                  onPress={() => setEditor({ ...editor, estimate: Math.min(MANUAL_MAX_ESTIMATE, editor.estimate + 5) })}
                />
              </View>
            </View>
            <AppButton label={copy.action.save} onPress={() => void saveEditor()} pending={saving} />
          </>
        ) : null}
      </BottomSheet>

      <ConfirmDialog
        visible={confirmSubtask !== null}
        title={copy.subtask.deleteConfirm.title}
        body={copy.subtask.deleteConfirm.body}
        confirmLabel={copy.subtask.menuDelete}
        destructive
        onCancel={() => setConfirmSubtask(null)}
        onConfirm={() => {
          const target = confirmSubtask;
          setConfirmSubtask(null);
          if (target) void mutate(deleteSubtask(task, target.id));
        }}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title={copy.task.deleteConfirm.title}
        body={copy.task.deleteConfirm.body}
        confirmLabel={copy.task.deleteConfirm.confirm}
        destructive
        pending={deleting}
        error={deleteError}
        onCancel={() => {
          setConfirmDelete(false);
          setDeleteError(null);
        }}
        onConfirm={() => void removeTask()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  pad: { padding: spacing.lg, gap: spacing.lg },
  headerPad: { paddingHorizontal: spacing.sm },
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.lg, paddingBottom: spacing.xxxl },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, marginLeft: -spacing.sm },
  strike: { textDecorationLine: 'line-through' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    maxWidth: 220,
  },
  notes: { gap: spacing.xs },
  progressCard: { gap: spacing.sm },
  aiCard: { gap: spacing.sm, alignItems: 'flex-start' },
  srOnly: { height: 0, width: 0, opacity: 0 },
  group: { gap: spacing.sm },
  groupCard: { paddingVertical: 0, paddingHorizontal: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: spacing.xs,
    paddingRight: spacing.xs,
  },
  rowBody: { flex: 1, paddingVertical: spacing.sm, gap: 2 },
  dim: { opacity: 0.6 },
  center: { textAlign: 'center' },
  field: { gap: spacing.xs + 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, minHeight: 48 },
  stepValue: { flex: 1, textAlign: 'center' },
});
