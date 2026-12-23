import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import ForgotPasswordScreen from '@/app/(auth)/forgot-password';
import RegisterScreen from '@/app/(auth)/register';
import SignInScreen from '@/app/(auth)/sign-in';
import { copy } from '@/lib/copy';
import { AppError } from '@/lib/errors';
import { ThemeProvider } from '@/theme';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));

const mockAuth = {
  signInEmail: jest.fn(),
  registerEmail: jest.fn(),
  signInGoogle: jest.fn(),
  cancelGoogle: jest.fn(),
  sendReset: jest.fn(),
};
jest.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => mockAuth }));

function Providers({ children }: { children: ReactNode }) {
  return <ThemeProvider>{children}</ThemeProvider>;
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const button = (name: string) => screen.getByRole('button', { name });
const field = (label: string) => screen.getByLabelText(label);

async function openEmailForm() {
  const user = userEvent.setup();
  await render(<SignInScreen />, { wrapper: Providers });
  await user.press(button(copy.auth.signIn.useEmail));
  return user;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('SCR-1 sign in', () => {
  it('shows the approved copy and links to register and password reset', async () => {
    const user = userEvent.setup();
    await render(<SignInScreen />, { wrapper: Providers });
    expect(screen.getByRole('header', { name: 'I saved your spot!' })).toBeOnTheScreen();
    expect(screen.getByText('Log in and let’s fetch today’s tasks together.')).toBeOnTheScreen();
    // Google first; the email form stays out of the way until asked for.
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull();
    await user.press(button('New here? Create an account'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/register');
    await user.press(button(copy.auth.signIn.useEmail));
    expect(button('Log in')).toBeOnTheScreen();
    await user.press(button(copy.auth.signIn.forgot));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/forgot-password');
    await user.press(button(copy.auth.signIn.hideEmail));
    expect(screen.queryByLabelText(copy.auth.register.email)).toBeNull();
  });

  it('has a dog that reacts to pats, the focused field, and signing in', async () => {
    const { dog } = copy.auth.signIn;
    const gate = deferred();
    mockAuth.signInEmail.mockReturnValueOnce(gate.promise);
    const user = await openEmailForm();
    await user.press(button(dog.pet));
    expect(
      screen.getByText(new RegExp(dog.petted.map((line) => line.replace('?', '\\?')).join('|'))),
    ).toBeOnTheScreen();
    expect(screen.getAllByText('♥', { includeHiddenElements: true })).toHaveLength(7);
    await user.type(field(copy.auth.register.email), 'alice@example.com');
    await fireEvent(field(copy.auth.register.password), 'focus');
    expect(screen.getByText(dog.password)).toBeOnTheScreen();
    await user.type(field(copy.auth.register.password), 'password1');
    await user.press(button(copy.auth.signIn.submit));
    expect(screen.getByText(dog.fetching)).toBeOnTheScreen();
    gate.resolve();
    expect(await screen.findByText(dog.hello)).toBeOnTheScreen();
  });

  it('shows validation errors and does not call sign in', async () => {
    const user = await openEmailForm();
    await user.press(button(copy.auth.signIn.submit));
    expect(screen.getByText(copy.validation.email)).toBeOnTheScreen();
    expect(screen.getByText(copy.validation.password)).toBeOnTheScreen();
    expect(mockAuth.signInEmail).not.toHaveBeenCalled();
  });

  it('toggles password visibility', async () => {
    const user = await openEmailForm();
    expect(field(copy.auth.register.password)).toHaveProp('secureTextEntry', true);
    await user.press(button(copy.auth.signIn.showPassword));
    expect(button(copy.auth.signIn.hidePassword)).toBeOnTheScreen();
    expect(field(copy.auth.register.password)).toHaveProp('secureTextEntry', false);
    await user.press(button(copy.auth.signIn.hidePassword));
    expect(button(copy.auth.signIn.showPassword)).toBeOnTheScreen();
  });

  it('disables controls while pending', async () => {
    const gate = deferred();
    mockAuth.signInEmail.mockReturnValueOnce(gate.promise);
    const user = await openEmailForm();
    await user.type(field(copy.auth.register.email), 'alice@example.com');
    await user.type(field(copy.auth.register.password), 'password1');
    await user.press(button(copy.auth.signIn.submit));
    const pendingButtons = screen.getAllByRole('button', { name: copy.auth.signIn.pending });
    expect(pendingButtons[0]).toBeBusy();
    pendingButtons.forEach((element) => expect(element).toBeDisabled());
    expect(mockAuth.signInEmail).toHaveBeenCalledWith('alice@example.com', 'password1');
    gate.resolve();
    expect(await screen.findByRole('button', { name: copy.auth.signIn.submit })).toBeEnabled();
  });

  it('shows the invalid credentials banner', async () => {
    mockAuth.signInEmail.mockRejectedValueOnce({ code: 'auth/invalid-credential' });
    const user = await openEmailForm();
    await user.type(field(copy.auth.register.email), 'alice@example.com');
    await user.type(field(copy.auth.register.password), 'password1');
    await user.press(button(copy.auth.signIn.submit));
    expect(await screen.findByText(copy.auth.signIn.invalid)).toBeOnTheScreen();
  });

  it('shows Google collision inline', async () => {
    const user = userEvent.setup();
    mockAuth.signInGoogle.mockRejectedValueOnce(
      new AppError('GOOGLE_COLLISION', copy.auth.signIn.googleCollision, false),
    );
    await render(<SignInScreen />, { wrapper: Providers });
    await user.press(button(copy.auth.signIn.google));
    expect(await screen.findByText(copy.auth.signIn.googleCollision)).toBeOnTheScreen();
  });

  it('returns silently when Google is cancelled', async () => {
    const user = userEvent.setup();
    mockAuth.signInGoogle.mockRejectedValueOnce(new AppError('GOOGLE_CANCELLED', '', false));
    await render(<SignInScreen />, { wrapper: Providers });
    await user.press(button(copy.auth.signIn.google));
    expect(await screen.findByRole('button', { name: copy.auth.signIn.google })).toBeEnabled();
    expect(screen.queryByText(copy.auth.signIn.googleCollision)).not.toBeOnTheScreen();
    expect(screen.queryByText(copy.auth.signIn.googleUnavailable)).not.toBeOnTheScreen();
  });

  it('offers Cancel only while Google is pending, and it resets the button', async () => {
    const user = userEvent.setup();
    const gate = deferred();
    mockAuth.signInGoogle.mockReturnValueOnce(gate.promise);
    mockAuth.cancelGoogle.mockImplementationOnce(gate.resolve);
    await render(<SignInScreen />, { wrapper: Providers });
    expect(screen.queryByRole('button', { name: copy.action.cancel })).not.toBeOnTheScreen();
    await user.press(button(copy.auth.signIn.google));
    await user.press(button(copy.action.cancel));
    expect(mockAuth.cancelGoogle).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: copy.auth.signIn.google })).toBeEnabled();
    expect(screen.queryByRole('button', { name: copy.action.cancel })).not.toBeOnTheScreen();
  });

  it('stops the spinner and shows a retry message when Google times out', async () => {
    const user = userEvent.setup();
    mockAuth.signInGoogle.mockRejectedValueOnce(new AppError('CLIENT_TIMEOUT', copy.auth.signIn.googleTimeout, true));
    await render(<SignInScreen />, { wrapper: Providers });
    await user.press(button(copy.auth.signIn.google));
    expect(await screen.findByText(copy.auth.signIn.googleTimeout)).toBeOnTheScreen();
    expect(button(copy.auth.signIn.google)).toBeEnabled();
  });
});

describe('SCR-2 register', () => {
  it('shows validation errors including password mismatch', async () => {
    const user = userEvent.setup();
    await render(<RegisterScreen />, { wrapper: Providers });
    await user.type(field(copy.auth.register.password), 'password1');
    await user.type(field(copy.auth.register.confirm), 'password2');
    await user.press(button(copy.auth.register.submit));
    expect(screen.getByText(copy.validation.name)).toBeOnTheScreen();
    expect(screen.getByText(copy.validation.email)).toBeOnTheScreen();
    expect(screen.getByText(copy.validation.passwordMatch)).toBeOnTheScreen();
    expect(mockAuth.registerEmail).not.toHaveBeenCalled();
  });

  it('registers with valid input', async () => {
    const user = userEvent.setup();
    mockAuth.registerEmail.mockResolvedValueOnce(undefined);
    await render(<RegisterScreen />, { wrapper: Providers });
    await user.type(field(copy.auth.register.name), 'Alice');
    await user.type(field(copy.auth.register.email), 'alice@example.com');
    await user.type(field(copy.auth.register.password), 'password1');
    await user.type(field(copy.auth.register.confirm), 'password1');
    await user.press(button(copy.auth.register.submit));
    expect(mockAuth.registerEmail).toHaveBeenCalledWith('Alice', 'alice@example.com', 'password1');
  });
});

describe('SCR-3 forgot password', () => {
  async function submitReset() {
    const user = userEvent.setup();
    await render(<ForgotPasswordScreen />, { wrapper: Providers });
    await user.type(field(copy.auth.register.email), 'alice@example.com');
    await user.press(button(copy.auth.forgot.submit));
  }

  it('shows the neutral panel on success', async () => {
    mockAuth.sendReset.mockResolvedValueOnce(undefined);
    await submitReset();
    expect(await screen.findByText(copy.auth.forgot.sent)).toBeOnTheScreen();
  });

  it('shows the neutral panel on non-retryable errors', async () => {
    mockAuth.sendReset.mockRejectedValueOnce({ code: 'auth/user-not-found' });
    await submitReset();
    expect(await screen.findByText(copy.auth.forgot.sent)).toBeOnTheScreen();
  });

  it('shows a banner when offline', async () => {
    mockAuth.sendReset.mockRejectedValueOnce(new AppError('OFFLINE', copy.errors.offlineForm, true));
    await submitReset();
    expect(await screen.findByText(copy.errors.offlineForm)).toBeOnTheScreen();
    expect(screen.queryByText(copy.auth.forgot.sent)).not.toBeOnTheScreen();
  });
});
