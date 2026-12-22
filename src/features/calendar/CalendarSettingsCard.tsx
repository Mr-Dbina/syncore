import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ConfirmDialog, useToast } from '@/components/overlays';
import { AppButton, AppText, Card } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { setCalendarConnection } from '@/features/auth/profileService';
import { copy, fmt } from '@/lib/copy';
import { spacing, useTheme } from '@/theme';

import { disconnectCalendar, getConnection, type Connection } from './calendarService';
import { ConnectSheet } from './ConnectSheet';

// SCR-15 Google Calendar card: API-7 on focus; a failed check keeps the last known state with a warning.
export function CalendarSettingsCard() {
  const { colors } = useTheme();
  const { user, profile, refreshProfile } = useAuth();
  const toast = useToast();
  const [connection, setConnection] = useState<Connection | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [disconnectError, setDisconnectError] = useState<string | null>(null);
  const runRef = useRef(0);
  const uid = user?.uid;
  const cachedConnected = profile?.calendarConnected ?? false;
  const cachedEmail = profile?.calendarEmail ?? null;
  // Read through a ref so a profile refresh does not trigger another API-7 call.
  const cacheRef = useRef({ connected: cachedConnected, email: cachedEmail });
  useEffect(() => {
    cacheRef.current = { connected: cachedConnected, email: cachedEmail };
  }, [cachedConnected, cachedEmail]);

  const check = useCallback(async () => {
    if (!uid) return;
    const run = ++runRef.current;
    setChecking(true);
    try {
      const result = await getConnection();
      if (run !== runRef.current) return;
      setConnection(result);
      setCheckFailed(false);
      // OP-19: keep the profile cache in step with the Worker.
      const cached = cacheRef.current;
      if (result.connected !== cached.connected || (result.connected && result.calendarEmail !== cached.email)) {
        await setCalendarConnection(uid, result.connected, result.calendarEmail).catch(() => {});
        await refreshProfile().catch(() => {});
      }
    } catch {
      if (run === runRef.current) setCheckFailed(true);
    } finally {
      if (run === runRef.current) setChecking(false);
    }
  }, [uid, refreshProfile]);

  useFocusEffect(
    useCallback(() => {
      void check();
    }, [check]),
  );

  const connected = connection?.connected ?? cachedConnected;
  const needsReconnect = connection?.needsReconnect ?? false;
  // Google sign-in connects Calendar by itself, so these users see a status and get a button only to repair it.
  const googleUser = user?.providerData.some((provider) => provider.providerId === 'google.com') ?? false;
  const email = connection?.calendarEmail ?? cachedEmail;

  let status: string = copy.gcal.status.notConnected;
  if (checking && !connection) status = copy.gcal.status.checking;
  else if (needsReconnect) status = copy.gcal.status.reconnectNeeded;
  else if (connected && googleUser) status = copy.gcal.status.googleConnected;
  else if (connected) status = email ? fmt(copy.gcal.status.connected, { email }) : copy.gcal.status.connectedNoEmail;

  const disconnect = async () => {
    if (!uid || disconnecting) return;
    setDisconnecting(true);
    setDisconnectError(null);
    try {
      await disconnectCalendar(false);
      await setCalendarConnection(uid, false, null).catch(() => {});
      await refreshProfile().catch(() => {});
      setConnection({ connected: false, calendarEmail: null, needsReconnect: false });
      setConfirmOpen(false);
      toast.show(copy.gcal.disconnected);
    } catch {
      setDisconnectError(copy.gcal.disconnect.failed);
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        {connected && !needsReconnect ? (
          <Ionicons name="checkmark-circle" size={22} color={colors.successInk} />
        ) : (
          <Ionicons name="cloud-outline" size={22} color={colors.textMuted} />
        )}
        <AppText variant="body" style={styles.flex} accessibilityLiveRegion="polite">
          {status}
        </AppText>
      </View>
      {checkFailed ? (
        <AppText variant="bodySmall" color={colors.warningInk}>
          {copy.gcal.status.checkFailed}
        </AppText>
      ) : null}
      <AppText variant="bodySmall" muted>
        {copy.gcal.oneWayNote}
      </AppText>
      {connected && !needsReconnect ? (
        <AppButton
          label={copy.gcal.disconnectAction}
          variant="secondary"
          icon="unlink-outline"
          onPress={() => {
            setDisconnectError(null);
            setConfirmOpen(true);
          }}
        />
      ) : (
        <AppButton
          label={needsReconnect || googleUser ? copy.gcal.reconnectAction : copy.gcal.connectAction}
          icon="calendar-outline"
          onPress={() => setConnectOpen(true)}
        />
      )}
      <ConnectSheet
        visible={connectOpen}
        onClose={() => setConnectOpen(false)}
        onConnected={(connectedEmail) =>
          setConnection({ connected: true, calendarEmail: connectedEmail, needsReconnect: false })
        }
      />
      <ConfirmDialog
        visible={confirmOpen}
        title={copy.gcal.disconnect.title}
        body={copy.gcal.disconnect.body}
        confirmLabel={copy.gcal.disconnect.confirm}
        destructive
        pending={disconnecting}
        error={disconnectError}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void disconnect()}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
