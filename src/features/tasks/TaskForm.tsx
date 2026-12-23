import { Ionicons } from '@expo/vector-icons';
import { usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DateField } from '@/components/DateField';
import { BottomSheet, ConfirmDialog } from '@/components/overlays';
import { AppButton, AppText, IconButton, InlineBanner, SegmentedControl, TextField } from '@/components/ui';
import { projectTint } from '@/features/projects/projectTint';
import { useProjects } from '@/features/projects/ProjectsProvider';
import { copy, copyText } from '@/lib/copy';
import { AppError } from '@/lib/errors';
import { radius, spacing, useTheme } from '@/theme';
import type { TaskPriority, TaskRepeat } from '@/types/domain';

import { REPEATS, validateTaskInput } from './taskRules';

export interface TaskFormValues {
  title: string;
  notes: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: TaskPriority;
  projectId: string | null;
  repeat: TaskRepeat | null;
}

const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: 'high', label: copy.task.priority.high },
  { value: 'medium', label: copy.task.priority.medium },
  { value: 'low', label: copy.task.priority.low },
];

function same(a: TaskFormValues, b: TaskFormValues) {
  return (
    a.title === b.title &&
    a.notes === b.notes &&
    a.dueDate === b.dueDate &&
    a.dueTime === b.dueTime &&
    a.priority === b.priority &&
    a.projectId === b.projectId &&
    a.repeat === b.repeat
  );
}

function SelectField({
  label,
  value,
  icon,
  onPress,
  disabled,
  dimmed = false,
  helper,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  onPress: () => void;
  disabled: boolean;
  dimmed?: boolean;
  helper?: string | null;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        accessibilityHint={helper ?? undefined}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => {
          Keyboard.dismiss();
          onPress();
        }}
        style={[
          styles.pickerRow,
          { backgroundColor: colors.surface, borderColor: colors.borderStrong, opacity: dimmed ? 0.6 : 1 },
        ]}
      >
        {icon}
        <AppText variant="body" style={styles.flex} numberOfLines={1}>
          {value}
        </AppText>
        <Ionicons name="chevron-down" size={20} color={colors.textMuted} />
      </Pressable>
      {helper ? (
        <AppText variant="bodySmall" muted>
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

function SelectOption({
  label,
  selected,
  icon,
  onPress,
}: {
  label: string;
  selected: boolean;
  icon?: ReactNode;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.option,
        {
          borderColor: selected ? colors.accent : colors.border,
          backgroundColor: selected ? colors.accentSoft : colors.surface,
        },
      ]}
    >
      {icon}
      <AppText variant="body" style={styles.flex} numberOfLines={2}>
        {label}
      </AppText>
      {selected ? <Ionicons name="checkmark" size={20} color={colors.accent} /> : null}
    </Pressable>
  );
}

const repeatLabel = (repeat: TaskRepeat | null) => (repeat ? copy.task.repeat[repeat] : copy.task.repeatNone);

export function TaskForm({
  heading,
  initial,
  submitLabel,
  onSubmit,
  onDelete,
  prefillNote,
  canRepeat = true,
}: {
  heading: string;
  initial: TaskFormValues;
  submitLabel: string;
  // Returns a route to open after saving, or nothing to just close.
  onSubmit: (values: TaskFormValues) => Promise<(() => void) | void>;
  onDelete?: () => Promise<void>;
  prefillNote?: string | null;
  canRepeat?: boolean;
}) {
  const { colors, scheme } = useTheme();
  const router = useRouter();
  const { projects, byId } = useProjects();
  const [values, setValues] = useState<TaskFormValues>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [discardRepeat, setDiscardRepeat] = useState<(() => void) | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const afterLeave = useRef<(() => void) | null>(null);

  const dirty = !same(values, initial);
  const disablePrevention = usePreventRemove(dirty && !leaving, ({ repeat }) => setDiscardRepeat(() => repeat));

  // Navigation runs after the render that turned prevention off.
  useEffect(() => {
    if (leaving && afterLeave.current) {
      const next = afterLeave.current;
      afterLeave.current = null;
      next();
    }
  }, [leaving]);

  const leave = (next: () => void) => {
    disablePrevention();
    afterLeave.current = next;
    setLeaving(true);
  };

  const set = <K extends keyof TaskFormValues>(key: K, value: TaskFormValues[K]) => {
    setValues((current) => {
      const next = { ...current, [key]: value };
      if (key === 'dueDate' && value === null) {
        next.dueTime = null;
        next.repeat = null;
      }
      return next;
    });
    setError(null);
  };

  const submit = async () => {
    if (saving) return;
    const issue = validateTaskInput(values);
    if (issue) {
      setError(copyText(issue));
      return;
    }
    if (values.projectId && !byId.has(values.projectId)) {
      set('projectId', null);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const next = await onSubmit({ ...values, title: values.title.trim() });
      leave(next ?? (() => router.back()));
    } catch (caught) {
      setSaveError(caught instanceof AppError ? caught.message : copy.task.saveFailed);
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!onDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete();
      setConfirmDelete(false);
      leave(() => router.dismissTo('/today'));
    } catch (caught) {
      setDeleteError(caught instanceof AppError ? caught.message : copy.task.deleteFailed);
      setDeleting(false);
    }
  };

  const project = values.projectId ? byId.get(values.projectId) : undefined;
  const titleError = error === copy.task.titleRequired || error === copy.task.titleOverLimit ? error : null;
  const otherError = error && !titleError ? error : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.header}>
          <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
          <View style={styles.headerRow}>
            <AppText variant="h2" accessibilityRole="header" style={styles.flex}>
              {heading}
            </AppText>
            <IconButton icon="close" label={copy.action.close} onPress={() => router.back()} />
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {prefillNote ? <InlineBanner text={prefillNote} /> : null}
          <TextField
            label={copy.task.field.title}
            value={values.title}
            onChangeText={(text) => set('title', text)}
            maxLength={120}
            counterFrom={100}
            error={titleError}
            disabled={saving}
            inputProps={{ autoFocus: !initial.title, returnKeyType: 'next' }}
          />
          <TextField
            label={copy.task.field.notes}
            value={values.notes}
            onChangeText={(text) => set('notes', text)}
            maxLength={1000}
            counterFrom={900}
            multiline
            disabled={saving}
            inputProps={{ placeholder: copy.task.field.notesPlaceholder }}
          />
          <View style={styles.dateRow}>
            <DateField
              mode="date"
              label={copy.task.field.dueDate}
              value={values.dueDate}
              emptyText={copy.task.field.noDueDate}
              onChange={(value) => set('dueDate', value)}
              clearLabel={copy.task.field.clearDate}
              disabled={saving}
            />
            <DateField
              mode="time"
              label={copy.task.field.dueTime}
              value={values.dueTime}
              emptyText={copy.task.field.noDueTime}
              onChange={(value) => set('dueTime', value)}
              clearLabel={copy.task.field.clearTime}
              disabled={saving || !values.dueDate}
              helper={copy.task.field.timeNeedsDate}
            />
          </View>
          {canRepeat ? (
            <SelectField
              label={copy.task.field.repeat}
              value={repeatLabel(values.repeat)}
              icon={<Ionicons name="repeat-outline" size={20} color={colors.textMuted} />}
              onPress={() => setRepeatOpen(true)}
              disabled={saving || !values.dueDate}
              dimmed={!values.dueDate}
              helper={
                !values.dueDate ? copy.task.field.timeNeedsDate : values.repeat ? copy.task.field.repeatHelp : null
              }
            />
          ) : null}
          <SegmentedControl
            label={copy.task.field.priority}
            options={PRIORITIES}
            value={values.priority}
            onChange={(value) => set('priority', value)}
            disabled={saving}
          />
          <SelectField
            label={copy.task.field.project}
            value={project?.name ?? copy.task.projectNone}
            icon={
              project ? (
                <View style={[styles.dot, { backgroundColor: projectTint(project.id, scheme).ink }]} />
              ) : (
                <Ionicons name="folder-open-outline" size={20} color={colors.textMuted} />
              )
            }
            onPress={() => setPickerOpen(true)}
            disabled={saving}
          />
          {otherError ? <InlineBanner tone="danger" text={otherError} /> : null}
          {saveError ? <InlineBanner tone="danger" text={saveError} /> : null}
          <AppButton label={saving ? copy.task.saving : submitLabel} onPress={() => void submit()} pending={saving} />
          {onDelete ? (
            <AppButton
              label={copy.task.deleteAction}
              variant="ghost"
              icon="trash-outline"
              onPress={() => setConfirmDelete(true)}
              disabled={saving}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomSheet visible={repeatOpen} onDismiss={() => setRepeatOpen(false)} title={copy.task.field.repeat}>
        {[null, ...REPEATS].map((item) => (
          <SelectOption
            key={item ?? 'none'}
            label={repeatLabel(item)}
            selected={values.repeat === item}
            onPress={() => {
              set('repeat', item);
              setRepeatOpen(false);
            }}
          />
        ))}
      </BottomSheet>

      <BottomSheet visible={pickerOpen} onDismiss={() => setPickerOpen(false)} title={copy.project.pickerTitle}>
        {[{ id: null as string | null, name: copy.task.projectNone }, ...projects].map((item) => (
          <SelectOption
            key={item.id ?? 'none'}
            label={item.name}
            selected={values.projectId === item.id}
            icon={
              item.id ? (
                <View style={[styles.dot, { backgroundColor: projectTint(item.id, scheme).ink }]} />
              ) : (
                <Ionicons name="remove-circle-outline" size={18} color={colors.textMuted} />
              )
            }
            onPress={() => {
              set('projectId', item.id);
              setPickerOpen(false);
            }}
          />
        ))}
      </BottomSheet>

      <ConfirmDialog
        visible={discardRepeat !== null}
        title={copy.task.discard.title}
        body={copy.task.discard.body}
        confirmLabel={copy.task.discard.confirm}
        cancelLabel={copy.task.discard.keep}
        destructive
        onCancel={() => setDiscardRepeat(null)}
        onConfirm={() => {
          const repeat = discardRepeat;
          setDiscardRepeat(null);
          if (repeat) leave(repeat);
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
        onConfirm={() => void remove()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  grabber: { width: 36, height: 4, borderRadius: radius.pill, alignSelf: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxxl },
  dateRow: { flexDirection: 'row', gap: spacing.md },
  field: { gap: spacing.xs + 2 },
  pickerRow: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  option: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
});
