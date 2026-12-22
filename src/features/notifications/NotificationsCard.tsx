import { requestExactAlarmPermissionsAsync } from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, Switch, View } from 'react-native';

import { AppButton, AppText, Card } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { listUpcoming } from '@/features/tasks/taskService';
import { copy } from '@/lib/copy';
import { spacing, useTheme } from '@/theme';

import { getReminderStatus, sendTestReminder, setRemindersEnabled, type ReminderStatus } from './reminders';

const text = copy.settings.notifications;

export function NotificationsCard() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [status, setStatus] = useState<ReminderStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(
    () =>
      getReminderStatus().then(setStatus, () => {
        setFailed(true);
      }),
    [],
  );
  useEffect(() => {
    void refresh();
    // The user can change permissions in phone settings and come back.
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const run = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await work();
      await refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const on = status?.enabled === true && status.permission === 'granted';
  const blocked = status?.enabled === true && status.permission === 'denied';

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <AppText variant="label">{text.toggle}</AppText>
          <AppText variant="bodySmall" muted accessibilityLiveRegion="polite">
            {blocked ? text.blocked : on ? text.on : text.off}
          </AppText>
        </View>
        <Switch
          accessibilityLabel={text.toggle}
          value={on}
          disabled={!status || !user || busy}
          onValueChange={(next) => {
            if (user) void run(() => setRemindersEnabled(next, () => listUpcoming(user.uid)));
          }}
          trackColor={{ true: colors.accent, false: colors.borderStrong }}
          thumbColor={colors.surface}
        />
      </View>
      {blocked ? (
        <AppButton
          label={text.openSettings}
          variant="secondary"
          icon="open-outline"
          onPress={() => void run(() => Linking.openSettings())}
        />
      ) : null}
      {on && !status.exact ? (
        <>
          <AppText variant="bodySmall" muted>
            {text.inexact}
          </AppText>
          <AppButton
            label={text.allowExact}
            variant="secondary"
            icon="alarm-outline"
            onPress={() =>
              void run(async () => {
                await requestExactAlarmPermissionsAsync();
                // Reminders scheduled before the grant keep their approximate time, so schedule them again.
                if (user) await setRemindersEnabled(true, () => listUpcoming(user.uid));
              })
            }
          />
        </>
      ) : null}
      {on ? (
        <AppButton
          label={text.test}
          variant="secondary"
          icon="notifications-outline"
          disabled={busy}
          onPress={() => void run(sendTestReminder)}
        />
      ) : null}
      {failed ? (
        <AppText variant="bodySmall" color={colors.dangerInk} accessibilityLiveRegion="polite">
          {text.failed}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
