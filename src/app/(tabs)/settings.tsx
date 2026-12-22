import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomSheet, useToast } from '@/components/overlays';
import { AppButton, AppText, Card, ScreenHeader, SegmentedControl, TextField } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { updateDisplayName, validateDisplayName } from '@/features/auth/profileService';
import { clearSampleData, loadSampleData } from '@/features/dev/sampleData';
import { NotificationsCard } from '@/features/notifications/NotificationsCard';
import { restoreReminders } from '@/features/notifications/reminders';
import { useProjects } from '@/features/projects/ProjectsProvider';
import { listUpcoming } from '@/features/tasks/taskService';
import { copy, copyText, fmt } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { spacing, useTheme, type ThemePreference } from '@/theme';

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: copy.settings.themeOptions.system },
  { value: 'light', label: copy.settings.themeOptions.light },
  { value: 'dark', label: copy.settings.themeOptions.dark },
];

export default function SettingsScreen() {
  const { colors, preference, setPreference } = useTheme();
  const { user, profile, signOut, refreshProfile } = useAuth();
  const { reload } = useProjects();
  const toast = useToast();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [nameOpen, setNameOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [sheet, setSheet] = useState<'ai' | 'privacy' | null>(null);
  const [devBusy, setDevBusy] = useState<'load' | 'clear' | null>(null);

  const displayName = profile?.displayName ?? '';
  const version = Constants.expoConfig?.version ?? '0.1.0';

  const handleSignOut = async () => {
    setSignOutError(null);
    setSigningOut(true);
    try {
      await signOut();
    } catch (caught) {
      setSignOutError(toAppError(caught).message);
      setSigningOut(false);
    }
  };

  const saveName = async () => {
    if (!user || savingName) return;
    const issue = validateDisplayName(name);
    if (issue) {
      setNameError(copyText(issue));
      return;
    }
    setSavingName(true);
    try {
      await updateDisplayName(user.uid, name);
      await refreshProfile();
      setNameOpen(false);
      toast.show(copy.settings.nameSaved);
    } catch {
      setNameError(copy.settings.nameFailed);
    } finally {
      setSavingName(false);
    }
  };

  const runDev = async (kind: 'load' | 'clear') => {
    if (!user || devBusy) return;
    setDevBusy(kind);
    try {
      if (kind === 'load') await loadSampleData(user.uid);
      else await clearSampleData(user.uid);
      await reload().catch(() => []);
      void restoreReminders(() => listUpcoming(user.uid));
      toast.show(kind === 'load' ? copy.settings.dev.loaded : copy.settings.dev.cleared);
    } catch {
      toast.show(copy.settings.dev.failed);
    } finally {
      setDevBusy(null);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader large title={copy.settings.title} />

        <AppText variant="label" muted accessibilityRole="header">
          {copy.settings.profile}
        </AppText>
        <Card style={styles.card}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: colors.accentSoft }]}>
              <AppText variant="h2" color={colors.accentHover}>
                {displayName.trim().charAt(0).toUpperCase() || '?'}
              </AppText>
            </View>
            <View style={styles.flex}>
              <AppText variant="h3" numberOfLines={2}>
                {displayName}
              </AppText>
              <AppText variant="bodySmall" muted numberOfLines={1}>
                {profile?.email ?? user?.email ?? ''}
              </AppText>
            </View>
          </View>
          <AppButton
            label={copy.settings.editName}
            variant="secondary"
            icon="create-outline"
            compact
            onPress={() => {
              setName(displayName);
              setNameError(null);
              setNameOpen(true);
            }}
          />
        </Card>

        <AppText variant="label" muted accessibilityRole="header">
          {copy.settings.appearance}
        </AppText>
        <Card style={styles.card}>
          <SegmentedControl label={copy.settings.theme} options={THEMES} value={preference} onChange={setPreference} />
          <AppText variant="bodySmall" muted>
            {copy.settings.themeHelper}
          </AppText>
        </Card>

        <AppText variant="label" muted accessibilityRole="header">
          {copy.settings.notifications.title}
        </AppText>
        <NotificationsCard />

        <AppText variant="label" muted accessibilityRole="header">
          {copy.settings.account}
        </AppText>
        <Card style={styles.card}>
          <AppButton
            label={signingOut ? copy.settings.signingOut : copy.settings.signOut}
            variant="secondary"
            icon="log-out-outline"
            pending={signingOut}
            onPress={() => void handleSignOut()}
          />
          {signOutError ? (
            <AppText variant="bodySmall" color={colors.dangerInk} accessibilityLiveRegion="polite">
              {signOutError}
            </AppText>
          ) : null}
          <AppButton
            label={copy.settings.deleteAccount}
            variant="ghost"
            icon="trash-outline"
            disabled={signingOut}
            onPress={() => router.push('/delete-account')}
          />
        </Card>

        <AppText variant="label" muted accessibilityRole="header">
          {copy.settings.about}
        </AppText>
        <Card style={styles.card}>
          <AppText variant="body">{fmt(copy.settings.version, { version })}</AppText>
          <Pressable accessibilityRole="button" onPress={() => setSheet('ai')} style={styles.link}>
            <AppText variant="label" color={colors.accent}>
              {copy.settings.aiDataLink}
            </AppText>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setSheet('privacy')} style={styles.link}>
            <AppText variant="label" color={colors.accent}>
              {copy.settings.privacyLink}
            </AppText>
          </Pressable>
        </Card>

        {__DEV__ ? (
          <>
            <AppText variant="label" muted accessibilityRole="header">
              {copy.settings.dev.title}
            </AppText>
            <Card style={[styles.card, { borderColor: colors.warning, borderStyle: 'dashed', borderWidth: 1 }]}>
              <AppText variant="bodySmall" muted>
                {copy.settings.dev.note}
              </AppText>
              <AppButton
                label={copy.settings.dev.load}
                variant="secondary"
                icon="flask-outline"
                pending={devBusy === 'load'}
                disabled={devBusy !== null}
                onPress={() => void runDev('load')}
              />
              <AppButton
                label={copy.settings.dev.clear}
                variant="secondary"
                icon="trash-outline"
                pending={devBusy === 'clear'}
                disabled={devBusy !== null}
                onPress={() => void runDev('clear')}
              />
            </Card>
          </>
        ) : null}
      </ScrollView>

      <BottomSheet
        visible={nameOpen}
        onDismiss={() => setNameOpen(false)}
        title={copy.settings.editName}
        dismissible={!savingName}
      >
        <TextField
          label={copy.settings.nameLabel}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setNameError(null);
          }}
          maxLength={80}
          error={nameError}
          disabled={savingName}
          inputProps={{ autoFocus: true, returnKeyType: 'done', onSubmitEditing: () => void saveName() }}
        />
        <AppButton label={copy.action.save} onPress={() => void saveName()} pending={savingName} />
      </BottomSheet>

      <BottomSheet
        visible={sheet !== null}
        onDismiss={() => setSheet(null)}
        title={sheet === 'ai' ? copy.settings.aiDataLink : copy.settings.privacyLink}
      >
        {(sheet === 'ai' ? copy.settings.aiDataBody : copy.settings.privacyBody).map((line) => (
          <AppText key={line} variant="body">
            {line}
          </AppText>
        ))}
        <AppButton label={copy.action.ok} onPress={() => setSheet(null)} />
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl * 2, gap: spacing.md },
  card: { gap: spacing.md },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
});
