import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { AuthField, Divider, GoogleButton, LinkButton, PrimaryButton } from '@/features/auth/components/AuthControls';
import { AuthScaffold, ErrorBanner, FormCard } from '@/features/auth/components/AuthScaffold';
import { validateEmail, validatePassword } from '@/features/auth/validation';
import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { fonts, typography, useTheme } from '@/theme';

type Pending = 'email' | 'google' | null;

export default function SignInScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { signInEmail, signInGoogle } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email: string | null; password: string | null }>({
    email: null,
    password: null,
  });
  const [banner, setBanner] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const busy = pending !== null;

  const submit = async () => {
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    setErrors({ email: emailError, password: passwordError });
    if (emailError || passwordError) return;

    setBanner(null);
    setPending('email');
    try {
      await signInEmail(email, password);
    } catch (error) {
      setBanner(toAppError(error).message);
    } finally {
      setPending(null);
    }
  };

  const google = async () => {
    setBanner(null);
    setGoogleError(null);
    setPending('google');
    try {
      await signInGoogle();
    } catch (error) {
      const mapped = toAppError(error);
      if (mapped.code === 'GOOGLE_COLLISION' || mapped.code === 'GOOGLE_UNAVAILABLE') {
        setGoogleError(mapped.message);
      } else if (mapped.code !== 'GOOGLE_CANCELLED') {
        setBanner(mapped.message);
      }
    } finally {
      setPending(null);
    }
  };

  return (
    <AuthScaffold showHero>
      {banner ? <ErrorBanner message={banner} /> : null}
      <FormCard>
        <AuthField
          label={copy.auth.register.email}
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (errors.email) setErrors((previous) => ({ ...previous, email: null }));
          }}
          onBlur={() => setErrors((previous) => ({ ...previous, email: validateEmail(email) }))}
          error={errors.email}
          disabled={busy}
          inputProps={{
            keyboardType: 'email-address',
            autoCapitalize: 'none',
            autoCorrect: false,
            autoComplete: 'email',
            textContentType: 'emailAddress',
            returnKeyType: 'next',
          }}
        />
        <AuthField
          label={copy.auth.register.password}
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (errors.password) setErrors((previous) => ({ ...previous, password: null }));
          }}
          onBlur={() => setErrors((previous) => ({ ...previous, password: validatePassword(password) }))}
          error={errors.password}
          disabled={busy}
          inputProps={{
            autoCapitalize: 'none',
            autoCorrect: false,
            autoComplete: 'current-password',
            textContentType: 'password',
            returnKeyType: 'done',
            onSubmitEditing: () => {
              void submit();
            },
          }}
          passwordToggle={{
            visible: showPassword,
            onToggle: () => setShowPassword((visible) => !visible),
          }}
        />
        <PrimaryButton
          label={copy.auth.signIn.title}
          pendingLabel={copy.auth.signIn.pending}
          pending={pending === 'email'}
          disabled={busy}
          onPress={() => {
            void submit();
          }}
        />
        <LinkButton
          label={copy.auth.signIn.forgot}
          align="right"
          disabled={busy}
          onPress={() => router.push('/forgot-password' as Href)}
        />
        <Divider label={copy.auth.signIn.or} />
        <GoogleButton
          pending={pending === 'google'}
          disabled={busy}
          onPress={() => {
            void google();
          }}
        />
        {googleError ? (
          <Text accessibilityLiveRegion="polite" style={[styles.googleError, { color: colors.danger }]}>
            {googleError}
          </Text>
        ) : null}
      </FormCard>
      <LinkButton
        label={copy.auth.signIn.noAccount}
        align="center"
        disabled={busy}
        onPress={() => router.push('/register' as Href)}
      />
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  googleError: {
    fontFamily: fonts.regular,
    fontSize: typography.caption.size,
    lineHeight: typography.caption.lineHeight,
  },
});
