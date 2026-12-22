import { usePreventRemove, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DateField } from '@/components/DateField';
import { ConfirmDialog, useToast } from '@/components/overlays';
import { AppButton, AppText, IconButton, InlineBanner, TextField } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { validateDog } from '@/features/projects/dog';
import {
  createProject,
  deleteProjectCascade,
  updateProject,
  validateProjectName,
} from '@/features/projects/projectService';
import { useProjects } from '@/features/projects/ProjectsProvider';
import { copy, copyText } from '@/lib/copy';
import { todayLocalDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { radius, spacing, useTheme } from '@/theme';

export default function ProjectEditorModal() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { byId, reload } = useProjects();
  const existing = id ? byId.get(id) : undefined;
  const initialName = existing?.name ?? '';
  const [name, setName] = useState(initialName);
  const [isDog, setIsDog] = useState(Boolean(existing?.dog));
  const [breed, setBreed] = useState(existing?.dog?.breed ?? '');
  const [birthday, setBirthday] = useState(existing?.dog?.birthday ?? null);
  const [notes, setNotes] = useState(existing?.dog?.notes ?? '');
  const [confirmRemoveDog, setConfirmRemoveDog] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [discardRepeat, setDiscardRepeat] = useState<(() => void) | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const afterLeave = useRef<(() => void) | null>(null);

  const dirty =
    name !== initialName ||
    isDog !== Boolean(existing?.dog) ||
    (isDog &&
      (breed !== (existing?.dog?.breed ?? '') ||
        birthday !== (existing?.dog?.birthday ?? null) ||
        notes !== (existing?.dog?.notes ?? '')));
  const disablePrevention = usePreventRemove(dirty && !leaving, ({ repeat }) => setDiscardRepeat(() => repeat));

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

  const save = async (removeDogConfirmed = false) => {
    if (!user || saving) return;
    const issue = validateProjectName(name);
    if (issue) {
      setError(copyText(issue));
      return;
    }
    const dog = isDog ? { breed, birthday, notes } : null;
    const dogIssue = dog ? validateDog(dog, todayLocalDate()) : null;
    if (dogIssue) {
      setSaveError(copyText(dogIssue));
      return;
    }
    if (existing?.dog && !dog && !removeDogConfirmed) {
      setConfirmRemoveDog(true);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      if (existing) await updateProject(user.uid, existing.id, name, dog);
      else await createProject(user.uid, name, dog);
      await reload().catch(() => []);
      leave(() => router.back());
    } catch (caught) {
      const appError = toAppError(caught);
      setSaveError(appError.code === 'VALIDATION_ERROR' ? appError.message : copy.project.saveFailed);
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!user || !existing) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProjectCascade(user.uid, existing.id);
      await reload().catch(() => []);
      setConfirmDelete(false);
      toast.show(copy.toast.projectDeleted);
      leave(() => router.dismissTo('/projects'));
    } catch {
      setDeleteError(copy.project.deleteFailed);
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.header}>
          <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
          <View style={styles.headerRow}>
            <AppText variant="h2" accessibilityRole="header" style={styles.flex}>
              {existing ? copy.project.editorRenameTitle : copy.project.editorNewTitle}
            </AppText>
            <IconButton icon="close" label={copy.action.close} onPress={() => router.back()} />
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TextField
            label={copy.project.editorName}
            value={name}
            onChangeText={(text) => {
              setName(text);
              setError(null);
            }}
            maxLength={60}
            counterFrom={50}
            error={error}
            disabled={saving}
            inputProps={{ autoFocus: true, returnKeyType: 'done', onSubmitEditing: () => void save() }}
          />
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <AppText variant="label">{copy.dog.toggle}</AppText>
              <AppText variant="bodySmall" muted>
                {copy.dog.toggleHelp}
              </AppText>
            </View>
            <Switch
              accessibilityLabel={copy.dog.toggle}
              accessibilityHint={copy.dog.toggleHelp}
              value={isDog}
              disabled={saving}
              onValueChange={setIsDog}
              trackColor={{ true: colors.accent, false: colors.borderStrong }}
              thumbColor={colors.surface}
            />
          </View>
          {isDog ? (
            <>
              <TextField
                label={copy.dog.breed}
                value={breed}
                onChangeText={setBreed}
                maxLength={60}
                disabled={saving}
              />
              <View style={styles.dateRow}>
                <DateField
                  mode="date"
                  showYear
                  label={copy.dog.birthday}
                  value={birthday}
                  emptyText={copy.dog.noBirthday}
                  onChange={setBirthday}
                  clearLabel={copy.dog.clearBirthday}
                  disabled={saving}
                />
              </View>
              <TextField
                label={copy.dog.notes}
                value={notes}
                onChangeText={setNotes}
                helper={copy.dog.notesHint}
                maxLength={500}
                counterFrom={450}
                multiline
                disabled={saving}
                inputProps={{ placeholder: copy.dog.notesPlaceholder }}
              />
            </>
          ) : null}
          {saveError ? <InlineBanner tone="danger" text={saveError} /> : null}
          <AppButton
            label={existing ? copy.project.editorSave : copy.project.editorCreate}
            onPress={() => void save()}
            pending={saving}
          />
          {existing ? (
            <AppButton
              label={copy.project.deleteConfirm}
              variant="ghost"
              icon="trash-outline"
              onPress={() => setConfirmDelete(true)}
              disabled={saving}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <ConfirmDialog
        visible={discardRepeat !== null}
        title={copy.project.discard.title}
        body={copy.project.discard.body}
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
        visible={confirmRemoveDog}
        title={copy.dog.removeTitle}
        body={copy.dog.removeBody}
        confirmLabel={copy.dog.removeConfirm}
        destructive
        onCancel={() => setConfirmRemoveDog(false)}
        onConfirm={() => {
          setConfirmRemoveDog(false);
          void save(true);
        }}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title={copy.project.deleteTitle}
        body={existing?.dog ? copy.dog.deleteBody : copy.project.deleteBody}
        confirmLabel={copy.project.deleteConfirm}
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
  content: { padding: spacing.lg, gap: spacing.xl },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dateRow: { flexDirection: 'row' },
});
