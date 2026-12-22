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
| 2026-12-22 | 6 | `npm test` | Pass | Adds aiService (11), TEST-5 offer (4), TEST-6 wizard (11) |
| 2026-12-22 | 7 | `npm --prefix worker test` | Pass | 5 files, 100 tests (adds TEST-12, TEST-13, TEST-17 and 401 checks on every calendar route) |
| 2026-12-22 | 7 | `npm test` | Pass | Adds TEST-14 sync service (17) and sync row/connect sheet (8), TEST-15 delete account (9) |
| 2026-12-22 | 7 | `npx wrangler deploy` + live smoke (throwaway account, deleted after) | Pass | Version `5cf739ed`; calendar routes 401 without token; callback 400 + CSP; API-7 200 not connected; API-4 503 `CALENDAR_NOT_CONFIGURED` (no OAuth client yet); API-8 rejects `calendarId` 400; API-9 200; API-2 200, 5 questions, 0.9 s |
| 2026-12-22 | 8 | `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` | Pass | 17 suites, 175 tests (adds TEST-18 Worker code coverage) |
| 2026-12-22 | 8 | `npx expo-doctor` | Pass | 20/20 |
| 2026-12-22 | 8 | `npm run test:rules:emulator` (TEST-4, JDK 25, port 8085) | Pass | 6/6; rules unchanged since last deploy, so no redeploy |
| 2026-12-22 | 8 | `npm audit --omit=dev` (root / worker) | Accepted / Pass | Root: 12 high, 19 moderate, all in Expo CLI build tooling (G-29). Worker: 0 |
| 2026-12-22 | 8 | Secret scan: tracked `.env`/`.dev.vars`; `gsk_`, private keys, `GOCSPX-`, `ya29.` in tree and full history | Pass | No matches; secret files untracked |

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

## Consolidated phone test script (Gate 1 above, then Gates 2 to 4)

Start once on the PC, then keep the PC awake on the same Wi-Fi as the phone:

```powershell
cd C:\Projects\syncore
npx expo start -c --lan
```

Scan the QR code with Expo Go (Android). Sign in with an email/password account. Run Gate 1 above first. Write Pass/Fail, the date, and the phone model in each Result cell. Steps marked (OAuth) need the Google OAuth client from the owner list; skip them until it exists and expect "Google Calendar isn't set up yet." instead.

### Gate 2 (Phase 6): AI breakdown

| # | Step | Expected | Result | Date / device |
|---|---|---|---|---|
| 1 | Add: title "Review exam", Save | Task opens and the sheet "Do you want to cut this task into subtasks?" appears | Pending | |
| 2 | Tap "No, keep it as is" | Sheet closes; card "Need a starting point?" stays on the task | Pending | |
| 3 | Press Android back, then reopen the task | Offer sheet does not reappear | Pending | |
| 4 | Tap "Break down with AI", then "Yes, break it down"; start a stopwatch | "Writing quick questions..." then "Question 1 of 5" with 2 to 4 options plus "Something else" | Pending | |
| 5 | Tap any option on Q1 | Moves to Question 2 about a quarter second later | Pending | |
| 6 | On Q2 tap Back | Question 1 shows your answer still selected | Pending | |
| 7 | Go forward; on Q3 pick "Something else", leave the field blank | Next stays disabled; type "only weekends", Next works | Pending | |
| 8 | Tap Close (X) | "Stop breaking down this task?"; Keep going returns to the question | Pending | |
| 9 | Answer Q4 and Q5, tap "Build my checklist" twice fast | One "Building your checklist..." screen; back on the task with toast "Checklist saved" | Pending | |
| 10 | Stop the stopwatch; look at the checklist | 3 to 7 steps grouped High, Medium, Low; AI card is gone. Write the seconds in Result (target 60 s or less) | Pending | |
| 11 | Repeat steps 4 to 10 for "Plan a trip" and "Clean my room" | Same as above; write each time | Pending | |
| 12 | New task, Yes, turn on airplane mode, wait | "Couldn't load the questions." with Try again and Back to task; task unchanged | Pending | |
| 13 | Airplane mode off, Try again, answer to Q5, airplane mode on, Build | "Couldn't build your checklist."; Back to task shows no checklist | Pending | |
| 14 | During "Building your checklist..." tap Close | Returns to task with no checklist | Pending | |

### Gate 3 (Phase 7): Google Calendar and account deletion

Use a throwaway email account for steps 12 to 14.

| # | Step | Expected | Result | Date / device |
|---|---|---|---|---|
| 1 | Settings | Google Calendar card shows "Not connected" and the one-way note | Pending | |
| 2 | (OAuth) Connect Google Calendar > Connect with Google, approve in the browser, switch back | Sheet shows "Connected" and your email; Settings shows "Connected as ..." | Pending | |
| 3 | (OAuth) Google Calendar app on the phone | A calendar named "Syncore" exists | Pending | |
| 4 | Open a task with no due date | "Add to Google Calendar" switch is off and disabled; "Add a due date first." | Pending | |
| 5 | (OAuth) Task with a due date and no time: turn the switch on | "Updating Google Calendar..." then "Synced to Google Calendar..."; all-day event on that date in the Syncore calendar | Pending | |
| 6 | (OAuth) Edit that task: rename it and set a time | Same event (not a new one) shows the new title at that time, 30 minutes long | Pending | |
| 7 | (OAuth) Tick a checklist step and change priority | Event does not change | Pending | |
| 8 | (OAuth) Turn airplane mode on, rename the task, Save | Toast "Saved, but Google Calendar didn't update. Retry sync."; task keeps the new name | Pending | |
| 9 | (OAuth) Airplane mode off, tap Retry sync | "Synced..."; event shows the new name | Pending | |
| 10 | (OAuth) Turn the switch off | Event is removed from Google Calendar | Pending | |
| 11 | (OAuth) Sync another task, then delete the task | Task and its event are both gone | Pending | |
| 12 | Settings > Delete account > Delete everything (signed in more than 5 minutes ago) | "Confirm it's you" asks for the password; Cancel deletes nothing | Pending | |
| 13 | Delete everything, enter the password, Continue | Four steps tick in order; "Account deleted." toast; Sign in screen | Pending | |
| 14 | Try to sign in with the deleted account | "Email or password is incorrect." | Pending | |

### Gate 4 (Phase 8): accessibility, layout, and failure polish

| # | Step | Expected | Result | Date / device |
|---|---|---|---|---|
| 1 | Turn on TalkBack; swipe through Today | Every control reads a clear label; no "unlabeled button" | Pending | |
| 2 | TalkBack on the wizard | Reads "Question 1 of 5", the question, then each option as a radio with "Select one answer" | Pending | |
| 3 | TalkBack on a task checklist | Move up/down buttons read the step name; edge buttons read "Can't move higher/lower" | Pending | |
| 4 | Turn TalkBack off. Android Settings > Display > Font size to largest | Today, Task Detail, wizard, Settings: no text cut off; screens scroll | Pending | |
| 5 | Same at largest font: open the Add task form and the keyboard | Save button and fields stay reachable above the keyboard | Pending | |
| 6 | Font size back to default; Settings theme Dark | Wizard, offer sheet, sync row, delete account screen are readable | Pending | |
| 7 | Airplane mode on: sign out, then sign in | "You're offline. Connect to the internet and try again." | Pending | |
| 8 | Airplane mode on: Add task, Save, wait 10 s, then airplane mode off | Firestore holds the write while offline (button shows "Saving..."); it finishes once online. Exactly one task is created | Pending | |
| 9 | Airplane mode on: Settings | Calendar card shows "Couldn't check Google Calendar right now." and keeps the last state | Pending | |
| 10 | Airplane mode on: delete a synced task (OAuth) or Disconnect (OAuth) | Task stays; error says the Google event couldn't be removed / "Couldn't disconnect. Try again." | Pending | |
| 11 | Airplane mode off; pull to refresh Today | Data loads; no stuck spinner | Pending | |
| 12 | Turn the phone sideways, then open every tab once | Screen stays portrait; no crash, no red error screen | Pending | |

