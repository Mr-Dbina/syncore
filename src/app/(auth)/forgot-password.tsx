import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { AuthField, LinkButton, PrimaryButton } from '@/features/auth/components/AuthControls';
import { AuthScaffold, ErrorBanner, SuccessPanel } from '@/features/auth/components/AuthScaffold';
import { validateEmail } from '@/features/auth/validation';
import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { fonts, spacing, typography, useTheme } from '@/theme';

export default function ForgotPasswordScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { sendReset } = useAuth();

  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  const backToSignIn = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/sign-in' as Href);
  };

  const submit = async () => {
    const emailError = validateEmail(email);
    setError(emailError);
    if (emailError) return;

    setBanner(null);
    setPending(true);
    try {
      await sendReset(email);
      setSent(true);
    } catch (caught) {
      const mapped = toAppError(caught);
      if (mapped.code === 'OFFLINE' || mapped.code === 'RATE_LIMITED') {
        setBanner(mapped.message);
      } else {
        setSent(true);
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthScaffold onBack={backToSignIn}>
      <View style={styles.heading}>
        <Text style={[styles.title, { color: colors.text }]}>{copy.auth.forgot.title}</Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>{copy.auth.forgot.body}</Text>
      </View>
      {sent ? (
        <SuccessPanel>
          <Text style={[styles.sentText, { color: colors.successInk }]}>{copy.auth.forgot.sent}</Text>
          <LinkButton label={copy.auth.forgot.back} onPress={backToSignIn} />
        </SuccessPanel>
      ) : (
        <>
          {banner ? <ErrorBanner message={banner} /> : null}
          <View style={styles.form}>
            <AuthField
              label={copy.auth.register.email}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (error) setError(null);
              }}
              onBlur={() => setError(validateEmail(email))}
              error={error}
              disabled={pending}
              inputProps={{
                keyboardType: 'email-address',
                autoCapitalize: 'none',
                autoCorrect: false,
                autoComplete: 'email',
                textContentType: 'emailAddress',
                returnKeyType: 'done',
                onSubmitEditing: () => {
                  void submit();
                },
              }}
            />
            <PrimaryButton
              label={copy.auth.forgot.submit}
              pending={pending}
              onPress={() => {
                void submit();
              }}
            />
          </View>
        </>
      )}
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.xs },
  title: {
    fontFamily: fonts.bold,
    fontSize: typography.display.size,
    lineHeight: typography.display.lineHeight,
    fontWeight: '700',
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: typography.body.size,
    lineHeight: typography.body.lineHeight,
  },
  form: { gap: spacing.lg },
  sentText: {
    fontFamily: fonts.medium,
    fontSize: typography.body.size,
    lineHeight: typography.body.lineHeight,
    fontWeight: '500',
  },
});
