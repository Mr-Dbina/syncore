import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Switch, View } from 'react-native';

import { useToast } from '@/components/overlays';
import { AppButton, AppText, Card } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { copy } from '@/lib/copy';
import { spacing, useTheme } from '@/theme';
import type { Task } from '@/types/domain';

import { disableSync, enableSync, retrySync, type SyncResult } from './calendarSyncService';
import { ConnectSheet } from './ConnectSheet';

// CMP-25 on Task Detail. One Google request at a time; local task state follows each result.
export function SyncCard({ task, onChange }: { task: Task; onChange: (task: Task) => void }) {
  const { colors } = useTheme();
  const { user, profile } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [reconnect, setReconnect] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const busyRef = useRef(false);
  const connected = profile?.calendarConnected === true;
  const { enabled, syncStatus } = task.calendar;

  const run = async (work: () => Promise<void>) => {
    if (!user || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await work();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const apply = (result: SyncResult) => {
    onChange(result.task);
    setReconnect(
      result.error?.code === 'CALENDAR_RECONNECT_REQUIRED' || result.error?.code === 'CALENDAR_NOT_CONNECTED',
    );
  };

  const turnOn = () =>
    run(async () => {
      if (!user) return;
      onChange({ ...task, calendar: { ...task.calendar, enabled: true, syncStatus: 'pending' } });
      apply(await enableSync(user.uid, task));
    });

  const turnOff = () =>
    run(async () => {
      if (!user) return;
      try {
        onChange(await disableSync(user.uid, task));
        setReconnect(false);
      } catch {
        toast.show(copy.gcal.sync.removeFailed);
      }
    });

  const retry = () =>
    run(async () => {
      if (!user) return;
      onChange({ ...task, calendar: { ...task.calendar, syncStatus: 'pending' } });
      apply(await retrySync(user.uid, task));
    });

  const toggle = (value: boolean) => {
    if (!value) {
      void turnOff();
      return;
    }
    if (!connected) setConnectOpen(true);
    else void turnOn();
  };

  const pending = busy;
  // A 'pending' left behind by an interrupted request is offered the same Retry as an error.
  const failed = enabled && !busy && (syncStatus === 'error' || syncStatus === 'pending');
  let helper: string = copy.gcal.sync.off;
  if (!task.dueDate) helper = copy.gcal.sync.needsDate;
  else if (!enabled && !connected) helper = copy.gcal.sync.needsConnection;
  else if (pending && enabled) helper = copy.gcal.sync.pending;
  else if (failed) helper = reconnect ? copy.gcal.sync.reconnect : copy.gcal.sync.error;
  else if (enabled && syncStatus === 'synced') helper = copy.gcal.sync.synced;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <AppText variant="h3" style={styles.flex}>
          {copy.gcal.sync.toggleLabel}
        </AppText>
        {pending ? <ActivityIndicator color={colors.accent} /> : null}
        <Switch
          accessibilityLabel={copy.gcal.sync.toggleLabel}
          accessibilityHint={helper}
          value={enabled}
          disabled={busy || (!enabled && !task.dueDate)}
          onValueChange={toggle}
          trackColor={{ true: colors.accent, false: colors.borderStrong }}
          thumbColor={colors.surface}
        />
      </View>
      <AppText
        variant="bodySmall"
        color={failed ? colors.dangerInk : colors.textMuted}
        accessibilityLiveRegion="polite"
      >
        {helper}
      </AppText>
      {failed ? (
        reconnect ? (
          <AppButton
            label={copy.gcal.reconnectAction}
            variant="secondary"
            compact
            onPress={() => setConnectOpen(true)}
          />
        ) : (
          <AppButton
            label={copy.gcal.sync.retry}
            variant="secondary"
            icon="refresh"
            compact
            onPress={() => void retry()}
          />
        )
      ) : null}
      {enabled && syncStatus === 'synced' ? (
        <AppText variant="caption" muted>
          {copy.gcal.sync.completionNote} {copy.gcal.sync.reminderNote}
        </AppText>
      ) : null}
      <ConnectSheet
        visible={connectOpen}
        onClose={() => setConnectOpen(false)}
        onConnected={() => {
          // Resume what the user asked for before connecting.
          if (enabled) void retry();
          else void turnOn();
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  flex: { flex: 1 },
});
