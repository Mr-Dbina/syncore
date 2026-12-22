import { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { DateField } from '@/components/DateField';
import { BottomSheet, ConfirmDialog, useToast } from '@/components/overlays';
import { AppButton, AppText, Card, IconButton, InlineBanner, SectionHeader, TextField } from '@/components/ui';
import { newSubtaskId } from '@/features/tasks/taskService';
import { copy, copyText, fmt } from '@/lib/copy';
import { formatLongDate, todayLocalDate } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { spacing, useTheme } from '@/theme';
import type { DogProfile } from '@/types/domain';

import { dogAge, parseWeight, validateLogEntry, type HistoryItem } from './dog';
import { addLogEntry, deleteLogEntry } from './projectService';

export function DogProfileCard({ dog }: { dog: DogProfile }) {
  const age = dog.birthday ? dogAge(dog.birthday, todayLocalDate()) : '';
  const headline = [dog.breed, age].filter(Boolean).join(' · ');
  return (
    <Card style={styles.card}>
      {headline ? <AppText variant="h3">{headline}</AppText> : null}
      {dog.birthday ? (
        <AppText variant="bodySmall" muted>
          {fmt(copy.dog.born, { date: formatLongDate(dog.birthday) })}
        </AppText>
      ) : null}
      {dog.notes ? <AppText variant="body">{dog.notes}</AppText> : null}
      {!headline && !dog.notes ? (
        <AppText variant="bodySmall" muted>
          {copy.dog.profileEmpty}
        </AppText>
      ) : null}
    </Card>
  );
}

interface Draft {
  date: string | null;
  note: string;
  weight: string;
}

export function DogHistory({
  uid,
  projectId,
  items,
  failed,
  limited,
  summary,
  onChanged,
  onOpenTask,
}: {
  uid: string;
  projectId: string;
  items: HistoryItem[];
  // Finished care could not load: say so, and never share a summary that is missing it.
  failed: boolean;
  limited: boolean;
  summary: () => string;
  onChanged: () => Promise<void>;
  onOpenTask: (id: string) => void;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const change = (next: Partial<Draft>) => {
    setDraft((current) => (current ? { ...current, ...next } : current));
    setError(null);
  };

  const save = async () => {
    if (!draft || busy) return;
    const entry = { date: draft.date ?? '', note: draft.note.trim(), weightKg: parseWeight(draft.weight) };
    const issue = validateLogEntry(entry, todayLocalDate());
    if (issue) {
      setError(copyText(issue));
      return;
    }
    setBusy(true);
    try {
      await addLogEntry(uid, projectId, { id: newSubtaskId(), ...entry });
      setDraft(null);
      toast.show(copy.toast.logSaved);
      void onChanged();
    } catch (caught) {
      setError(
        caught instanceof AppError && caught.code === 'VALIDATION_ERROR' ? caught.message : copy.dog.entrySaveFailed,
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!removing || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteLogEntry(uid, projectId, removing);
      setRemoving(null);
      toast.show(copy.toast.logDeleted);
      void onChanged();
    } catch {
      setError(copy.dog.entryDeleteFailed);
    } finally {
      setBusy(false);
    }
  };

  const share = () => {
    Share.share({ message: summary() }).catch(() => toast.show(copy.dog.shareFailed));
  };

  return (
    <>
      <SectionHeader title={copy.dog.history} count={items.length} />
      {failed ? (
        <InlineBanner
          tone="danger"
          text={copy.dog.historyError}
          actionLabel={copy.action.retry}
          onAction={() => void onChanged()}
        />
      ) : null}
      {limited ? <InlineBanner text={copy.dog.historyLimit} /> : null}
      {items.length > 0 ? (
        <Card>
          {items.map((item, index) => {
            const body = (
              <>
                <AppText variant="caption" muted>
                  {item.date ? formatLongDate(item.date) : copy.dog.noDate}
                </AppText>
                <AppText variant="body">{item.title}</AppText>
                {item.detail ? (
                  <AppText variant="bodySmall" muted>
                    {item.detail}
                  </AppText>
                ) : null}
              </>
            );
            return (
              <View
                key={`${item.source}-${item.id}`}
                style={[
                  styles.row,
                  index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
                ]}
              >
                {item.source === 'task' ? (
                  <Pressable accessibilityRole="button" onPress={() => onOpenTask(item.id)} style={styles.flex}>
                    {body}
                  </Pressable>
                ) : (
                  <>
                    <View style={styles.flex}>{body}</View>
                    <IconButton
                      icon="trash-outline"
                      size={20}
                      label={`${copy.dog.entryDelete}: ${item.title}`}
                      onPress={() => {
                        setError(null);
                        setRemoving(item.id);
                      }}
                    />
                  </>
                )}
              </View>
            );
          })}
        </Card>
      ) : failed ? null : (
        <AppText variant="bodySmall" muted>
          {copy.dog.historyEmpty}
        </AppText>
      )}
      <AppButton
        label={copy.dog.addEntry}
        variant="secondary"
        icon="add"
        onPress={() => {
          setError(null);
          setDraft({ date: todayLocalDate(), note: '', weight: '' });
        }}
      />
      <AppButton label={copy.dog.share} variant="secondary" icon="share-outline" disabled={failed} onPress={share} />

      <BottomSheet visible={draft !== null} onDismiss={() => setDraft(null)} title={copy.dog.addEntry}>
        {draft ? (
          <>
            <View style={styles.dateRow}>
              <DateField
                mode="date"
                showYear
                label={copy.dog.entryDate}
                value={draft.date}
                emptyText={copy.dog.noDate}
                onChange={(date) => change({ date })}
                clearLabel={copy.task.field.clearDate}
                disabled={busy}
              />
            </View>
            <TextField
              label={copy.dog.entryWeight}
              value={draft.weight}
              onChangeText={(weight) => change({ weight })}
              maxLength={6}
              disabled={busy}
              inputProps={{ keyboardType: 'decimal-pad' }}
            />
            <TextField
              label={copy.dog.entryNote}
              value={draft.note}
              onChangeText={(note) => change({ note })}
              maxLength={300}
              counterFrom={250}
              multiline
              disabled={busy}
            />
            {error ? <InlineBanner tone="danger" text={error} /> : null}
            <AppButton label={copy.action.save} onPress={() => void save()} pending={busy} />
          </>
        ) : null}
      </BottomSheet>
      <ConfirmDialog
        visible={removing !== null}
        title={copy.dog.entryDeleteTitle}
        body={copy.dog.entryDeleteBody}
        confirmLabel={copy.dog.entryDelete}
        destructive
        pending={busy}
        error={error}
        onCancel={() => setRemoving(null)}
        onConfirm={() => void remove()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingVertical: spacing.sm },
  dateRow: { flexDirection: 'row' },
});
