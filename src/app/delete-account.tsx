import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomSheet, useToast } from '@/components/overlays';
import { AppButton, AppText, Card, ScreenHeader, TextField } from '@/components/ui';
import {
  DELETE_STEPS,
  needsReauth,
  runDeleteStep,
  usesPassword,
  type DeleteStep,
} from '@/features/account/accountService';
import { useAuth } from '@/features/auth/AuthProvider';
import { copy, fmt } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { spacing, useTheme } from '@/theme';

type StepState = 'waiting' | 'running' | 'done' | 'failed';

const FAILURE: Record<DeleteStep, string> = {
  google: copy.deleteAccount.googleFailed,
  firestore: copy.deleteAccount.firestoreFailed,
  profile: copy.deleteAccount.firestoreFailed,
  auth: copy.deleteAccount.authFailed,
};

const initialSteps = (): Record<DeleteStep, StepState> => ({
  google: 'waiting',
  firestore: 'waiting',
  profile: 'waiting',
  auth: 'waiting',
});

// SCR-17 / FLOW-8: re-auth first, then Google cleanup, Firestore, profile, and the Auth user, in that order.
export default function DeleteAccountScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { user, reauthenticate, cancelGoogle } = useAuth();
  const [steps, setSteps] = useState(initialSteps);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState<DeleteStep | null>(null);
  const [reauthFrom, setReauthFrom] = useState<DeleteStep | null>(null);
  const [password, setPassword] = useState('');
  const [reauthError, setReauthError] = useState<string | null>(null);
  const [reauthBusy, setReauthBusy] = useState(false);
  const runningRef = useRef(false);
  const started = steps.google !== 'waiting';
  // Cancel is allowed only before the sign-in account deletion starts.
  const canCancel = !running && steps.auth === 'waiting';

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => runningRef.current || reauthBusy);
    return () => subscription.remove();
  }, [reauthBusy]);

  const run = async (from: DeleteStep) => {
    if (!user || runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    setFailed(null);
    try {
      for (const step of DELETE_STEPS.slice(DELETE_STEPS.indexOf(from))) {
        setSteps((current) => ({ ...current, [step]: 'running' }));
        try {
          await runDeleteStep(step, user);
        } catch (caught) {
          if (step === 'auth' && toAppError(caught).code === 'REAUTH_REQUIRED') {
            setSteps((current) => ({ ...current, auth: 'waiting' }));
            setReauthFrom('auth');
            return;
          }
          setSteps((current) => ({ ...current, [step]: 'failed' }));
          setFailed(step);
          return;
        }
        setSteps((current) => ({ ...current, [step]: 'done' }));
      }
      // Auth state change signs the app out; the toast outlives this screen.
      toast.show(copy.deleteAccount.success);
    } finally {
      runningRef.current = false;
      setRunning(false);
    }
  };

  const start = () => {
    if (!user) return;
    if (needsReauth(user)) {
      setPassword('');
      setReauthError(null);
      setReauthFrom('google');
    } else {
      void run('google');
    }
  };

  const confirmIdentity = async () => {
    if (!reauthFrom || reauthBusy) return;
    setReauthBusy(true);
    setReauthError(null);
    try {
      const ok = await reauthenticate(user && usesPassword(user) ? password : undefined);
      if (!ok) return;
      const from = reauthFrom;
      setReauthFrom(null);
      void run(from);
    } catch (caught) {
      setReauthError(toAppError(caught).message);
    } finally {
      setReauthBusy(false);
    }
  };

  const cancelReauth = () => {
    cancelGoogle();
    setReauthBusy(false);
    // Data is already gone when the Auth step asks again; keep Try again on screen.
    if (reauthFrom === 'auth') {
      setSteps((current) => ({ ...current, auth: 'failed' }));
      setFailed('auth');
    }
    setReauthFrom(null);
  };

  const icon = (state: StepState) => {
    if (state === 'running') return <ActivityIndicator color={colors.accent} />;
    if (state === 'done') return <Ionicons name="checkmark-circle" size={22} color={colors.successInk} />;
    if (state === 'failed') return <Ionicons name="alert-circle" size={22} color={colors.dangerInk} />;
    return <Ionicons name="ellipse-outline" size={22} color={colors.textMuted} />;
  };
  const stepLabel = {
    waiting: copy.deleteAccount.stepWaiting,
    running: copy.deleteAccount.stepRunning,
    done: copy.deleteAccount.stepDone,
    failed: copy.deleteAccount.stepFailed,
  };

  const passwordAccount = user ? usesPassword(user) : true;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.headerPad}>
        <ScreenHeader onBack={canCancel ? () => router.back() : undefined} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.badge, { backgroundColor: colors.dangerSoft }]}>
          <Ionicons name="warning-outline" size={36} color={colors.dangerInk} />
        </View>
        <AppText variant="h1" accessibilityRole="header">
          {copy.deleteAccount.title}
        </AppText>
        <AppText variant="body">{copy.deleteAccount.bodyIntro}</AppText>
        <View style={styles.list}>
          {copy.deleteAccount.items.map((item) => (
            <View key={item} style={styles.item}>
              <Ionicons name="remove" size={18} color={colors.textMuted} />
              <AppText variant="body" style={styles.flex}>
                {item}
              </AppText>
            </View>
          ))}
        </View>
        <AppText variant="label" color={colors.dangerInk}>
          {copy.deleteAccount.irreversible}
        </AppText>

        {started ? (
          <Card style={styles.steps}>
            {running ? (
              <AppText variant="h3" accessibilityLiveRegion="polite">
                {copy.deleteAccount.pending}
              </AppText>
            ) : null}
            {DELETE_STEPS.map((step) => (
              <View
                key={step}
                style={styles.step}
                accessible
                accessibilityLabel={fmt(stepLabel[steps[step]], { step: copy.deleteAccount.step[step] })}
              >
                {icon(steps[step])}
                <AppText variant="body" style={styles.flex}>
                  {copy.deleteAccount.step[step]}
                </AppText>
              </View>
            ))}
            {failed ? (
              <AppText variant="bodySmall" color={colors.dangerInk} accessibilityLiveRegion="assertive">
                {FAILURE[failed]}
              </AppText>
            ) : null}
          </Card>
        ) : null}

        {failed ? (
          <AppButton label={copy.action.tryAgain} variant="danger" onPress={() => void run(failed)} />
        ) : !started ? (
          <AppButton label={copy.deleteAccount.confirm} variant="danger" icon="trash-outline" onPress={start} />
        ) : null}
        {canCancel ? (
          <AppButton label={copy.deleteAccount.cancel} variant="secondary" onPress={() => router.back()} />
        ) : null}
      </ScrollView>

      <BottomSheet
        visible={reauthFrom !== null}
        onDismiss={cancelReauth}
        title={copy.deleteAccount.reauth.title}
        dismissible={!reauthBusy || !passwordAccount}
      >
        <AppText variant="body">
          {passwordAccount ? copy.deleteAccount.reauth.passwordBody : copy.deleteAccount.reauth.googleBody}
        </AppText>
        {passwordAccount ? (
          <TextField
            label={copy.deleteAccount.reauth.password}
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              setReauthError(null);
            }}
            maxLength={128}
            error={reauthError}
            disabled={reauthBusy}
            inputProps={{ secureTextEntry: true, autoFocus: true, autoComplete: 'current-password' }}
          />
        ) : reauthError ? (
          <AppText variant="bodySmall" color={colors.dangerInk} accessibilityLiveRegion="polite">
            {reauthError}
          </AppText>
        ) : null}
        <AppButton
          label={passwordAccount ? copy.deleteAccount.reauth.continue : copy.deleteAccount.reauth.google}
          variant="danger"
          pending={reauthBusy}
          disabled={passwordAccount && password.length === 0}
          onPress={() => void confirmIdentity()}
        />
        <AppButton label={copy.deleteAccount.cancel} variant="secondary" onPress={cancelReauth} />
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  headerPad: { paddingHorizontal: spacing.sm },
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.lg, paddingBottom: spacing.xxxl },
  badge: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  list: { gap: spacing.sm },
  item: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  steps: { gap: spacing.md },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 32 },
});
