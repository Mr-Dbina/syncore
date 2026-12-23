import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { useIsFocused, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type TextInputProps,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/AuthProvider';
import { LoginDog, type DogMood } from '@/features/auth/components/LoginDog';
import { LOGIN, loginFontFiles, loginFonts } from '@/features/auth/components/loginTheme';
import { validateEmail, validatePassword } from '@/features/auth/validation';
import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { lightColors } from '@/theme';

const googleLogo = require('../../../assets/google-g.png');

type Pending = 'email' | 'google' | null;
type Field = 'email' | 'password';

const text = copy.auth.signIn;
const ROWS = ['62%', '52%', '74%'] as const;

function PillButton({
  label,
  kind,
  icon,
  pending,
  disabled,
  onPress,
}: {
  label: string;
  kind: 'google' | 'primary';
  icon?: ReactNode;
  pending: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const shown = pending ? text.pending : label;
  const ink = kind === 'google' ? LOGIN.googleText : LOGIN.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shown}
      accessibilityState={{ disabled, busy: pending }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        kind === 'google' ? styles.google : styles.primary,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {pending ? <ActivityIndicator size="small" color={ink} /> : icon}
      <Text style={[styles.pillText, { color: ink }]}>{shown}</Text>
    </Pressable>
  );
}

function TextLink({
  label,
  prompt,
  expanded,
  disabled = false,
  onPress,
}: {
  label: string;
  prompt?: string;
  expanded?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={prompt ? `${prompt} ${label}` : label}
      accessibilityState={{ disabled, expanded }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {prompt ? <Text style={styles.prompt}>{prompt}</Text> : null}
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

function LoginField({
  label,
  error,
  focused,
  disabled,
  children,
  ...input
}: {
  label: string;
  error: string | null;
  focused: boolean;
  disabled: boolean;
  children?: ReactNode;
} & TextInputProps) {
  return (
    <View style={styles.field}>
      <View
        style={[
          styles.inputWrap,
          focused && styles.inputFocused,
          error ? styles.inputError : null,
          disabled && styles.disabled,
        ]}
      >
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholder={label}
          placeholderTextColor={LOGIN.muted}
          editable={!disabled}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        {children}
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.fieldError}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export default function SignInScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const window = useWindowDimensions();
  const [fontsLoaded, fontError] = useFonts(loginFontFiles);
  const { signInEmail, signInGoogle, cancelGoogle } = useAuth();

  const [formOpen, setFormOpen] = useState(false);
  const [field, setField] = useState<Field | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<Field, string | null>>({ email: null, password: null });
  const [banner, setBanner] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const busy = pending !== null;
  const mood: DogMood = busy ? 'happy' : (field ?? 'idle');
  const dogWidth = Math.min(window.width * 0.72, window.height * 0.34, 320);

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
        // Both messages tell the user to sign in with email instead.
        setFormOpen(true);
      } else if (mapped.code !== 'GOOGLE_CANCELLED') {
        setBanner(mapped.message);
      }
    } finally {
      setPending(null);
    }
  };

  const toggleForm = () => {
    setFormOpen((open) => !open);
    setField(null);
    setErrors({ email: null, password: null });
  };

  const change = (name: Field, set: (value: string) => void) => (value: string) => {
    set(value);
    if (errors[name]) setErrors((previous) => ({ ...previous, [name]: null }));
  };
  const blur = (name: Field, error: string | null) => {
    setField((current) => (current === name ? null : current));
    setErrors((previous) => ({ ...previous, [name]: error }));
  };

  return (
    <View style={styles.background}>
      {focused ? <StatusBar style="light" /> : null}
      {/* A font that cannot load falls back to the system font instead of blocking sign-in. */}
      {fontsLoaded || fontError ? (
        <SafeAreaView style={styles.flex}>
          <KeyboardAvoidingView style={styles.flex} behavior="padding">
            <ScrollView
              contentContainerStyle={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.main}>
                <LoginDog width={dogWidth} mood={mood} />
                <Animated.View
                  entering={FadeInDown.duration(700)}
                  style={[styles.panel, { paddingTop: dogWidth * 0.16 + 10 }]}
                >
                  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.rows}>
                    {ROWS.map((width, index) => {
                      const done = index < 2 || busy;
                      return (
                        <View key={width} style={styles.row}>
                          <View style={[styles.dot, done && styles.dotDone]}>
                            {done ? <Ionicons name="checkmark" size={15} color={LOGIN.onPrimary} /> : null}
                          </View>
                          <View style={[styles.bar, { width }]} />
                        </View>
                      );
                    })}
                  </View>
                  <Text accessibilityRole="header" style={styles.title}>
                    {text.title}
                  </Text>
                  <Text style={styles.subtitle}>{text.subtitle}</Text>

                  <PillButton
                    kind="google"
                    label={text.google}
                    icon={<Image source={googleLogo} style={styles.logo} accessibilityIgnoresInvertColors />}
                    pending={pending === 'google'}
                    disabled={busy}
                    onPress={() => void google()}
                  />
                  {pending === 'google' ? <TextLink label={copy.action.cancel} onPress={cancelGoogle} /> : null}
                  {googleError ? (
                    <Text accessibilityLiveRegion="polite" style={styles.message}>
                      {googleError}
                    </Text>
                  ) : null}
                  <TextLink
                    label={formOpen ? text.hideEmail : text.useEmail}
                    expanded={formOpen}
                    disabled={busy}
                    onPress={toggleForm}
                  />

                  {formOpen ? (
                    <View style={styles.form}>
                      <LoginField
                        label={copy.auth.register.email}
                        value={email}
                        onChangeText={change('email', setEmail)}
                        onFocus={() => setField('email')}
                        onBlur={() => blur('email', validateEmail(email))}
                        error={errors.email}
                        focused={field === 'email'}
                        disabled={busy}
                        autoFocus={!googleError}
                        keyboardType="email-address"
                        autoComplete="email"
                        textContentType="emailAddress"
                        returnKeyType="next"
                      />
                      <LoginField
                        label={copy.auth.register.password}
                        value={password}
                        onChangeText={change('password', setPassword)}
                        onFocus={() => setField('password')}
                        onBlur={() => blur('password', validatePassword(password))}
                        error={errors.password}
                        focused={field === 'password'}
                        disabled={busy}
                        secureTextEntry={!showPassword}
                        autoComplete="current-password"
                        textContentType="password"
                        returnKeyType="done"
                        onSubmitEditing={() => void submit()}
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={showPassword ? text.hidePassword : text.showPassword}
                          disabled={busy}
                          onPress={() => setShowPassword((visible) => !visible)}
                          style={styles.reveal}
                        >
                          <Text style={styles.revealText}>{showPassword ? text.hide : text.show}</Text>
                        </Pressable>
                      </LoginField>
                      <PillButton
                        kind="primary"
                        label={text.submit}
                        pending={pending === 'email'}
                        disabled={busy}
                        onPress={() => void submit()}
                      />
                      <TextLink
                        label={text.forgot}
                        disabled={busy}
                        onPress={() => router.push('/forgot-password' as Href)}
                      />
                    </View>
                  ) : null}
                  {banner ? (
                    <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.message}>
                      {banner}
                    </Text>
                  ) : null}
                  <TextLink
                    prompt={text.noAccount}
                    label={text.createAccount}
                    disabled={busy}
                    onPress={() => router.push('/register' as Href)}
                  />
                </Animated.View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  background: { flex: 1, backgroundColor: LOGIN.bg, backgroundImage: LOGIN.glow },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  main: { width: '100%', maxWidth: 428, alignSelf: 'center' },
  panel: {
    backgroundColor: LOGIN.panel,
    borderRadius: 36,
    paddingHorizontal: 22,
    paddingBottom: 16,
    boxShadow: '0 -12px 40px rgba(0,0,0,0.4)',
  },
  rows: { paddingHorizontal: 8, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, height: 30 },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: LOGIN.dot,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: LOGIN.primary },
  bar: { height: 9, borderRadius: 9, backgroundColor: LOGIN.line },
  title: { fontFamily: loginFonts.black, fontSize: 32, lineHeight: 37, color: LOGIN.text, textAlign: 'center' },
  subtitle: {
    fontFamily: loginFonts.medium,
    fontSize: 16,
    lineHeight: 22,
    color: LOGIN.subtitle,
    textAlign: 'center',
    alignSelf: 'center',
    maxWidth: 280,
    marginTop: 8,
    marginBottom: 18,
  },
  pill: {
    minHeight: 56,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 22,
  },
  google: {
    backgroundColor: LOGIN.panel,
    borderWidth: 2,
    borderColor: LOGIN.line,
    boxShadow: `0 5px 0 ${LOGIN.line}`,
    marginBottom: 16,
  },
  primary: { backgroundColor: LOGIN.primary, boxShadow: '0 5px 0 rgba(0,0,0,0.33)', marginBottom: 6 },
  pillText: { fontFamily: loginFonts.bold, fontSize: 16, lineHeight: 22 },
  logo: { width: 22, height: 22 },
  pressed: { transform: [{ scale: 0.96 }] },
  disabled: { opacity: 0.65 },
  link: {
    minHeight: 44,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    columnGap: 10,
    paddingHorizontal: 6,
  },
  linkText: {
    fontFamily: loginFonts.bold,
    fontSize: 16,
    lineHeight: 22,
    color: LOGIN.text,
    textDecorationLine: 'underline',
  },
  prompt: { fontFamily: loginFonts.medium, fontSize: 16, lineHeight: 22, color: LOGIN.muted },
  form: { marginTop: 14 },
  field: { marginBottom: 12, gap: 4 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: LOGIN.line,
    backgroundColor: LOGIN.field,
  },
  inputFocused: { outlineColor: LOGIN.focus, outlineWidth: 3, outlineOffset: 2, outlineStyle: 'solid' },
  inputError: { borderColor: lightColors.danger },
  input: {
    flex: 1,
    minHeight: 54,
    paddingHorizontal: 22,
    paddingVertical: 0,
    fontFamily: loginFonts.medium,
    fontSize: 16,
    color: LOGIN.text,
  },
  fieldError: { fontFamily: loginFonts.medium, fontSize: 14, color: lightColors.danger, paddingHorizontal: 22 },
  reveal: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, marginRight: 8 },
  revealText: { fontFamily: loginFonts.bold, fontSize: 16, color: LOGIN.primary },
  message: {
    fontFamily: loginFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: lightColors.dangerInk,
    textAlign: 'center',
    marginVertical: 8,
  },
});
