import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/overlays';
import { AppButton, AppText, DogMark } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { setCalendarConnection } from '@/features/auth/profileService';
import { copy, fmt } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { spacing, useTheme } from '@/theme';

import { connectStatus, startConnect } from './calendarService';

export const POLL_INTERVAL_MS = 2000;
export const POLL_LIMIT_MS = 5 * 60 * 1000;

type Phase = 'idle' | 'starting' | 'waiting' | 'connected' | 'denied' | 'expired' | 'error';

interface Poll {
  state: string;
  url: string;
  startedAt: number;
  busy: boolean;
}

// SCR-16: consent runs in the system browser; the app polls API-6 every 2 s while foregrounded, up to 5 minutes.
export function ConnectSheet({
  visible,
  onClose,
  onConnected,
}: {
  visible: boolean;
  onClose: () => void;
  onConnected: (email: string | null) => void;
}) {
  const { colors } = useTheme();
  const { user, refreshProfile } = useAuth();
  const [phase, setPhase] = useState<Phase>('idle');
  const [email, setEmail] = useState<string | null>(null);
  const [failText, setFailText] = useState<string>(copy.gcal.connect.failedBody);
  const pollRef = useRef<Poll | null>(null);
  const uid = user?.uid;

  const stop = useCallback(() => {
    pollRef.current = null;
  }, []);

  const check = useCallback(async () => {
    const poll = pollRef.current;
    // Polling pauses in the background; currentState can be 'unknown' at launch, which still polls.
    if (!poll || poll.busy || AppState.currentState === 'background') return;
    if (Date.now() - poll.startedAt >= POLL_LIMIT_MS) {
      stop();
      setPhase('expired');
      return;
    }
    poll.busy = true;
    try {
      const result = await connectStatus(poll.state);
      if (pollRef.current !== poll) return;
      if (result.status === 'connected') {
        stop();
        // OP-19 cache of the connection; Settings re-checks API-7 on focus, so a failed write is not fatal.
        if (uid) await setCalendarConnection(uid, true, result.calendarEmail).catch(() => {});
        await refreshProfile().catch(() => {});
        setEmail(result.calendarEmail);
        setPhase('connected');
      } else if (result.status === 'error') {
        stop();
        setFailText(copy.gcal.connect.failedBody);
        setPhase(result.errorCode === 'ACCESS_DENIED' ? 'denied' : 'error');
      } else if (result.status === 'expired') {
        stop();
        setPhase('expired');
      }
    } catch {
      // A dropped poll is retried on the next tick; the 5-minute cap still applies.
    } finally {
      poll.busy = false;
    }
  }, [stop, uid, refreshProfile]);

  useEffect(() => {
    if (!visible) return;
    const timer = setInterval(() => void check(), POLL_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [visible, check]);

  const connect = async () => {
    if (phase === 'starting') return;
    setPhase('starting');
    try {
      const { url, state } = await startConnect();
      pollRef.current = { state, url, startedAt: Date.now(), busy: false };
      setPhase('waiting');
      await Linking.openURL(url);
    } catch (caught) {
      stop();
      setFailText(toAppError(caught).message);
      setPhase('error');
    }
  };

  const close = () => {
    stop();
    const connectedEmail = phase === 'connected' ? email : undefined;
    setPhase('idle');
    onClose();
    if (connectedEmail !== undefined) onConnected(connectedEmail);
  };

  let content;
  if (phase === 'connected') {
    content = (
      <>
        <View style={[styles.badge, { backgroundColor: colors.successSoft }]}>
          <Ionicons name="checkmark-circle" size={40} color={colors.successInk} />
        </View>
        <AppText variant="h3" accessibilityLiveRegion="polite">
          {copy.gcal.connect.connectedTitle}
        </AppText>
        <AppText variant="body">{fmt(copy.gcal.connect.connectedBody, { email: email ?? '' })}</AppText>
        <AppButton label={copy.action.done} onPress={close} />
      </>
    );
  } else if (phase === 'denied' || phase === 'expired' || phase === 'error') {
    const look = {
      denied: [copy.gcal.connect.deniedTitle, copy.gcal.connect.deniedBody],
      expired: [copy.gcal.connect.expiredTitle, copy.gcal.connect.expiredBody],
      error: [copy.gcal.connect.failedTitle, failText],
    }[phase];
    content = (
      <>
        <View style={[styles.badge, { backgroundColor: colors.dangerSoft }]}>
          <Ionicons name="alert-circle" size={40} color={colors.dangerInk} />
        </View>
        <AppText variant="h3" accessibilityLiveRegion="polite">
          {look[0]}
        </AppText>
        <AppText variant="body">{look[1]}</AppText>
        <AppButton label={copy.action.tryAgain} onPress={() => void connect()} />
        <AppButton label={copy.action.close} variant="secondary" onPress={close} />
      </>
    );
  } else if (phase === 'waiting') {
    content = (
      <>
        <AppButton label={copy.gcal.connect.waiting} pending onPress={() => {}} />
        <AppText variant="body" accessibilityLiveRegion="polite">
          {copy.gcal.connect.waitingBody}
        </AppText>
        {Platform.OS === 'android' ? (
          <AppText variant="bodySmall" muted>
            {copy.gcal.connect.androidReturnHint}
          </AppText>
        ) : null}
        <AppButton
          label={copy.gcal.connect.openAgain}
          variant="secondary"
          icon="open-outline"
          onPress={() => {
            if (pollRef.current) void Linking.openURL(pollRef.current.url).catch(() => {});
          }}
        />
        <AppButton label={copy.gcal.connect.cancel} variant="ghost" onPress={close} />
      </>
    );
  } else {
    content = (
      <>
        <DogMark size={48} />
        {[copy.gcal.connect.bullet1, copy.gcal.connect.bullet2, copy.gcal.connect.bullet3].map((line, index) => (
          <View key={line} style={styles.bullet}>
            <Ionicons
              name={(['calendar-outline', 'notifications-outline', 'swap-horizontal-outline'] as const)[index]}
              size={20}
              color={colors.accent}
            />
            <AppText variant="body" style={styles.flex}>
              {line}
            </AppText>
          </View>
        ))}
        <AppText variant="bodySmall" muted>
          {copy.gcal.connect.scopeNote}
        </AppText>
        <AppButton label={copy.gcal.connect.cta} pending={phase === 'starting'} onPress={() => void connect()} />
        <AppButton
          label={copy.gcal.connect.notNow}
          variant="secondary"
          disabled={phase === 'starting'}
          onPress={close}
        />
      </>
    );
  }

  return (
    <BottomSheet visible={visible} onDismiss={close} title={copy.gcal.connect.title} dismissible={phase !== 'starting'}>
      {content}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bullet: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  badge: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
