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
| 2026-12-22 | 2 | `npm run test:rules:emulator` (TEST-4) | Pass | 6/6 with portable Temurin 25 (`JAVA_HOME`), emulator port 8085 |
| 2026-12-22 | 2 | `firebase deploy --only firestore:rules,firestore:indexes --project syncore-2bbac` | Pass | Rules released, IDX-1/IDX-2 deployed |
| 2026-12-22 | 4 | `npm --prefix worker test` | Pass | 4 files, 54 tests (TEST-7, TEST-8, TEST-16, logs) |
| 2026-12-22 | 4 | `npx wrangler deploy` + live smoke (throwaway account, deleted after) | Pass | no token 401; questions 200 in 1.7 s; breakdown 200 in 0.8 s |
| 2026-12-22 | 5 | `npm test` | Pass | 12 suites, 102 tests (adds taskLists, TEST-10/11 screens) |
| 2026-12-22 | 5 | lint, typecheck, format:check, `npx expo-doctor` | Pass | expo-doctor 20/20 |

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
