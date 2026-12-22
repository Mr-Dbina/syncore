import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/overlays';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { BootScreen } from '@/features/auth/components/BootScreen';
import { useReminders } from '@/features/notifications/useReminders';
import { ProjectsProvider } from '@/features/projects/ProjectsProvider';
import { ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Splash already hidden or unavailable in this environment.
});

function RootNavigator() {
  const { colors, scheme, hydrated } = useTheme();
  const { user, status, profileError, retryProfile, signOut } = useAuth();
  useReminders(status, user?.uid);
  const [bootBusy, setBootBusy] = useState(false);

  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);

  const retry = async () => {
    setBootBusy(true);
    try {
      await retryProfile();
    } finally {
      setBootBusy(false);
    }
  };

  const signOutFromBoot = async () => {
    setBootBusy(true);
    try {
      await signOut();
    } catch {
      // A failed sign out keeps the profile error actions available.
    } finally {
      setBootBusy(false);
    }
  };

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {status === 'bootstrapping' ? (
        <BootScreen
          error={profileError}
          busy={bootBusy}
          onRetry={() => {
            void retry();
          }}
          onSignOut={() => {
            void signOutFromBoot();
          }}
        />
      ) : (
        // redirectTo swaps screens in the render where auth changes. Without it the stack falls back to "index",
        // whose own redirect is lost during that change and leaves a blank screen.
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Protected guard={status === 'signedIn'} redirectTo="(auth)">
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="new-task" options={{ presentation: 'modal' }} />
            <Stack.Screen name="edit-task/[id]" options={{ presentation: 'modal' }} />
            <Stack.Screen name="project-editor" options={{ presentation: 'modal' }} />
            <Stack.Screen name="tasks" />
            <Stack.Screen name="task/[id]" />
            <Stack.Screen name="ai-wizard/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
            <Stack.Screen name="project/[id]" />
            <Stack.Screen name="delete-account" options={{ gestureEnabled: false }} />
          </Stack.Protected>
          <Stack.Protected guard={status === 'signedOut'} redirectTo="(tabs)">
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Screen name="index" />
        </Stack>
      )}
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <ProjectsProvider>
              <ToastProvider>
                <RootNavigator />
              </ToastProvider>
            </ProjectsProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
