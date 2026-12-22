import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { AuthField, GoogleButton, LinkButton, PrimaryButton } from '@/features/auth/components/AuthControls';
import { AuthScaffold, ErrorBanner } from '@/features/auth/components/AuthScaffold';
import { validateEmail, validatePassword } from '@/features/auth/validation';
import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { fonts, spacing, typography, useTheme } from '@/theme';

type Pending = 'email' | 'google' | null;

export default function SignInScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { signInEmail, signInGoogle, cancelGoogle } = useAuth();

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
      <View style={styles.form}>
        <AuthField
          label={copy.auth.register.email}
          labelAsPlaceholder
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
          labelAsPlaceholder
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (errors.password) setErrors((previous) => ({ ...previous, password: null }));
          }}
          onBlur={() => setErrors((previous) => ({ ...previous, password: validatePassword(password) }))}
          error={errors.password}
          disabled={busy}
          inputProps={{
            secureTextEntry: !showPassword,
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
          label={copy.auth.signIn.submit}
          pendingLabel={copy.auth.signIn.pending}
          pending={pending === 'email'}
          disabled={busy}
          onPress={() => {
            void submit();
          }}
        />
        <GoogleButton
          pending={pending === 'google'}
          disabled={busy}
          onPress={() => {
            void google();
          }}
        />
        {pending === 'google' ? <LinkButton label={copy.action.cancel} align="center" onPress={cancelGoogle} /> : null}
        {googleError ? (
          <Text accessibilityLiveRegion="polite" style={[styles.googleError, { color: colors.danger }]}>
            {googleError}
          </Text>
        ) : null}
      </View>
      <View>
        <LinkButton
          prompt={copy.auth.signIn.noAccount}
          label={copy.auth.signIn.createAccount}
          align="center"
          disabled={busy}
          onPress={() => router.push('/register' as Href)}
        />
        <LinkButton
          label={copy.auth.signIn.forgot}
          align="center"
          disabled={busy}
          onPress={() => router.push('/forgot-password' as Href)}
        />
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  googleError: {
    fontFamily: fonts.regular,
    fontSize: typography.caption.size,
    lineHeight: typography.caption.lineHeight,
  },
});
