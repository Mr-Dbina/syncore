# Syncore gap analysis and decision log

Last updated: 2026-12-22. Source of truth for scope: `docs/BLUEPRINT.md`. This file records what is built, what is missing, where the blueprint is silent or contradicts itself, and the decision taken for each gap. Decisions are final unless a later entry supersedes them.

## 1. Goal and target user

Syncore is a free personal task manager for one person on a phone. Its point is the moment after you type a vague task ("review exam"): instead of leaving it on a list, Syncore offers to ask five quick tap-to-answer questions and turns the answers into a short checklist of 3 to 7 steps, sorted High, Medium, Low, each with a time estimate. Around that core sit the normal pieces a solo planner needs: a Today view, All Tasks with status filters, simple projects, a due-date calendar, and optional one-way sync of single tasks into a dedicated "Syncore" Google Calendar for reminders.

Target user: a student or working adult (13+) who plans personal work on a phone, is comfortable installing Expo Go, and wants a starting point rather than a chat. Hard constraints: $0 (free tiers only), Expo Go delivery (no native modules), owner-only data, online-first.

## 2. Feature list and status

Status as of commit `5833d17` plus this session's work. "Done" means code plus automated tests; phone checks are tracked separately in `docs/test-log.md`.

| Blueprint phase | Feature | Status |
|---|---|---|
| 1 Foundation | Expo Router shell, Dog Coat tokens + contrast test, ThemeProvider, config, Worker `/health`, CI | Done. Dog illustration still a placeholder (owner asset) |
| 2 Data | Rules, indexes, task rules, dates, errors, task/project/profile services, rules tests, emulator seed | Code done. Rules tests and deploy closed this session (see 4) |
| 3 Auth | AuthProvider, gate, SCR-1/2/3, sign out, Google sign-in via Worker bridge | Done in code. Google sign-in needs owner OAuth client (owner list). TEST-1/TEST-2 phone checks open |
| 4 Worker AI | Firebase token verification, API-2 questions, API-3 breakdown, Groq client, limits, logs | Done (deployed) |
| 5 Task core UI | CMP library, Today, All Tasks, New/Edit Task, Task Detail checklist, Projects, Project Detail/Editor, Calendar, Settings shell | Done in code; Gate 1 phone check open |
| 6 AI flow UI | aiService, offer sheet, 5-question wizard, save checklist | Done in code (TEST-5/6); phone timing runs open |
| 7 Google Calendar | Worker API-4 to API-9, crypto, app connect sheet, sync row, delete account | Done in code and deployed (TEST-12/13/14/15/17); live Google run needs owner OAuth client |
| 8 Hardening | A11y, copy audit, offline pass, security scan, failure register | Automated part done (TEST-18, audits, secret scan, failure register evidence); screen reader, 200% text, widths, and TEST-19 are phone checks |
| 9 Deployment | Prod rules/indexes, Worker deploy, $0 audit, release tag | Rules/indexes and Worker deployed; console $0 audit, production smoke, and tag `v0.1.0` are on `docs/release-checklist.md` |

## 3. Gaps and contradictions in the blueprint, with decisions

| # | Gap or contradiction | Decision |
|---|---|---|
| G-1 | Blueprint names the Firebase project `syncore`; the real project ID is `syncore-2bbac`. | Use `syncore-2bbac` everywhere (`--project syncore-2bbac`, Worker `FIREBASE_PROJECT_ID`). Never touch any other project. |
| G-2 | Blueprint plans separate staging (`syncore-ai-staging`) and production Workers. | One Worker `syncore-ai` on the free `workers.dev` subdomain for v1 build and test. A staging Worker adds secrets and OAuth redirect URIs to maintain with no user benefit for a single-owner app. Revisit only if a second environment is needed. |
| G-3 | Two Cloudflare accounts are logged in. | Use account `4a3181cb...` because it already holds the `SYNCORE_KV` namespace. Account ID is committed in `wrangler.toml` (identifier, not a secret). |
| G-4 | Blueprint config requires all seven `EXPO_PUBLIC_*` vars, but Google sign-in moved to the Worker bridge (ADR-1 amendment) and the two Google client ID vars are unused by app code. | Firebase vars and `EXPO_PUBLIC_WORKER_URL` stay required (fail fast). Both Google client ID vars are optional. Covered by `src/lib/__tests__/config.test.ts`. |
| G-5 | Google sign-in needs an OAuth client that only the owner can create in Google Cloud Console. | Build and test everything else. Without Worker secrets the app shows "Google sign-in isn't set up yet. Use your email and password." Email/password is unaffected. Click path in the owner list. |
| G-6 | `EXPO_PUBLIC_WORKER_URL` pointed at a LAN address; Google rejects private-IP redirect URIs. | Point the app at the deployed HTTPS Worker. Redirect URIs are `https://syncore-ai.YOUR-SUBDOMAIN.workers.dev/oauth/google-auth/callback` (sign-in) and `/oauth/google/callback` (Calendar). |
| G-7 | Routes: blueprint shows `app/`; Phase 1 committed `src/app/`. | Keep `src/app/` (Expo Router supports it; already committed and tested). |
| G-8 | Typography: B3 says Display 32, H1 28, H2 20, H3 17, Body 16; Phase 1 tokens use 28/22/17/15. | Keep existing token names for the approved auth screens. Add the B3 scale as `type` tokens used by every new Phase 5+ screen and component. No Phase 1/3 visual redesign. |
| G-9 | Doc 3 A4 task-status row for "task checkbox with subtasks" is garbled ("otherwise all done -> done"). Doc 4 2.9 zero-subtask text is also garbled. | Follow Doc 4 2.9 `toggleAllSubtasks` as implemented in `taskRules.ts`: all done or status done reopens all; otherwise completes all. |
| G-10 | QN-7 and QN-8 contain drafting notes ("Simpler: ...", "We'll edit B9"). | Use the simple forms: account deletion pages `query(tasksCol, limit(400))`; `projects.limit` copy key exists in B9. |
| G-11 | Q-6 says "select `projectId`, `status`"; the Firestore client SDK cannot project fields. | Read full documents (limit 500). Read count is the same; only bandwidth differs. |
| G-12 | Blueprint is silent on how the owner checks every screen with realistic data. | Dev-only "Load sample data" / "Clear sample data" in Settings, guarded by `__DEV__`. Writes only under `users/{uid}/...` of the signed-in user with document IDs prefixed `sample-`, so Clear removes only sample documents and never user data. |
| G-13 | Blueprint lists a toast, bottom sheet, confirm dialog but no library. | Build them on React Native `Modal` and a small context (no new dependency). |
| G-14 | Date/time pickers: blueprint names `@react-native-community/datetimepicker`. | Add it with `npx expo install` (Expo Go supported). |
| G-15 | Projects grid counts: "first 20 projects" vs Q-4 limit 100. | Run Q-6 for the first 20 projects only and show `projects.countsNote` when more exist, as specified. |
| G-16 | Tab icons in Phase 1 (`today`, `folder`) differ from B5 (`home`, `folder-open`); CMP-21 requires an active dot. | Align TabBar to B5 icons and add the active indicator dot in Phase 5 (blueprint reason: CMP-21, A11Y-3). |
| G-17 | Delete account for a Google-only user needs Google re-auth, which depends on the owner's OAuth client. | Re-auth via the same Worker bridge. If not configured, the screen explains it and deletes nothing. |
| G-18 | `docs/decisions` does not exist. | This file is the decision log; the Progress Tracker in the blueprint links here. |

## 4. Close-out of Phases 2 and 3 (this session)

- `.agents/`, `.claude/`, `skills-lock.json` added to `.gitignore`.
- Worker deployed: `https://syncore-ai.YOUR-SUBDOMAIN.workers.dev`, `GET /health` returns 200.
- Worker secrets set (values never printed): `FIREBASE_PROJECT_ID`, `TOKEN_ENCRYPTION_KEY`, `GROQ_API_KEY`, `GOOGLE_AUTH_REDIRECT_URI`, `GOOGLE_REDIRECT_URI`. Owner still supplies `GOOGLE_AUTH_CLIENT_ID/SECRET` and `GOOGLE_CLIENT_ID/SECRET`.
- Java 17, rules tests, and rules/index deploy: results recorded in the tracker and test log.

## 5. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Google OAuth client not created | Google sign-in, Calendar connect, Google-only account deletion unavailable | Graceful messages; everything else testable; owner list |
| Groq free-tier limits | AI busy/unavailable | Mapped `AI_BUSY`/`AI_UNAVAILABLE` copy; 20/day cap; task unchanged |
| Composite indexes still building right after deploy | `FAILED_PRECONDITION` on Today/All Tasks for a few minutes | Deploy indexes before the UI gate; error state with Retry |
| Expo Go only, Metro on PC | App unusable when PC is off | Documented limitation |
| No Firestore backups on Spark | Data loss not recoverable | Accepted; README warning |
| Sample data mixed with real data | Owner confusion | `sample-` IDs, dev-only buttons, Clear removes only sample docs |

## 6. Phase 6 to 8 decisions (2026-12-22)

| # | Gap or question | Decision |
|---|---|---|
| G-19 | Blueprint plans a separate Calendar OAuth client (`GOOGLE_CLIENT_ID/SECRET`). | Calendar falls back to the sign-in client (`GOOGLE_AUTH_CLIENT_ID/SECRET`) when `GOOGLE_CLIENT_ID` is unset. The owner creates one Web client with both redirect URIs and sets two secrets. A separate client still works if set. |
| G-20 | What the app shows before the OAuth client exists. | Worker returns `503 CALENDAR_NOT_CONFIGURED` from connect start; the app maps it to "Google Calendar isn't set up yet." Credentials are checked before config on API-8, so users without creds get the documented `409 CALENDAR_NOT_CONNECTED`. |
| G-21 | API-8 delete with `eventId: null` (sync failed before an event id was stored). | Worker finds events by `syncoreTaskId` and deletes them, so retried inserts never leave orphans (FAIL-13/14). |
| G-22 | Toggle off / delete task after Settings disconnect (no creds, events stay by design). | `CALENDAR_NOT_CONNECTED` on event removal counts as removed; the local change proceeds. Any other failure blocks the local change (INV-5). |
| G-23 | API-9 `deleteCalendar:true` when the refresh token is revoked or creds cannot be decrypted. | The calendar is unreachable, so cleanup deletes the stored creds and returns `calendarDeleted:false`; account deletion continues. Upstream 5xx still returns 502 and keeps creds. |
| G-24 | API-5 checks `error` before state status. | Status is checked first, so a used state can never be flipped to `error` by a replayed `error=` callback. |
| G-25 | When to ask for re-auth before account deletion. | Ask when `metadata.lastSignInTime` is older than 5 minutes. If Firebase still returns `requires-recent-login` at the Auth step, ask again and resume from that step. |
| G-26 | OP-21 profile flag write before Firestore deletion. | Skipped: the profile doc is deleted two steps later, and a failed run leaves Settings to re-check API-7. |
| G-27 | P6-5 "checklist arrival animation". | Not built. The checklist appears on return with the "Checklist saved" toast; no motion means nothing to gate on Reduce Motion. |
| G-28 | Connect polling "foreground only" when `AppState.currentState` is `unknown` at launch. | Polling pauses only in `background`; returning to `active` triggers an immediate check. |
| G-29 | `npm audit --omit=dev`: 12 high in `@expo/cli`, `@expo/config-plugins`, `plist`, `minimatch`. | Accepted: build tooling on the PC, not in the app bundle. The only offered fix downgrades to Expo 52, which breaks SDK 58. Re-check on the next Expo patch. Worker: 0 findings. |
| G-30 | Phase 9 staging Worker and rollback rehearsal on staging. | Follows G-2: one Worker. Rollback commands are documented in README and the release checklist; rehearsal is optional for the owner. |
| G-31 | Wizard custom-answer field label. | Labeled "Type a short answer" (not "Something else") so screen readers do not announce the radio label twice. |
| G-32 | Owner login design (`assets/source/dog-illustration.png`) replaces the SCR-1 layout and copy in the blueprint, and the full-bleed icon artwork replaces the cream adaptive icon background. | The owner design wins. Auth screens use the `authBg` and `brand` tokens; other screens keep the Dog Coat accent. |

## 7. Dog pages (after v0.1)

| # | Gap or question | Decision |
|---|---|---|
| G-33 | Blueprint 1.4 leaves recurring tasks out of v1. | The owner approved repeating care: weekly, monthly, every 3 or 6 months, yearly. Finishing a task creates the next one, counted from the day it was finished. No daily option, so lists stay under the 100-task limit. |
| G-34 | Where dog data lives. | An optional `dog` map on the project document (breed, birthday, notes, up to 200 log entries). Owner-only rules and account deletion already cover it. |
| G-35 | History needs finished tasks, newest first. | New composite index IDX-3 on `tasks`: `projectId`, `status`, `completedAt` descending. Deploy it before release; until then the dog page shows a history error and still lists upcoming care. |
| G-36 | AI privacy line said only title, notes, and answers are sent. | For a dog's task, the dog's name, breed, age, and notes are sent inside `notes`, cut at 1,000 characters. The copy says so. Medical advice stays a non-goal. |

## 8. Native Google sign-in and Home redesign

| # | Gap or question | Decision |
|---|---|---|
| G-37 | Which Calendar scope native sign-in requests. | `calendar.app.created`, the scope the Worker already uses. It is narrower than `calendar.events` and is the one that can create the Syncore calendar. |
| G-38 | Google returns a refresh token only on first consent. | `POST /v1/calendar/connect/native` keeps a stored connection that still works. If it is broken and Google sends no new refresh token, the route returns `409 CALENDAR_RECONNECT_REQUIRED`, and Settings shows Google users a Reconnect button. |
| G-39 | Notes and Reminders chips on Home have no data type of their own. | Notes shows open tasks with notes. Reminders shows open tasks with a due time. Syncore still sends no notifications. |
| G-40 | The Today progress card and the Overdue and Today sections are gone from Home. | Overdue tasks come first in the cards with a red Overdue label. The Schedule header shows the day's completed count, and its items keep the checkbox. |

## 9. Removals and local reminders

| # | Gap or question | Decision |
|---|---|---|
| G-41 | Dog projects (section 7) and Google Calendar sync are no longer wanted. | Both removed. G-34 to G-38 and the blueprint's Calendar sections are historical. Repeating tasks (G-33) and the dog artwork stay. Old `dog`, `calendar`, and `calendarConnected` fields in Firestore are ignored, not deleted. |
| G-42 | What replaces Calendar reminders. | Local notifications on the phone for open tasks with a due date and time, using the task id as the notification id. No push token and no server. |
| G-43 | Android's native date and time dialogs ignore the app theme. | Replaces G-14: in-app sheets (`src/components/PickerSheets.tsx`) with quick chips, a month grid, and hour, minute, and AM/PM columns. |
| G-45 | Home filter chips are gone and a daily progress card is back. | Replaces G-39 and G-40. The card counts tasks due today and rounds down, so 100% means all done. Cards show open tasks only; projects stay in their tab. |
| G-44 | New owner login design (`Syncore log in.html`). | Replaces the G-32 sign-in layout. Google first, email form behind a link, one look for light and dark mode. Register and password reset keep the G-32 style. |
| G-46 | The Repeat pills wrap over several rows. | One field that opens a single-column in-app sheet. A tap selects and closes. |
| G-47 | The app is now named Luca. | Only text people see changed. The slug, `syncore://` scheme, `com.nickhos.syncore` package, `syncore-ai` Worker, Firebase project, and storage keys keep the old name, so sign-in and saved data keep working. |
| G-48 | The app must work without internet, except AI. | Replaces A9, FR-18, and ADR-6. The Firebase JS SDK has no disk cache in React Native, so `src/lib/offlineStore.ts` keeps the account's data in AsyncStorage, marks unsent edits, and sends them on reconnect. Live listeners replace fetch on focus. Sign-out clears the phone copy unless edits are still unsent; those stay until that account signs in again. |
