import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { copy } from '@/lib/copy';
import { radius, spacing, useTheme } from '@/theme';

import { AppButton, AppText, IconButton } from './ui';

// CMP-11. RN Modal: hardware back and backdrop call onDismiss unless dismissible is false.
export function BottomSheet({
  visible,
  onDismiss,
  title,
  children,
  dismissible = true,
  footer,
}: {
  visible: boolean;
  onDismiss: () => void;
  title?: string;
  children: ReactNode;
  dismissible?: boolean;
  // Stays in view below the scrolling body.
  footer?: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const close = () => {
    if (dismissible) onDismiss();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.action.close}
          onPress={close}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />
        <View style={styles.sheetSpacer} pointerEvents="box-none" />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: spacing.xxl + insets.bottom }]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
          {title ? (
            <View style={styles.sheetHeader}>
              <AppText variant="h2" accessibilityRole="header" style={styles.flex}>
                {title}
              </AppText>
              {dismissible ? <IconButton icon="close" label={copy.action.close} onPress={close} /> : null}
            </View>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetBody}>
            {children}
          </ScrollView>
          {footer}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// CMP-12
export function ConfirmDialog({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel = copy.action.cancel,
  destructive = false,
  pending = false,
  error,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!pending) onCancel();
      }}
    >
      <View style={[styles.dialogBackdrop, { backgroundColor: colors.scrim }]}>
        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={[styles.dialog, { backgroundColor: colors.surface }]}
        >
          <AppText variant="h2" accessibilityRole="header">
            {title}
          </AppText>
          <AppText variant="body">{body}</AppText>
          {error ? (
            <AppText variant="bodySmall" color={colors.dangerInk} accessibilityLiveRegion="polite">
              {error}
            </AppText>
          ) : null}
          <View style={styles.dialogActions}>
            <AppButton
              label={cancelLabel}
              variant="secondary"
              onPress={onCancel}
              disabled={pending}
              style={styles.flex}
            />
            <AppButton
              label={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              pending={pending}
              style={styles.flex}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// CMP-13 toast. One at a time; a new toast replaces the old one.
interface ToastValue {
  show: (message: string) => void;
}

const ToastContext = createContext<ToastValue>({ show: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((next: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(next);
    void AccessibilityInfo.isScreenReaderEnabled()
      .catch(() => false)
      .then((reader) => {
        timer.current = setTimeout(() => setMessage(null), reader ? 5000 : 3500);
      });
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {message ? (
        <View pointerEvents="none" style={[styles.toastWrap, { bottom: insets.bottom + 88 }]}>
          <View accessibilityLiveRegion="polite" style={[styles.toast, { backgroundColor: colors.text }]}>
            <AppText variant="bodySmall" color={colors.bg}>
              {message}
            </AppText>
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sheetSpacer: { flex: 1 },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.md,
  },
  grabber: { width: 36, height: 4, borderRadius: radius.pill, alignSelf: 'center', marginBottom: spacing.md },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  sheetBody: { gap: spacing.lg, paddingBottom: spacing.sm },
  dialogBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dialog: { width: '88%', borderRadius: radius.lg, padding: spacing.xxl, gap: spacing.md },
  dialogActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm, flexWrap: 'wrap' },
  toastWrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center' },
  toast: { borderRadius: radius.pill, paddingVertical: spacing.md, paddingHorizontal: spacing.xl, maxWidth: 480 },
});
