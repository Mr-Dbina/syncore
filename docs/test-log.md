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

### Gate 1 (Phase 5): task core UI on phone

Preconditions: Expo Go on Android, same Wi-Fi as the PC, Metro running with `npx expo start -c`, signed in with an email/password account.

| # | Step | Expected | Result | Date / device |
|---|---|---|---|---|
| 1 | Settings > Developer tools > Load sample data | Toast "Sample data loaded"; Today shows Overdue (2 tasks) and Today (3 tasks) | Pending | |
| 2 | Today: tick "Water the plants" | Checkbox fills at once; progress changes from "1 of 3 complete" to "2 of 3 complete" | Pending | |
| 3 | Today: tap See all tasks, then chip Done | Only done tasks show; Done chip is filled with a check mark | Pending | |
| 4 | Center Add: type a title, pick a due date, set time, priority High, project Home, Save | Opens the new task's detail page with those values | Pending | |
| 5 | Add: type a title, then Android back | "Discard this task?" dialog; Keep editing stays, Discard closes | Pending | |
| 6 | Open "Review for biology midterm": tick a step, then add a subtask "Read notes" (Low, 20 min) | Progress text updates; new step appears under Low | Pending | |
| 7 | On that task: move a High step down, then open its menu > Delete step > confirm | Order changes inside High only; step is removed | Pending | |
| 8 | Task menu > Edit: clear the due date, Save | Due chip disappears on detail; due time cleared too | Pending | |
| 9 | Projects tab | 3 tinted cards with "x of y tasks done" and progress bars | Pending | |
| 10 | Open School > menu > Delete project > confirm | Back on Projects without School; its tasks still exist in All Tasks with no project | Pending | |
| 11 | Calendar: tap a day with a dot, then an empty day, then Add task | Agenda lists timed tasks by time and others under Anytime; empty day shows "No tasks due this day."; New task opens with that date | Pending | |
| 12 | Calendar: next month across December to January | Header shows January 2027; no dots carried over | Pending | |
| 13 | Settings: Theme Dark, then Light | Every screen switches colors; text stays readable | Pending | |
| 14 | Settings: Clear sample data, then Sign out | Sample tasks gone; your own tasks stay; Sign in screen shows | Pending | |
