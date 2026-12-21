import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { AuthField, LinkButton, PrimaryButton } from '@/features/auth/components/AuthControls';
import { AuthScaffold, ErrorBanner } from '@/features/auth/components/AuthScaffold';
import {
  validateDisplayName,
  validateEmail,
  validatePassword,
  validatePasswordConfirm,
} from '@/features/auth/validation';
import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { fonts, spacing, typography, useTheme } from '@/theme';

interface RegisterErrors {
  name: string | null;
  email: string | null;
  password: string | null;
  confirm: string | null;
}

export default function RegisterScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { registerEmail } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<RegisterErrors>({
    name: null,
    email: null,
    password: null,
    confirm: null,
  });
  const [banner, setBanner] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const backToSignIn = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/sign-in' as Href);
  };

  const submit = async () => {
    const nextErrors: RegisterErrors = {
      name: validateDisplayName(name),
      email: validateEmail(email),
      password: validatePassword(password),
      confirm: validatePasswordConfirm(password, confirm),
    };
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.email || nextErrors.password || nextErrors.confirm) return;

    setBanner(null);
    setPending(true);
    try {
      await registerEmail(name, email, password);
    } catch (error) {
      setBanner(toAppError(error).message);
    } finally {
      setPending(false);
    }
  };

  const clearError = (key: keyof RegisterErrors) => {
    setErrors((previous) => (previous[key] ? { ...previous, [key]: null } : previous));
  };

  return (
    <AuthScaffold onBack={backToSignIn}>
      <View style={styles.heading}>
        <Text style={[styles.title, { color: colors.text }]}>{copy.auth.register.title}</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>{copy.auth.register.subtitle}</Text>
      </View>
      {banner ? <ErrorBanner message={banner} /> : null}
      <View style={styles.form}>
        <AuthField
          label={copy.auth.register.name}
          value={name}
          onChangeText={(value) => {
            setName(value);
            clearError('name');
          }}
          onBlur={() => setErrors((previous) => ({ ...previous, name: validateDisplayName(name) }))}
          error={errors.name}
          disabled={pending}
          inputProps={{
            autoCapitalize: 'words',
            autoCorrect: false,
            autoComplete: 'name',
            textContentType: 'name',
            returnKeyType: 'next',
          }}
        />
        <AuthField
          label={copy.auth.register.email}
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            clearError('email');
          }}
          onBlur={() => setErrors((previous) => ({ ...previous, email: validateEmail(email) }))}
          error={errors.email}
          disabled={pending}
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
            clearError('password');
            clearError('confirm');
          }}
          onBlur={() => setErrors((previous) => ({ ...previous, password: validatePassword(password) }))}
          error={errors.password}
          helper={copy.auth.register.passwordHelper}
          disabled={pending}
          inputProps={{
            secureTextEntry: true,
            autoCapitalize: 'none',
            autoCorrect: false,
            autoComplete: 'new-password',
            textContentType: 'newPassword',
            returnKeyType: 'next',
          }}
        />
        <AuthField
          label={copy.auth.register.confirm}
          value={confirm}
          onChangeText={(value) => {
            setConfirm(value);
            clearError('confirm');
          }}
          onBlur={() =>
            setErrors((previous) => ({
              ...previous,
              confirm: validatePasswordConfirm(password, confirm),
            }))
          }
          error={errors.confirm}
          disabled={pending}
          inputProps={{
            secureTextEntry: true,
            autoCapitalize: 'none',
            autoCorrect: false,
            autoComplete: 'new-password',
            textContentType: 'newPassword',
            returnKeyType: 'done',
            onSubmitEditing: () => {
              void submit();
            },
          }}
        />
        <PrimaryButton
          label={copy.auth.register.submit}
          pending={pending}
          onPress={() => {
            void submit();
          }}
        />
      </View>
      <LinkButton label={copy.auth.register.hasAccount} align="center" disabled={pending} onPress={backToSignIn} />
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
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: typography.body.size,
    lineHeight: typography.body.lineHeight,
  },
  form: { gap: spacing.lg },
});
