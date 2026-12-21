# Syncore test log

Record every gate run here: date, phase, command or manual test, result, and notes. Never paste secrets, tokens, or `.env` values.

## Automated runs

| Date | Phase | Command | Result | Notes |
|---|---|---|---|---|
| 2026-12-21 | 2+3 | `npm run format:check` | Pass | All matched files use Prettier style |
| 2026-12-21 | 2+3 | `npm run lint` | Pass | 0 problems |
| 2026-12-21 | 2+3 | `npm run typecheck` | Pass | |
| 2026-12-21 | 2+3 | `npm test` | Pass | 9 suites, 70 tests (contrast, dates, errors, taskRules, calendarPayload, projectService, auth validation, googleBridge, authScreens SCR-1/2/3) |
| 2026-12-21 | 2+3 | `npx expo-doctor` | Pass | 20/20 checks |
| 2026-12-21 | 2+3 | `npm --prefix worker run typecheck` | Pass | |
| 2026-12-21 | 2+3 | `npm --prefix worker test` | Pass | 2 files, 6 tests (health, googleAuth) |
| 2026-12-21 | 2 | `npm run test:rules:emulator` (TEST-4) | Not run | Java 1.8 installed; emulator needs Java 17+. Fallback: owner deploys rules, two-account manual check in Phase 8 |

## Manual runs (Expo Go on phone)

### TEST-1: Email/password account flow

Preconditions: signed out, valid Firebase config in `.env`, Metro running on PC.

| Step | Expected | Result | Date / device |
|---|---|---|---|
| Register with name, email, password | Account and `users/{uid}` created; Today opens | Pending | |
| Sign out from Settings | Returns to Sign in | Pending | |
| Sign in with wrong password | Inline "Email or password is incorrect." | Pending | |
| Sign in with correct password | Today opens | Pending | |
| Reset password for existing email | Neutral "If an account exists..." panel | Pending | |
| Reset password for unknown email | Same neutral panel | Pending | |

### TEST-2: Google sign-in and account collision

Preconditions: Google provider enabled in Firebase; `GOOGLE_AUTH_*` set in `worker/.dev.vars`; `EXPO_PUBLIC_WORKER_URL` uses PC LAN IP; Worker running (`cd worker`, `npm run dev`); Google test account.

| Step | Expected | Result | Date / device |
|---|---|---|---|
| Tap Continue with Google and consent | Signs in, Today opens | Pending | |
| Tap Continue with Google, then cancel consent | Returns silently to Sign in | Pending | |
| Google sign-in with an email that has a password account | Inline "Sign in with your password instead", no crash | Pending | |
