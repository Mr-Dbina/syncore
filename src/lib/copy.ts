const app = {
  name: 'Syncore',
  tagline: 'Small steps, sorted.',
} as const;

const action = {
  back: 'Go back',
  tryAgain: 'Try again',
} as const;

const auth = {
  signIn: {
    title: 'Sign in',
    subtitle: 'Pick up where you left off.',
    google: 'Continue with Google',
    forgot: 'Forgot password?',
    noAccount: 'New to Syncore? Create account',
    pending: 'Signing in...',
    invalid: 'Email or password is incorrect.',
    googleCollision: 'An account already uses this email. Sign in with your password instead.',
    googleUnavailable: "Google sign-in isn't available right now. Try again later.",
    googleNotSetUp: "Google sign-in isn't set up yet. Use your email and password.",
    or: 'or',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
  },
  register: {
    title: 'Create your account',
    subtitle: 'One account for your tasks and checklists.',
    name: 'Display name',
    email: 'Email',
    password: 'Password',
    passwordHelper: 'At least 8 characters',
    confirm: 'Confirm password',
    submit: 'Create account',
    hasAccount: 'Already have an account? Sign in',
  },
  forgot: {
    title: 'Reset your password',
    body: "Enter your email and we'll send a reset link if an account exists.",
    submit: 'Send reset link',
    sent: 'If an account exists for that email, a reset link is on its way.',
    back: 'Back to sign in',
  },
  profileError: {
    title: "Couldn't load your profile.",
  },
  loading: 'Loading Syncore',
} as const;

const validation = {
  name: 'Enter a name of 1 to 80 characters.',
  email: 'Enter a valid email address.',
  password: 'Use 8 to 128 characters.',
  passwordMatch: "Passwords don't match.",
  emailInUse: 'An account already uses this email. Sign in instead.',
} as const;

const errors = {
  offlineForm: "You're offline. Connect to the internet and try again.",
  network: "Can't reach the server. Check your connection and try again.",
  tooMany: 'Too many attempts. Wait a few minutes and try again.',
  generic: 'Something went wrong. Try again in a moment.',
  permissionDenied: "You don't have access to this data.",
} as const;

const settings = {
  signOut: 'Sign out',
  signingOut: 'Signing out...',
} as const;

export const copy = { app, action, auth, validation, errors, settings } as const;
