# SYNCORE PRODUCT BLUEPRINT

**Product:** Syncore
**Version:** 0.1
**Last updated:** 2026-12-21
**Status:** Approved for build
**Repo:** `C:\Projects\syncore`
**Canonical file:** `docs/BLUEPRINT.md`

---

## G. GLOBAL HEADER

### G.1 Project Info

| Field | Value |
|---|---|
| Product name | Syncore |
| Type | Mobile app (iOS + Android via Expo Go) |
| Author | Project owner (solo builder with AI assistance) |
| Version | 0.1 |
| Last updated | 2026-12-21 |
| Status | Approved |
| Budget ceiling | $0 during build and v1; free tiers only; no billing enabled |
| Primary device target | Portrait phones, 360 to 430 pt wide |
| Languages | English only |

### G.2 Assumptions Register

| # | Type | Item | Doc | Impact if wrong |
|---|---|---|---|---|
| A1 | Constraint | Build, hosting, database, AI, and all services must cost $0. No billing is enabled on any account. | Docs 1, 2, 5 | Any paid dependency blocks the build |
| A2 | Constraint | V1 runs through Expo Go. App store publishing, paid EAS plans, and standalone iOS installs are excluded. Optional free Android APK is later work. | Docs 1, 2, 3, 5 | Delivery channel changes and may add cost |
| A3 | Constraint | A fresh Firebase project named `syncore` is used on the Spark plan. The old Firebase project is not reused. | Docs 2, 4, 5 | Data model and auth setup change |
| A4 | Constraint | A fresh Cloudflare Worker project runs on the Workers Free plan with KV and the free `*.workers.dev` hostname. No paid domain. | Docs 2, 4, 5 | Deployment and OAuth redirect URLs change |
| A5 | Constraint | Google sign-in uses the Firebase JS SDK with Expo AuthSession so it works in Expo Go. No native Google Sign-In module. | Docs 2, 3, 5 | Native build is required and the $0 constraint breaks |
| A6 | Assumption | One signed-in person per account, age 13+. No admin, sharing, teams, or assignees. | Docs 1, 2, 4 | Schema, rules, and screens change |
| A7 | Assumption | Google Calendar sync is one-way and per task into a dedicated "Syncore" calendar. The task is the source of truth. | Docs 1, 2, 3, 4 | Two-way sync adds webhooks, polling, and conflict handling |
| A8 | Assumption | Reminders come only from Google Calendar events. V1 has no app push or local notifications. | Docs 1, 2, 3 | Adds notification permissions and scheduling |
| A9 | Assumption | V1 is online-first. Task writes, AI, and Calendar sync require a connection; no offline write queue. | Docs 1, 2, 3 | Adds local persistence and conflict handling |
| A10 | Assumption | AI asks exactly 5 single-select questions per task, with an optional custom answer. It returns 3 to 7 subtasks, sorted High, Medium, Low, with estimates of 5 to 240 minutes. | Docs 1, 2, 3 | AI contract, cost, and UX change |
| A11 | Assumption | The owner supplies the dog illustration at `assets/source/dog-icon.png`. It becomes the app icon and replaces the carabao mascot. | Docs 2, 3, 5 | Icon cannot be produced exactly |
| A12 | Assumption | Scale: 100 users at launch, 1,000 after 12 months. Usage must fit free quotas; quota exhaustion pauses features, never charges. | Docs 1, 2, 4, 5 | Free-tier limits or architecture change |
| A13 | Constraint | Google OAuth consent screen stays in Testing for v1, with the owner's Google account added as a test user. Public verification is not in v1. | Docs 2, 5 | Public Google sign-in or Calendar connect breaks until verified |
| A14 | Assumption | No analytics SDK in v1. Metrics come from automated tests, Worker logs, and manual test runs. | Docs 1, 2, 5 | No live usage funnel unless analytics is added |

### G.3 Glossary

| Term | Meaning |
|---|---|
| Syncore | The product name, app name, and name of the dedicated Google Calendar created by the app |
| Task | A top-level to-do item owned by one user |
| Subtask | A checklist item inside a task, with priority, estimate, and done flag |
| Breakdown | The AI-assisted flow that turns one task into an ordered checklist |
| Question wizard | The full-screen flow that asks exactly 5 quick questions |
| Dog Coat | The confirmed light and dark palette derived from the owner's dog photo |
| Dog mark | The owner's dog illustration, used as app icon, hero mascot, and in-app brand mark |
| Syncore calendar | The secondary Google Calendar created by the Worker for one connected user |
| Expo Go | The free Expo app used to run Syncore on iOS and Android phones during v1 |
| Worker | The Cloudflare Worker AI and Google Calendar proxy at the `*.workers.dev` URL |
| Free-tier budget | $0 spend: Firebase Spark, Cloudflare Workers Free + KV, Groq free tier, Google Calendar API at no charge |
| Online-first | Actions that need the network show an error instead of queueing for later |

---

# DOC 1: PRODUCT REQUIREMENTS DOCUMENT (PRD)

## 1. Overview

### 1.1 Product Summary

Syncore is a personal task manager for iOS and Android. A user can save any task as-is, or ask AI to break a vague task like "review exam" into a short checklist. The app asks five quick questions, then returns 3 to 7 subtasks sorted from highest to lowest priority with time estimates. Syncore also gives the user a Today view, All Tasks, simple Projects, a due-date Calendar, and optional one-way sync of individual tasks to a dedicated Google Calendar.

### 1.2 Problem Statement

- **Current situation:** A user types a broad task such as "review exam" into a to-do list. The task sits there with no starting point.
- **Pain points:** The user does not know which subject or topic to start with, what matters most, or how long each step takes. Generic to-do apps record the task but do not help plan it.
- **Why now:** Five short AI questions remove the planning friction at the moment the task is created. The result stays small, ordered, and editable.

### 1.3 Target Users

| Persona | Description | Main need | Tech comfort |
|---|---|---|---|
| Primary: Solo planner | Student or working adult (13+) who manages personal tasks on a phone | Turn a vague task into a short, ordered checklist quickly | Medium; installs Expo Go and scans a QR code |
| Secondary | None in v1 | N/A: single-user app | N/A |
| Admin | None in v1; no admin panel | N/A: no admin role | N/A |

### 1.4 Scope

**In scope (v1):**

- Email/password and Google sign-in through Firebase Auth, password reset, sign out.
- Task create, edit, delete, complete, and reopen with title, notes, due date, optional due time, priority, and optional project.
- AI offer after saving a new task: "Do you want to cut this task into subtasks?"
- Five-question AI wizard with multiple-choice answers and an optional custom answer.
- AI-generated checklist of 3 to 7 subtasks, sorted High, Medium, Low, each with a time estimate.
- Checklist edit, add, delete, reorder within a priority group, change priority, and tick complete.
- Today dashboard, All Tasks with status filters, simple Projects, and a due-date Calendar.
- Google Calendar connect/disconnect and optional one-way sync of a task to the Syncore calendar.
- Settings: display name, theme, Google Calendar connection, sign out, account deletion.
- Dog Coat palette in light and dark themes; dog illustration as app icon and mascot.
- Expo Go delivery on iOS and Android at $0.

**Out of scope (not in v1):**

- Two-way Google Calendar sync, importing Google Calendar events, or editing events outside Syncore.
- App push notifications, local notifications, or in-app reminder scheduling.
- Offline task writes or an offline queue.
- Search, recurring tasks, tags, attachments, file uploads, comments, or task sharing.
- Teams, assignees, project sharing, activity feeds, or admin tools.
- Time tracking, running timer, meeting scheduling, or meeting blocks.
- AI chat, AI regeneration after a checklist is saved, or AI editing of existing checklists.
- Payments, subscriptions, ads, analytics SDKs, or web app.
- App Store or Google Play publishing, standalone iOS installs, paid EAS builds, and custom domains.

### 1.5 Platform and Tech Context

- **Platform:** Mobile app for iOS and Android, portrait phones, delivered through Expo Go for v1.
- **Stack (chosen by the user in Intake):**
  - App: Expo (React Native + TypeScript), Expo Router, system UI fonts.
  - Auth and data: Firebase Auth + Cloud Firestore (Spark plan), Firebase JS SDK, AsyncStorage for auth persistence.
  - AI proxy and Calendar backend: Cloudflare Worker (TypeScript, Hono) with KV and `*.workers.dev`.
  - AI: Groq Chat Completions via Worker only; model set by `GROQ_MODEL`, default `openai/gpt-oss-20b`.
  - Google: Google sign-in through Expo AuthSession ID-token flow; Google Calendar through Worker-hosted OAuth consent using `https://www.googleapis.com/auth/calendar.app.created`.
- **Stack options rejected:**
  - React Native Firebase and native Google Sign-In: needs a development build; standalone iOS install needs a paid Apple Developer account, breaking $0 and Expo Go delivery.
  - Supabase or a Node API with PostgreSQL: conflicts with the user's chosen Firebase stack and adds another host.
  - Firebase Cloud Functions: requires the Blaze plan with billing enabled, breaking $0.
  - Paid EAS builds, custom domain, and app store release: cost money, breaking $0.
- **Existing code or services:** None. Old Firebase project is not reused. A new Firebase project `syncore` and a new Worker `syncore-ai` are created.
- **Hosting / deployment target:** Firebase project `syncore` (Spark); Cloudflare Worker `syncore-ai` on Workers Free; app runs in Expo Go against the Worker URL.
- **Users at launch:** 100 registered users; 1,000 after 12 months.

### 1.6 Assumptions and Open Questions

Recorded in G.2 (A1 to A14). No open questions remain after PRD approval.

### 1.7 Glossary

Recorded in G.3.

---

## 2. Goals and Objectives

### 2.1 Product Goal

Let a user turn a vague task into a short, prioritized checklist in under three minutes, without leaving the phone or paying for any service.

### 2.2 Objectives

| ID | Objective | Measure | Target |
|---|---|---|---|
| OBJ-1 | Fast breakdown | Time from tapping "Yes, break it down" to saved checklist, measured in 5 manual runs | Median ≤ 60 s, all runs ≤ 180 s |
| OBJ-2 | Valid checklists | Automated Worker tests plus 20 sample tasks | 100% have 5 questions, 3 to 7 subtasks, valid priority and estimate, sorted High to Low |
| OBJ-3 | Reliable task capture | Core flows pass on a physical phone in Expo Go | 100% of P0 acceptance criteria pass; no Critical or High failure open |
| OBJ-4 | Zero spend | Billing state and manual QA checklist | $0 spent; no billing enabled on Firebase, Cloudflare, Google, or Groq |

### 2.3 Non-Goals

- Replace Google Calendar as the user's full calendar client.
- Plan or schedule other people's work.
- Track time spent on tasks.
- Provide mental health, medical, or academic advice beyond task planning.
- Guarantee AI output correctness; the user can edit every checklist item.

### 2.4 Priorities

1. Core breakdown flow works reliably and fast.
2. User data stays private and owned by the user.
3. App stays inside free tiers at $0.
4. Clear, calm UI in the Dog Coat palette on light and dark themes.
5. Extra features wait for v2.

---

## 3. Requirements

### 3.1 User Stories

#### Epic A: Authentication

**US-1 (P0):** As a solo planner, I want to create an account or sign in with email and password or Google, so that my tasks are private to me.
- **Acceptance criteria:**
  - [ ] Given a new user, when they register with name, valid email, and password of at least 8 characters, then an account is created, a `users/{uid}` profile is written, and Today opens.
  - [ ] Given a registered user, when they enter the correct email and password, then Today opens; wrong credentials show an inline error without saying whether the email exists.
  - [ ] Given a user who forgot a password, when they submit their email, then the same neutral success message appears whether or not the account exists.
  - [ ] Given a user taps "Continue with Google" and completes consent, then they sign in with Firebase and land on Today.
  - [ ] Given a Google account already registered with email/password, when they tap "Continue with Google", then the app asks them to sign in with their password instead.
  - [ ] Given a signed-in user, when they tap "Sign out", then the session ends and Sign in opens.
- **Edge cases:** cancelled Google consent returns to Sign in with no error; blank or malformed fields show inline errors; double-tap submit is disabled while pending; app reopen restores the session from AsyncStorage; offline sign-in shows a network error.

**US-2 (P0):** As a solo planner, I want to create, edit, complete, reopen, and delete tasks, so that Syncore holds my real to-do list.
- **Acceptance criteria:**
  - [ ] Given a valid title of 1 to 120 characters, when I save a task, then it is stored with priority, optional notes, due date, due time, project, and empty subtasks.
  - [ ] Given no due date, when I set a due time, then the time field is disabled and the form explains that a due date is needed.
  - [ ] Given a task with no subtasks, when I tick its checkbox, then status becomes Done; ticking again returns it to To do.
  - [ ] Given a task with subtasks, when I tick the task checkbox, then all subtasks become done; when all are already done, ticking reopens all.
  - [ ] Given a task I own, when I delete it after confirming, then it disappears from Firestore and from lists; if it is synced to Calendar, its event is removed first.
  - [ ] Given a task with a project, when I delete its project, then the task remains in All Tasks with no project.
- **Edge cases:** past due dates are allowed and shown as Overdue when not done; empty title blocked; notes over 1,000 characters blocked; duplicate Save taps blocked; delete of a synced task fails safely if Google Calendar delete fails.

**US-3 (P0):** As a solo planner, I want to choose whether AI breaks down my task, so that simple tasks stay unchanged when I do not need help.
- **Acceptance criteria:**
  - [ ] Given I just saved a new task, when Task Detail opens, then a bottom sheet asks "Do you want to cut this task into subtasks?"
  - [ ] Given I tap "No, keep it as is", then the sheet closes, no AI request is sent, and the task stays exactly as saved.
  - [ ] Given a task has no subtasks, when I open its detail later, then "Break down with AI" is available and opens the same offer.
  - [ ] Given a task already has subtasks, then the AI offer and "Break down with AI" are not shown.
- **Edge cases:** closing the sheet with the backdrop counts as No; the offer is not shown again automatically after dismissal; tasks with only notes still qualify.

**US-4 (P0):** As a solo planner, I want to answer five quick questions, so that the AI understands enough to split my task without a long chat.
- **Acceptance criteria:**
  - [ ] Given I tap "Yes, break it down", then the Worker returns exactly 5 questions, each with 2 to 4 options and a custom-answer choice, and Question 1 of 5 opens.
  - [ ] Given a single-select question, when I tap an option, then it is marked selected and the wizard advances after 250 ms, except on Question 5 where "Build my checklist" appears.
  - [ ] Given I choose "Something else", then a text field of up to 120 characters appears and Next is enabled only when it is non-blank.
  - [ ] Given I go Back, then my earlier answers stay selected; I cannot advance without an answer.
  - [ ] Given I close the wizard after answering at least one question, then a confirmation asks whether to stop; stopping saves no subtasks and leaves the task as it was.
  - [ ] Given I answer all 5, then the answers are sent for breakdown and loading shows a skeleton with "Building your checklist..."
- **Edge cases:** question request fails or times out, showing Retry and "Back to task"; closing during loading aborts the request; double-tapping Build is blocked; the 3-minute target is a UX goal, not a visible countdown.

**US-5 (P0):** As a solo planner, I want an editable checklist sorted by priority, so that I know exactly what to do first.
- **Acceptance criteria:**
  - [ ] Given five valid answers, when the breakdown succeeds, then the task gets 3 to 7 subtasks, each with title, priority, estimate 5 to 240 minutes, and `isDone=false`.
  - [ ] Given the generated list, then it is ordered High, then Medium, then Low, and saved to the task in one Firestore update.
  - [ ] Given a checklist, when I tick a subtask, then task status becomes In progress or Done automatically and progress counts update.
  - [ ] Given a checklist grouped by priority, I can edit title, priority, or estimate, add a subtask (default 15 minutes), delete a subtask, and move an item up or down only inside its priority group.
  - [ ] Given I change a subtask's priority, then it moves to the end of that priority group and the list stays sorted High to Low.
  - [ ] Given the breakdown request fails, invalid output arrives, or the save fails, then the task keeps its original state and no partial checklist is saved.
- **Edge cases:** empty AI title rejected; estimates outside 5 to 480 minutes rejected on edit; maximum 30 subtasks per task; deleting all subtasks returns the task to To do unless its checkbox is ticked; completing the last subtask sets `completedAt`.

**US-6 (P0):** As a solo planner, I want a Today dashboard, so that I see what needs attention now.
- **Acceptance criteria:**
  - [ ] Given tasks due today, then Today shows a greeting, today's date, a summary card with completed count over total, and a progress bar.
  - [ ] Given incomplete tasks due before today, then an Overdue section lists them above Today's tasks with an Overdue label.
  - [ ] Given no tasks due today or overdue, then an empty state offers "Add a task".
  - [ ] Given I tap "See all" or "All tasks", then All Tasks opens; tapping a task opens Task Detail.
  - [ ] Given loading, then skeleton cards show; given a load error, then an error message and Retry show.
- **Edge cases:** tasks completed today remain counted in the summary but move out of the to-do feel; tasks with no due date never appear on Today; summary for zero tasks reads "0 of 0 complete" only inside the empty state copy, not as a broken bar.

**US-7 (P0):** As a solo planner, I want All Tasks with status filters, so that I can find any task quickly without search.
- **Acceptance criteria:**
  - [ ] Given I open All Tasks, then up to 100 tasks load ordered by due date ascending, with undated tasks last and then by priority High to Low.
  - [ ] Given filter chips All, To do, In progress, Done, when I choose one, then only matching tasks show and the chip is marked selected by more than color.
  - [ ] Given a filter with no matches, then its own empty state explains what to do.
- **Edge cases:** tasks with only one subtask done are In progress; more than 100 tasks show a note to finish or delete tasks (pagination is out of v1); error and loading states match Today.

**US-8 (P0):** As a solo planner, I want simple projects, so that related tasks can be grouped.
- **Acceptance criteria:**
  - [ ] Given I create a project with a name of 1 to 60 characters, then it appears in the Projects grid with task count, done count, and progress.
  - [ ] Given a project, when I open it, then its tasks list and I can add a task with that project preselected.
  - [ ] Given I rename or delete a project, then the change is saved; delete asks for confirmation and keeps all tasks, setting their `projectId` to null.
  - [ ] Given no projects, then an empty state offers "New project".
- **Edge cases:** duplicate project names are allowed; deleting a project with tasks updates tasks in batches; failed batch retry is safe because it is idempotent; project tints are decorative and derived from the project ID.

**US-9 (P0):** As a solo planner, I want a due-date calendar, so that I can see tasks across the month.
- **Acceptance criteria:**
  - [ ] Given the Calendar tab, then a month grid shows the current month, weekday labels, and a dot on each day that has at least one task.
  - [ ] Given I select a day, then the agenda below groups its tasks: timed tasks in time order on a time rail, undated-time tasks under Anytime.
  - [ ] Given the selected day has no tasks, then "No tasks due this day" appears with an "Add task" action that opens New Task with that date filled.
  - [ ] Given I change month, then that month's tasks load; "Today" returns to the current month and date.
- **Edge cases:** tasks due outside the visible month are not fetched; month boundaries and year rollover use local date strings; tapping a task opens Task Detail.

**US-10 (P0):** As a solo planner, I want to connect Google Calendar and sync chosen tasks, so that due tasks appear in my Google Calendar with reminders.
- **Acceptance criteria:**
  - [ ] Given I am not connected, when I tap "Connect Google Calendar" and finish Google consent, then the app polls the Worker, shows connected with the Google email, and stores a dedicated "Syncore" calendar.
  - [ ] Given a task with a due date, when I turn on "Add to Google Calendar", then the Worker creates or reuses one event in the Syncore calendar and the task stores `eventId`, `calendarId`, status `pending` then `synced`.
  - [ ] Given a synced task changes title, notes, due date, or due time, then the same event is updated; completion-only and subtask-only changes do not call Google.
  - [ ] Given a task has no dueTime, then the event is all-day; with a dueTime, then it lasts 30 minutes; reminders use Google Calendar defaults.
  - [ ] Given I turn sync off, clear the due date, or delete the task, then the event is deleted first; if Google fails, the local change is not applied and a retry is offered.
  - [ ] Given I disconnect Calendar, then the Worker revokes the token and deletes stored credentials; existing events stay in Google Calendar.
- **Edge cases:** toggle disabled with "Add a due date first" when no due date; not connected prompts connect and then continues; Google 404 on delete counts as success; missing event on update is recreated once via `syncoreTaskId` lookup; `invalid_grant` returns reconnect-required and the app marks Calendar disconnected; two-way edits are ignored by design.

**US-11 (P0):** As a solo planner, I want settings for my profile, theme, connections, and account deletion, so that I control my data and appearance.
- **Acceptance criteria:**
  - [ ] Given Settings, when I edit display name to 1 to 80 characters, then it updates in Firebase Auth and `users/{uid}`.
  - [ ] Given Theme, when I choose System, Light, or Dark, then the whole app updates immediately and the choice survives restart.
  - [ ] Given Google Calendar, then I see connected email or Not connected, with Connect or Disconnect and the one-way sync explanation.
  - [ ] Given Delete account, when I confirm and re-authenticate if required, then the Worker deletes the Syncore calendar, revokes the token, and removes KV data before Firestore documents and the Auth user are deleted.
  - [ ] Given the Worker cleanup fails, then the account is not deleted and a Retry  message shows.
- **Edge cases:** delete account requires recent login, so password or Google re-auth is requested; cancel re-auth deletes nothing; sign out does not delete data; disconnect does not delete the account.

#### Epic B: Cross-Cutting

**US-12 (P0):** As a solo planner, I want Syncore to be free to run and honest about limits, so that no action ever creates a bill.
- **Acceptance criteria:**
  - [ ] Given any configuration file, then no paid service, paid plan, custom domain, or billing-enabled feature is required.
  - [ ] Given a free-tier quota is exhausted, then the affected feature shows a clear retry or quota message and never prompts an upgrade charge.
- **Edge cases:** KV rate-limit writes fail open with a log; Groq 429 shows a short-break message; Google Calendar unavailable leaves the task saved.

### 3.2 Functional Requirements

| ID | Requirement | Priority | Related stories |
|---|---|---|---|
| FR-1 | Users can register, sign in, reset password, and sign out with email/password. | P0 | US-1 |
| FR-2 | Users can sign in with Google in Expo Go using profile and email only. | P0 | US-1 |
| FR-3 | Users can create, read, update, and delete their own tasks with title, notes, due date, due time, priority, and project. | P0 | US-2, US-7 |
| FR-4 | Task status is `todo`, `in_progress`, or `done` and is recomputed from subtasks and completion rules. | P0 | US-2, US-5 |
| FR-5 | After a new task is saved, show the AI offer; No makes no AI call and leaves the task unchanged. | P0 | US-3 |
| FR-6 | Yes opens a 5-question single-select wizard with optional custom answer, Back, close confirm, and loading/error states. | P0 | US-4 |
| FR-7 | The Worker returns 3 to 7 validated subtasks with priority and estimate, sorted High to Low, saved in one task update. | P0 | US-5 |
| FR-8 | Users can edit, add, delete, reorder within priority, change priority, and tick subtasks; maximum 30 per task. | P0 | US-5 |
| FR-9 | Today shows greeting, date, summary card, overdue section, today's tasks, and empty/loading/error states. | P0 | US-6 |
| FR-10 | All Tasks lists tasks sorted by due date and filters by All, To do, In progress, Done. | P0 | US-7 |
| FR-11 | Projects support create, rename, delete, grid view, detail, and task assignment. | P0 | US-8 |
| FR-12 | Calendar shows a month grid with task dots and a selected-day agenda with a time rail. | P0 | US-9 |
| FR-13 | Users can connect and disconnect Google Calendar through the Worker OAuth flow. | P0 | US-10 |
| FR-14 | Each task can sync one-way to one event in the Syncore calendar, with pending, synced, and error states. | P0 | US-10 |
| FR-15 | Settings contains profile name, theme, Google Calendar connection, sign out, and account deletion. | P0 | US-11 |
| FR-16 | The Worker verifies Firebase ID tokens, validates every input and AI output, rate-limits abuse, and keeps all secrets server-side. | P0 | US-4, US-5, US-10, US-12 |
| FR-17 | The app uses the Dog Coat tokens, supports light and dark themes, and uses the dog illustration as icon and mascot. | P0 | US-6, US-11 |
| FR-18 | Online-first actions fail with a clear message when offline; no write queue is attempted. | P0 | US-2, US-4, US-10 |
| FR-19 | No app push or local reminders exist; reminder behavior belongs to Google Calendar events. | P0 | US-10 |
| FR-20 | Delete account removes Google credentials and calendar first, then Firestore data and the Auth user. | P0 | US-11 |

### 3.3 Non-Functional Requirements

| ID | Category | Requirement | Target |
|---|---|---|---|
| NFR-1 | Performance | AI calls, screen data load, and interaction feedback | AI p95 ≤ 10 s end to end; Firestore screen load ≤ 2 s on 4G; tap feedback ≤ 100 ms |
| NFR-2 | Security | Auth, ownership, secrets, token protection | Firestore rules owner-only; Worker rejects invalid Firebase tokens; no secret or Google token reaches the app; tokens encrypted at rest; body limit 16 KB |
| NFR-3 | Reliability | Task writes are independent of AI and Calendar failures | Task save succeeds even if AI or Calendar fails; Calendar event sync is idempotent via `syncoreTaskId`; no partial checklist saves |
| NFR-4 | Scalability | Fit 100 launch users and 1,000 after a year | Lean Firestore queries (Q-1a to Q-7); AI cap 20 breakdowns/user/day; no global snapshot listeners |
| NFR-5 | Accessibility | Usable with screen readers and large text | 44 x 44 pt targets; 4.5:1 body text and 3:1 UI borders; labels on every control; dynamic text works to 200% on core screens |
| NFR-6 | Compatibility | Supported devices for Expo Go | Latest stable Expo SDK; iOS 16+ and Android 10+ phones; portrait 360 to 430 pt; no tablet layout in v1 |
| NFR-7 | Privacy | Data use is clear and deletion works | Task text and answers go to Groq only after Yes; consent copy before wizard; no analytics SDK; account deletion removes app data and stored Google tokens |
| NFR-8 | Maintainability | Code quality and tests | TypeScript strict; ESLint and Prettier pass; Worker endpoint tests and core pure-logic tests pass; changes traced to IDs |
| NFR-9 | Cost | Zero spend | $0 spent; no billing enabled; only Firebase Spark, Workers Free, KV free tier, Groq free tier, Google Calendar API at no charge |
| NFR-10 | Localization | English only; respect device date formats | `dueDate` stored as `YYYY-MM-DD`, `dueTime` as 24-hour `HH:mm`; displayed in device locale |

### 3.4 Data Requirements

**Entities:**

| Entity | Key fields | Relationships |
|---|---|---|
| User | uid, displayName, email, calendarConnected, calendarEmail, createdAt, updatedAt | Has many projects and tasks; owns all data by uid |
| Project | id, name, createdAt, updatedAt | Belongs to one user; has many tasks via `projectId` |
| Task | id, title, notes, dueDate, dueTime, priority, projectId, subtasks, status, completedAt, calendar, createdAt, updatedAt | Belongs to one user; optional project; embeds 0 to 30 subtasks |
| Subtask (embedded) | id, title, priority, estimateMinutes, isDone | Lives inside one task; no separate collection |
| Worker KV: Google token | encrypted refresh token, calendarId, calendarEmail, timeZone, scopes, connectedAt | Keyed by Firebase uid; never readable by client |
| Worker KV: OAuth state | uid, status, createdAt, TTL 600 s | Single-use, keyed by random state |
| Worker KV: rate counters | count, expiresAt | Keyed by uid and window |

- **Data sources:** user input; AI questions and breakdown from Groq through the Worker; Google OAuth tokens from Google; Firestore profile and tasks.
- **Data retention and deletion rules:** account data stays until account deletion. Delete account deletes the Syncore calendar and events, revokes Google token, removes KV token and state keys, deletes Firestore user/projects/tasks, and deletes the Firebase Auth user. Disconnect keeps existing Google events and removes only the connection and stored token.
- **Sensitive data:** task titles, notes, answers, email, and Google refresh tokens. Tasks and answers go to Groq only when the user taps Yes. Tokens are stored encrypted in KV and never sent to the app. No passwords or payment data are stored by Syncore.

### 3.5 Integrations and APIs

| Service | Purpose | Required? | Notes |
|---|---|---|---|
| Firebase Auth | Email/password and Google sign-in; ID tokens | Yes | Spark plan, free |
| Google Identity (Expo AuthSession) | Google ID token for Firebase sign-in | Yes | Only `openid email profile`; Expo Go proxy redirect |
| Firestore | User profile, projects, tasks | Yes | Spark plan, owner-only rules |
| Cloudflare Worker + KV | AI proxy, Google OAuth broker, token vault, rate limits | Yes | Free plan; `*.workers.dev` |
| Groq API | Generate 5 questions and checklist | Yes | Worker only; free-tier model; `GROQ_MODEL` |
| Google Calendar API | Create Syncore calendar and sync events | Yes | `calendar.app.created` scope; separate consent at connect |
| Google OAuth token endpoint | Exchange code, refresh access token, revoke token | Yes | Worker only; client secret in Worker secret |
| Analytics, payments, email service, push service | N/A: out of scope | No | No accounts, no SDKs |

### 3.6 Constraints and Dependencies

- **Technical constraints:** Expo Go compatible, so no custom native modules; Firebase JS SDK; Worker-hosted Google Calendar OAuth; `workers.dev`; Spark plan only; no Cloud Functions; online-first.
- **Budget / time constraints:** $0; no deadline; solo builder. Time is bounded by AI-assisted phases, not a launch date.
- **Dependencies:** owner provides the dog illustration file and creates the Firebase project, Cloudflare Worker, Google OAuth client, and Groq API key using the README steps; owner's Google account is added as OAuth test user.
- **External limits:** Firebase Spark daily Firestore quotas; Workers Free 100,000 requests/day and 10 ms CPU/invocation; KV free read/write limits; Groq free-tier rate limits; Google OAuth testing-mode user cap. Hitting a limit pauses features and never charges.

### 3.7 Build Order

1. **Foundation:** repo, Expo Go app shell, Worker shell, theme tokens, lint/test setup, README, env examples, dog assets.
2. **Data layer:** Firestore rules/indexes, pure task rules, task/project/user services, rules tests.
3. **Auth:** email/password, Google via Expo AuthSession, auth gate, profile and sign out.
4. **Worker AI:** Firebase token verification, Groq questions and breakdown endpoints, validation, rate limits, tests.
5. **Task core UI:** Today, All Tasks, New/Edit, Task Detail, Projects, Calendar.
6. **AI flow UI:** offer sheet, question wizard, checklist result, checklist editing.
7. **Google Calendar:** Worker OAuth, connect status polling, sync/delete endpoints, task toggle, Settings disconnect/cleanup.
8. **Hardening and test pass:** accessibility, error/empty states, security review, full tests, manual Expo Go script, failure register closure.
9. **Deployment:** Firebase production setup, Worker deploy, env wiring, Expo Go smoke test, release notes.

---

## 4. User Experience

### 4.1 UX Principles

- **One clear next step.** Each screen has one primary action; the center Add button is always available.
- **Quick answers beat typing.** Questions are tap-first; typing is optional.
- **No surprise AI work.** AI runs only after Yes; No leaves the task untouched.
- **The user can always edit.** AI creates a draft checklist; every field is editable.
- **Calm and warm.** Plenty of spacing, soft cream surfaces, one caramel accent, dog brand mark.
- **Failure is safe.** Failed AI or Calendar work never discards the original task.

### 4.2 Information Architecture

```
Launch gate
├── Sign in (SCR-1)
│   ├── Create account (SCR-2)
│   └── Forgot password (SCR-3)
└── Main tabs
    ├── Today (SCR-4)
    │   ├── All Tasks (SCR-5)
    │   └── Task Detail (SCR-8)
    │       ├── AI Offer (SCR-9)
    │       ├── AI Wizard (SCR-10)
    │       └── Edit Task (SCR-7)
    ├── Calendar (SCR-14)
    ├── Add (center button) -> New Task (SCR-6)
    ├── Projects (SCR-11) -> Project Detail (SCR-12) -> Project Editor (SCR-13)
    └── Settings (SCR-15) -> Calendar Connect (SCR-16), Delete Account (SCR-17)
```

**Navigation:** custom bottom tab bar with five slots: Today, Calendar, Add, Projects, Settings. Add is a raised accent circle that opens New Task as a modal. All Tasks, Task Detail, Project Detail, and editors are pushed on the root stack. AI Offer is a bottom sheet; AI Wizard is a full-screen modal. Full map in Doc 3 Part A.

### 4.3 Key User Flows

**Flow 1: Register or sign in**
1. Launch gate checks the stored Firebase session; signed out opens Sign in.
2. User registers with email/password or continues with Google.
3. Valid input creates or signs in the account and ensures `users/{uid}` exists.
4. Today opens; empty state offers Add a task.
- **Success:** user reaches Today. **Failure paths:** inline validation, wrong credentials, cancelled Google, account-exists-with-different-credential, offline, double-tap disabled.

**Flow 2: Create a task and answer the AI offer**
1. User taps center Add, enters title and optional fields, saves.
2. Task Detail opens and the AI Offer sheet appears.
3. No closes the sheet with zero AI calls; task stays as typed.
4. Yes opens the Question Wizard (Flow 3).
- **Success:** task saved; user either keeps it simple or completes a checklist. **Failure paths:** validation blocks save; offer does not appear for tasks with subtasks.

**Flow 3: Five-question breakdown**
1. Wizard requests 5 questions from the Worker; skeleton shows.
2. User answers each single-select question; optional custom answer appears for "Something else".
3. Back keeps answers; close asks to stop when answers exist.
4. On Question 5, Build my checklist submits the 5 answers; loading state shows.
5. Worker returns 3 to 7 subtasks sorted High to Low; app saves them to the task atomically.
6. Task Detail opens with a toast "Checklist saved".
- **Success:** checklist exists and is editable. **Failure paths:** question fetch failure shows Retry or Back to task; breakdown failure keeps task unchanged with Retry; closing aborts and saves nothing; save failure offers Retry save with the generated list still in memory.

**Flow 4: Work the checklist**
1. User ticks a subtask; task status and progress update.
2. User edits, adds, deletes, changes priority, or moves a subtask within its group.
3. Result stays sorted High, Medium, Low.
- **Success:** task reaches Done when all subtasks are done. **Failure paths:** Firestore error reverts the optimistic change and shows a toast; limits block the 31st subtask.

**Flow 5: Connect Google Calendar and sync a task**
1. User taps Connect in Settings or on a task.
2. Worker returns a Google consent URL; app opens the system browser and polls.
3. User approves; Worker creates the Syncore calendar, stores the encrypted refresh token, and shows a success page.
4. App polling sees connected, updates Settings/profile, and returns to the task or Settings.
5. User turns on "Add to Google Calendar" on a task with a due date.
6. Task saves with status pending; Worker upserts the event; task stores `eventId`, `calendarId`, and status synced.
- **Success:** event visible in the Syncore calendar with Google reminders. **Failure paths:** consent denied/expired shows try again; no due date disables the toggle; Google failure marks sync error with Retry; auth failure asks reconnect; delete/turn-off failure blocks local change.

**Flow 6: Calendar browse and add from date**
1. Calendar opens on the current month and today's tasks load.
2. User selects a day; agenda shows timed tasks on a rail and Anytime tasks.
3. Empty day offers Add task with the selected date prefilled.
- **Success:** task appears under its due date. **Failure paths:** month load error shows Retry; no tasks shows the empty message.

**Flow 7: Projects**
1. Projects tab shows a 2-column grid or empty state.
2. User creates, renames, or deletes a project; deletes keep tasks and set `projectId=null`.
3. Project Detail lists its tasks and adds tasks preselected to the project.
- **Success:** project progress reflects its tasks. **Failure paths:** failed batch delete can be retried safely; empty project shows "Add a task".

**Flow 8: Delete account**
1. Settings > Delete account explains exactly what is removed.
2. Re-auth is requested if Firebase requires recent login.
3. Worker deletes the Syncore calendar, revokes Google token, and removes KV entries.
4. Firestore user, projects, and tasks are deleted in batches; the Auth user is deleted.
5. App returns to Sign in.
- **Success:** no Syncore data or Google credential remains. **Failure paths:** Worker cleanup failure stops deletion with Retry; Firestore failure stops before Auth delete so the user can retry; cancelled re-auth deletes nothing.

### 4.4 Screen Specifications

All 17 screens are specified in Doc 3 Part A, Section 6 (SCR-1 to SCR-17), with elements, states, validation, and related IDs. This PRD section only sets the required coverage: every screen has loading, empty where relevant, error, success, pending, and disabled states; every tappable control is at least 44 x 44 pt and carries an accessibility label.

### 4.5 Visual and Interaction Guidelines

- **Style / mood:** warm, calm, softly playful; rounded cards; soft cream surfaces; dog brand mark; single caramel accent per theme.
- **Colors:** Dog Coat tokens in Doc 3 Part B Section 2 (light primary, dark full variant); all components use tokens only.
- **Typography:** system UI fonts (SF Pro on iOS, Roboto on Android); scale in Doc 3 Part B Section 3; no downloaded fonts.
- **Spacing and layout:** 4/8/12/16/20/24/32/48 scale; 20 pt screen padding; 16 pt card radius; 24 pt sheet radius; 44 pt minimum targets.
- **Components:** bottom tab bar with raised Add, task cards, priority pills, progress bars, sheets, dialogs, inputs, skeletons, empty/error states; list in Doc 3 Part B Section 6.
- **Motion:** 150 to 200 ms fades and small translations; no looping decoration; respects Reduce Motion.
- **Dark mode:** yes, full dark token set; default follows system, manual override in Settings.
- **References:** approved merge of dark task dashboard/detail (Image 1 reference) and light schedule/project cards (Image 2 reference); carabao mascot replaced by the owner's dog illustration (Image 3 reference). No mint, pink, blue, or purple from references.

### 4.6 Content and Copy

- **Tone of voice:** plain, direct, friendly; short sentences; no jargon; no guilt or streak pressure.
- **Key messages:** "Small steps, sorted."; "Five quick questions. About two minutes."; "Your task stays as it is."; "Synced to Google Calendar."
- **Languages supported:** English only.

### 4.7 Accessibility and Responsiveness

- 44 x 44 pt minimum touch targets; 8 pt minimum gap between tappable items.
- Body text contrast at least 4.5:1; controls and strong borders at least 3:1; state never shown by color alone (check icons, labels, underline, or dot plus count).
- Screen reader labels for icons, checkboxes, toggles, and progress; hints for disabled controls.
- Dynamic text up to 200% on core screens; cards wrap, no clipped titles; verify with largest system font.
- Test widths: 360, 390, 430 pt; portrait only; no horizontal page scroll.
- Reduce Motion respected; focus order follows visual order; error messages are announced and placed next to the field.

---

## 5. Success Metrics

### 5.1 North Star Metric

Number of tasks per week that receive a saved AI checklist and have at least one subtask completed.

### 5.2 Metrics Table

| ID | Metric | Definition | Baseline | Target | How measured | Timeframe |
|---|---|---|---|---|---|---|
| M-1 | Activation | New users who save a first task and complete a first breakdown in their first session | n/a | ≥ 60% of 5 test users | Manual test log | V1 test week |
| M-2 | AI flow completion | Started wizards that save a checklist | n/a | ≥ 80% | Manual test log plus Worker request counts | V1 test week |
| M-3 | Checklist validity | Generated checklists with 5 questions, 3 to 7 sorted subtasks, valid estimates | n/a | 100% | Automated tests plus 20 sample tasks | Every release |
| M-4 | Breakdown speed | Time from Yes to saved checklist | n/a | Median ≤ 60 s; all ≤ 180 s | 5 timed manual runs | Release gate |
| M-5 | AI latency | Worker response time for questions and breakdown | n/a | p95 ≤ 10 s | Worker timing logs | Every release |
| M-6 | Calendar sync | Sync attempts ending synced or cleanly deleted | n/a | ≥ 95% in test script | Manual tests plus Worker logs | Release gate |
| M-7 | Reliability | P0 test cases passing; Critical/High failures open | n/a | 100% pass; 0 open | Test report | Release gate |
| M-8 | Spend | Money spent on build, services, and hosting | $0 | $0 | Billing dashboards and receipts check | Weekly and release |

### 5.3 Launch Criteria (Definition of Done for v1)

- [ ] All P0 user stories pass their acceptance criteria in Doc 3 manual script on a physical phone in Expo Go.
- [ ] Automated tests pass: app unit/component, Worker tests, Firestore rules tests.
- [ ] No Critical or High failure open; every Critical/High has a passing test.
- [ ] Dog icon, both themes, both themes' contrast checks, and accessibility checklist pass.
- [ ] Worker deployed at its `workers.dev` URL, Firebase rules and indexes deployed, `.env.example` and README complete.
- [ ] Expo Go smoke test passes against deployed Worker and Firebase project.
- [ ] $0 spent; no billing enabled on any account.
- [ ] Known limitations documented: Expo Go/Metro dependency, no app store release, no managed Firestore backups, free-tier quotas, Google OAuth testing mode.

### 5.4 Measurement Plan

- **Tracking:** Worker structured logs count endpoint, uid hash, status, duration, error code, and AI call count; no task content, answers, tokens, or emails in logs.
- **Tools:** Cloudflare dashboard analytics, Firebase console usage, Groq console usage, manual test log in the repo (`docs/test-log.md`, created during Phase 8; not part of v1 runtime).
- **Review cadence:** weekly by owner; before each release gate.

### 5.5 Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Google OAuth testing mode blocks public users or verification is delayed | High | Medium | V1 is for owner's test account; README lists test-user step; public launch waits for verification |
| Expo Go needs the Metro server on the PC | High | Medium | Document "start app" steps; optional Android APK later; iOS standalone excluded under $0 |
| Free-tier quota hit (Firestore reads, KV writes, Groq RPD, Workers requests) | Medium | High | Lean queries, 20 AI breakdowns/user/day, fail-open KV limits, usage checks, no billing |
| Groq model ID changes or is removed | Medium | Medium | Model is `GROQ_MODEL` env; verify at Phase 1; one-line change and redeploy |
| AI output invalid or low quality | Medium | Medium | Strict Worker validation, one retry, user edits every item, task unchanged on failure |
| Shared device session exposure (no web) | Low | Medium | Firebase session persists in AsyncStorage; sign-out clears session; no web client or shared-link tokens; see SEC-2 and SEC-9 |
| Google token revoked or scope denied | Medium | Medium | `invalid_grant` maps to reconnect-required; UI prompts reconnect; local tasks unaffected |
| Timezone or date boundary bugs | Medium | Medium | Store date strings; unit tests around month/year/today boundaries |
| No managed Firestore backups on Spark | Low | High | Accepted $0 risk; v1 data is personal tasks; export is out of scope; warn owner in README |
| Expo SDK upgrade breaks Expo Go compatibility | Medium | High | Pin SDK in Phase 1; upgrade only in a dedicated task with full retest |
| App icon source file missing from repo | Low | Low | Phase 1 gate checks `assets/source/dog-icon.png` before icon generation |

---

# DOC 2: TECHNICAL REQUIREMENTS DOCUMENT (TRD)

## 1. Technical Overview

### 1.1 Summary

Syncore is a three-tier serverless system. The Expo Go client reads and writes user-owned task data directly in Firestore, authenticates with Firebase Auth, and sends AI and Google Calendar requests only to a Cloudflare Worker. The Worker verifies Firebase ID tokens, validates all input and AI output, holds the Groq key, performs Google OAuth code exchange, encrypts Google refresh tokens in KV, and calls Groq and Google Calendar. No paid backend, native build, or billing-enabled service is used.

### 1.2 Technical Goals

| ID | Goal | Source | Measurable target |
|---|---|---|---|
| TR-1 | Fast breakdown responses | NFR-1 | Worker AI p95 ≤ 10 s; app request timeout 20 s; loading feedback under 100 ms |
| TR-2 | Owner-only data access | NFR-2 | Firestore rules tests prove cross-user reads and writes fail; Worker rejects invalid tokens |
| TR-3 | Secret and token protection | NFR-2 | Google refresh token stored encrypted in KV; no secret in app bundle, repo, responses, or logs |
| TR-4 | Safe failures | NFR-3 | AI or Calendar failure never deletes or corrupts task data; Calendar upsert idempotent by `syncoreTaskId` |
| TR-5 | Free-tier fit | NFR-4, NFR-9 | No billing APIs or paid plans; lean queries Q-1a to Q-7; AI cap 20 breakdowns/user/day |
| TR-6 | Expo Go compatibility | A2, A5 | App runs in Expo Go with no custom native module; Google login and Calendar consent work without a dev build |
| TR-7 | Maintainable TypeScript | NFR-8 | Strict TypeScript, lint, typecheck, unit/component/Worker/rules tests pass in one command per package |
| TR-8 | Valid AI output | FR-6, FR-7 | 100% of saved checklists match the Worker schema: 5 questions, 3 to 7 sorted subtasks, estimates 5 to 240 |

### 1.3 Scope

- **Technically in scope (v1):** Expo Go app, Firebase Auth and Firestore, Worker AI endpoints, Worker Google OAuth and Calendar sync endpoints, KV token/state/rate-limit storage, Firestore rules and indexes, tests, local setup, free-tier deployment.
- **Technically out of scope (v1):** native modules, development builds, EAS paid plans, store publishing, custom domain, Cloud Functions, push/local notifications, offline persistence, analytics, search indexing, two-way Calendar sync, background jobs, file storage, admin roles.

### 1.4 Assumptions, Constraints, and Open Questions

Recorded in G.2 (A1 to A14). No open questions.

### 1.5 Glossary

Recorded in G.3.

---

## 2. Architecture and Stack

### 2.1 Architecture Style

Client-server with a thin serverless backend-for-frontend (BFF). The Expo Go client owns UI, local session persistence, Firestore reads/writes, and orchestration. Firestore rules enforce ownership directly. The Cloudflare Worker is the only holder of third-party secrets and the only caller of Groq and Google OAuth/Calendar token endpoints. This avoids Firebase Cloud Functions (Blaze-only) and native modules (Expo Go-hostile), which keeps the build $0 and runnable on Windows plus a phone.

### 2.2 System Diagram

```
+----------------------------------+
| Expo Go app (iOS / Android)      |
| Expo Router + TypeScript         |
| AuthSession, Firebase JS SDK     |
+------+-----------+-------+-------+
       |           |       |
       | ID token  |       | HTTPS JSON + Firebase ID token
       v           v       v
+-------------+ +-----------------------------+
| Firebase    | | Cloudflare Worker (syncore) |
| Auth        | | Hono + Zod + jose           |
| (Spark)     | | - /v1/ai/*                  |
+-------------+ | - /v1/calendar/*            |
       |        | - /oauth/google/callback    |
       |        +---+----------+----------+---+
       |            |          |          |
       v            v          v          v
+-------------+  +------+  +--------+  +-----------------+
| Firestore   |  | KV   |  | Groq   |  | Google OAuth +  |
| users/...   |  | creds|  | API    |  | Calendar API    |
| tasks,      |  | state|  | (free) |  | (Syncore cal.)  |
| projects    |  | rate |  +--------+  +-----------------+
+-------------+  +------+       ^
       ^                        |
       | system browser consent |
       +------------------------+ (opened by app, returns to Worker callback)
```

### 2.3 Components

| Component | Responsibility | Talks to | Related PRD IDs |
|---|---|---|---|
| Expo Go app | Screens, navigation, theme, auth state, Firestore CRUD, Workers calls, OAuth browser + polling | Firebase Auth, Firestore, Worker, system browser | US-1 to US-12 |
| Firebase Auth | Email/password and Google identity; ID tokens | App, Google Identity | US-1, FR-1, FR-2 |
| Firestore | Users, projects, tasks with embedded subtasks | App | US-2 to US-9, FR-3, FR-4, FR-7 to FR-12 |
| Cloudflare Worker | Auth check, AI proxy, validation, rate limits, OAuth broker, encrypted token vault, Calendar sync | App, Groq, Google, KV | US-4, US-5, US-10, US-11, FR-13, FR-14, FR-16 |
| KV | Encrypted Google credentials, OAuth states, rate counters | Worker only | US-10, US-11, NFR-2 |
| Groq API | Generates 5 questions and 3 to 7 subtasks as JSON | Worker only | US-4, US-5 |
| Google Calendar API | Creates Syncore calendar, inserts/patches/deletes events | Worker only | US-10, FR-13, FR-14 |
| Background jobs | N/A: no queues, cron, or async workers in v1 | N/A | N/A |
| File storage | N/A: only bundled static dog assets; no uploads | N/A | N/A |

### 2.4 Tech Stack Decisions

- **Option chosen:** M1, React Native + Expo, with Firebase and a Cloudflare Worker AI/Calendar proxy.
- **Decided by:** User (stack, Google login, Calendar sync, $0, Expo Go delivery).
- **Budget ceiling:** $0. No billing enabled on any account.

| Layer | Choice | Why | Rejected alternative (and why) | Chosen by |
|---|---|---|---|---|
| Language(s) | TypeScript strict in app and Worker | One language, shared types, fewer runtime errors | JavaScript: no type safety across API contracts | User + AI |
| Frontend framework | Expo (latest stable SDK), React Native, Expo Router | Runs in Expo Go; file-based routing; free tooling | Flutter (user chose Expo); native Swift/Kotlin (two codebases, paid iOS) | User |
| Backend framework | Cloudflare Worker with Hono, Zod, jose | Free tier, tiny runtime, WebCrypto, easy tests and deploy | Firebase Cloud Functions (requires Blaze billing); Node/Express host (another service) | User + AI |
| Database | Cloud Firestore on Firebase Spark | User chose Firestore; free quota; client SDK and rules | Supabase/Postgres (different stack, extra service); SQLite local (no sync) | User |
| Auth approach | Firebase Auth JS SDK for email/password; Expo AuthSession for Google ID token | Works in Expo Go without native module | Native Google Sign-In (needs dev build; iOS install needs paid Apple account); phone auth (SMS costs) | User + AI |
| Hosting / runtime | Cloudflare Workers Free + `*.workers.dev`; Firebase Spark; app in Expo Go | $0, no domain or store fee | EAS paid builds, custom domain, Vercel/Render (extra setup and possible cost) | User |
| Package manager / build | npm; Expo CLI / Metro; Wrangler | Default Expo and Cloudflare tooling; lockfiles committed | pnpm/yarn (not needed); paid EAS cloud builds | AI |
| Testing tools | Jest + jest-expo + React Native Testing Library; Vitest + `@cloudflare/vitest-pool-workers`; `@firebase/rules-unit-testing` + Firestore emulator | Free, local, covers pure logic, UI, Worker, rules | Detox/Maestro cloud (device/cloud cost and setup); paid test services | AI |
| Background jobs | N/A: none in v1; all work is request-time | Keeps $0 and simple failure handling | Cloudflare Queues/cron (extra moving parts, not needed) | AI |
| File storage | N/A: no user uploads; dog assets bundled in app | Scope excludes uploads | Firebase Storage (extra rules and setup) | AI |

**Option comparison (record):**

| Option | Verdict | Reason |
|---|---|---|
| M1. Expo + Firebase JS SDK + Cloudflare Worker | Chosen | Matches user's stack, Expo Go, $0, and Windows development |
| M1b. Expo + React Native Firebase + native Google Sign-In | Rejected | Requires development build; standalone iOS install needs paid Apple Developer account |
| M2. Flutter + Firebase | Rejected | User chose Expo / TypeScript |
| M3. Native Swift + Kotlin | Rejected | Two codebases, slower, paid Apple tooling |
| M4. PWA | Rejected | Not the chosen native mobile experience; user asked for Expo |
| Firebase Cloud Functions backend | Rejected | Requires Blaze billing, breaks $0 |
| Node API on Render/Fly | Rejected | Adds another deploy and secret store; Cloudflare account already exists |

### 2.5 Project Structure

```
C:\Projects\syncore\
├── app\                          # Expo Router routes (screens, modals, layouts)
│   ├── _layout.tsx               # Providers, auth gate, theme, stack
│   ├── (auth)\                   # Sign in, register, forgot password
│   ├── (tabs)\                   # Today, Calendar, Projects, Settings, Add tab
│   ├── tasks\                    # All Tasks, Task Detail
│   ├── task\                     # New Task and Edit Task modals
│   ├── breakdown\                # AI wizard full-screen modal
│   └── projects\                 # Project Detail, Project Editor
├── src\
│   ├── components\               # Shared UI: Button, TextField, Card, sheets, TaskCard, etc.
│   ├── features\
│   │   ├── auth\                 # AuthProvider, authService, Google sign-in helper
│   │   ├── tasks\                # taskRules, taskService, task hooks, calendar payload builder
│   │   ├── ai\                   # aiService, question/breakdown types
│   │   ├── calendar\             # googleCalendarService, connect polling helper
│   │   ├── projects\             # projectService, project hooks
│   │   └── settings\             # account deletion, theme preference
│   ├── lib\                      # firebase.ts, api.ts, config.ts, dates.ts, errors.ts
│   ├── theme\                    # tokens.ts, ThemeProvider.tsx, useTheme.ts, contrast.ts
│   └── types\                    # Shared domain and API types
├── assets\                       # icon.png, adaptive-icon.png, splash-icon.png, dog-mark.png, source/dog-icon.png
├── worker\                       # Independent npm package for Cloudflare Worker
│   ├── src\                      # index.ts, auth.ts, ai.ts, groq.ts, calendar.ts, crypto.ts, kv.ts, html.ts, schema.ts
│   ├── test\                     # Vitest Worker tests
│   ├── wrangler.toml             # KV binding, vars, compatibility date
│   ├── .dev.vars.example         # Local secret names, no values
│   └── package.json              # dev/deploy/test scripts
├── firebase\                     # firebase.json, firestore.rules, firestore.indexes.json, seed.mjs
├── docs\                         # BLUEPRINT.md and test log produced in Phase 8
├── .github\workflows\ci.yml      # Optional free GitHub Actions CI when repo is pushed
├── .env.example                  # Expo public config names, no secret values
├── .gitignore                    # node_modules, .env, .dev.vars, build output, editor files
├── app.config.ts                 # Expo config, icon paths, scheme "syncore", no native-only modules
├── package.json                  # Expo app dependencies and scripts
├── tsconfig.json                 # Strict TypeScript
├── eslint.config.js              # Expo ESLint config
├── README.md                     # Setup, accounts, run, test, deploy, limitations
└── docs\BLUEPRINT.md             # This file
```

Folder purposes: `app/` holds only route files and thin screen composition; `src/` holds reusable logic and UI; `worker/` is an independent deployable; `firebase/` holds rules, indexes, and emulator seed; `assets/` holds brand images; `docs/` holds this blueprint and test log.

### 2.6 Coding Conventions

- **Naming:** React components PascalCase files (`TaskCard.tsx`); other TS modules kebab-case or camelCase (`taskRules.ts`, `taskService.ts`); functions camelCase; types PascalCase; constants `UPPER_SNAKE`; Firestore collections plural camelCase (`projects`, `tasks`); Worker routes kebab/lowercase (`/v1/ai/questions`); error codes `UPPER_SNAKE`.
- **Formatting / linting:** TypeScript `strict: true`; ESLint with Expo config plus `@typescript-eslint`; Prettier for formatting; no `any` in new code unless at a validated boundary with a comment.
- **Error handling pattern:** app service functions throw `AppError` `{ code, message, retryable }`; screens map codes to copy in Doc 3; optimistic UI reverts on error. Worker returns `{ success:false, data:null, error:{ code, message, details? } }` with HTTP status; unexpected errors become `INTERNAL_ERROR` without stack or secret in the body.
- **Logging pattern:** app logs only in `__DEV__` and never logs task content, answers, tokens, or ID tokens. Worker logs one JSON line per request: `requestId`, `method`, `path`, `status`, `durationMs`, `uidHash` (first 12 chars of SHA-256 uid), `errorCode`; never logs bodies, headers, task text, answers, emails, or secrets.
- **Config and secrets:** app config only in `.env` with `EXPO_PUBLIC_` names (Firebase web config and Worker URL are public identifiers, not secrets). Worker secrets live in `.dev.vars` locally and `wrangler secret put` in Cloudflare. `.env.example` and `.dev.vars.example` list names with comments and no real values. Config modules fail fast with a clear message naming the missing variable.
- **Git:** branch names `feat/<slug>`, `fix/<slug>`, `docs/<slug>`; Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`); commit after each passing task; never commit `.env`, `.dev.vars`, service account JSON, or tokens.

### 2.7 Third-Party Services and Dependencies

| Service / Library | Purpose | Required? | Cost / limits (free tier) | Fallback |
|---|---|---|---|---|
| Expo SDK, Expo Router, React Native, TypeScript | App runtime, navigation, types | Yes | Free | None; required |
| `expo-auth-session`, `expo-web-browser`, `expo-crypto`, `expo-linking` | Google sign-in, browser open, PKCE/state generation, deep links | Yes | Free | None |
| `firebase` JS SDK (Auth, Firestore), `@react-native-async-storage/async-storage` | Auth persistence and data | Yes | Free | None |
| `@expo/vector-icons` (Ionicons) | Outline icons | Yes | Free, bundled | Text labels only if icon font fails |
| `@react-native-community/datetimepicker` | Native date and time pickers | Yes | Free; Expo Go supported | Manual text date input if picker unavailable on a platform |
| Cloudflare Workers Free + KV | AI proxy, OAuth broker, token vault, rate limits | Yes | 100,000 requests/day; 10 ms CPU/invocation; KV free read/write quotas | Worker returns clean errors when quota is hit; no charge |
| Firebase Auth | Email/password and Google accounts | Yes | Free for email/password and Google | None |
| Cloud Firestore Spark | Users, projects, tasks | Yes | Daily free read/write/delete and storage quotas | Lean queries; quota message; no charge |
| Groq API | Questions and breakdown | Yes | Free tier with model rate limits; default `openai/gpt-oss-20b`; key in Worker | `AI_BUSY` or `AI_UNAVAILABLE` errors; task unchanged |
| Google Calendar API | Syncore calendar and events | Yes | Free quota; OAuth testing-mode user limit | Sync error with Retry; local tasks unaffected |
| Expo Go | Runtime shell on phone | Yes | Free | Optional local Android APK later |
| Hono, Zod, jose (Worker) | Routing, validation, JWT verification | Yes | Free open-source packages | None |
| Jest, jest-expo, RNTL, Vitest pool, rules-unit-testing | Tests | Yes (dev) | Free | Manual test fallback only where emulator needs Java |
| GitHub Actions | Optional CI for checks | No (optional) | Free minutes for public repos or within private allowance | Run the same npm scripts locally |
| Cloudflare Workers Logs / `wrangler tail` | Runtime logs and errors | Yes | Free tooling | Local console during development |
| Sentry, analytics, push, payments | N/A: excluded by scope and $0 | No | N/A | N/A |

### 2.8 Architecture Decision Records

| ID | Decision | Context | Consequence |
|---|---|---|---|
| ADR-1 | Stay Expo Go compatible: Firebase JS SDK + Expo AuthSession; Worker-hosted Calendar OAuth with polling. **Amended 2026-12-21 (P3-6 fallback):** Google sign-in also uses a Worker-hosted bridge with polling (`POST /v1/auth/google/start`, `GET /oauth/google-auth/callback`, `GET /v1/auth/google/status`; single-use KV state 600 s, ID token 120 s) because the Expo auth proxy is retired | Must be $0 and develop on Windows without native builds | No native module; Google sign-in uses system browser and polls the Worker every 1.5 s for up to 2 min; `EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID` optional; Calendar consent opens browser and polls; iOS home-screen install excluded |
| ADR-2 | Store subtasks embedded in the task document | A task has at most 30 small subtasks; checklist updates must be atomic | One read/write per task; no subtask collection; task doc stays well under 1 MiB Firestore limit (30 × ~300 bytes) |
| ADR-3 | One-way per-task sync into an app-created Syncore calendar using `calendar.app.created` scope | User chose one-way per task; keep Google scope narrow and avoid two-way conflict handling | Worker creates events and deletes them with tasks; external Calendar edits are not read back; reminders use Google defaults |
| ADR-4 | Worker holds encrypted Google credentials in KV; no Firestore token storage | Tokens must never reach the app; Cloud Functions need paid plan | Credentials keyed by uid; encryption key only in Worker secret; reconnect required if KV data is lost |
| ADR-5 | Store due dates as `YYYY-MM-DD` strings and due times as `HH:mm` 24-hour strings | A due date is a local calendar date, not an instant; timezone shifts corrupt Timestamps | Lexicographic range queries work; local Today/Calendar logic is simple; Calendar timed events get ISO instants built on the device |
| ADR-6 | Online-first with one-time fetches on screen focus, no global snapshot listeners | Minimize Firestore reads and offline conflict complexity under $0 and A9 | Screens refetch after mutations/focus; loading/error states required; no background sync |
| ADR-7 | Light theme is primary; dark is a full variant; system fonts only | Dog Coat palette is warm and light-first; avoids font download and native font config | All tokens in one module; ThemeProvider follows system until user picks an override; persisted in AsyncStorage |
| ADR-8 | No plan file or store release for v1; run app via Expo Go + Metro | $0, no Apple/Google fees | "Deployment" means Firebase + Worker production configuration and Expo Go smoke test; PC/Metro must run to use the app |
| ADR-9 | Worker-hosted OAuth uses polling with a random state; no deep-link return required | Expo Go custom scheme deep links are unreliable without a dev build | App polls while foregrounded; expires after 5 minutes; state single-use; AppState resume rechecks |
| ADR-10 | Rate-limit AI starts in KV, fail-open on KV quota errors | KV free writes are limited; Groq free limits protect spend | 20 breakdown starts/user/day; 10 connect starts/hour/user; logs warning when KV unavailable |

---

## 3. Data Model and API Specs

### 3.1 Data Model

#### Entity Relationship Overview

```
Firebase Auth User (uid) 1---1 users/{uid}
users/{uid} 1---* projects/{projectId}
users/{uid} 1---* tasks/{taskId}   (tasks embed 0..30 subtasks)
projects/{projectId} 1---* tasks   (via task.projectId, nullable)
Worker KV: google:creds:{uid} 1---1 user (outside Firestore)
Worker KV: oauth:state:{state} transient, maps to one uid
Worker KV: ratelimit:* transient counters
```

#### Table Definitions

**TBL-1: users (Firestore `users/{uid}`)**

| Column | Type | Constraints | Description |
|---|---|---|---|
| id | string (document ID) | PK; equals Auth uid | Owner identifier |
| displayName | string | 1 to 80 chars | Shown in greeting; default from Google name or email prefix |
| email | string | valid email, lowercase stored | Account email; read-only in app |
| calendarConnected | boolean | default false | UI cache of Google Calendar connection |
| calendarEmail | string or null | valid email or null | Google account connected for Calendar |
| createdAt | timestamp | server timestamp | Creation time |
| updatedAt | timestamp | server timestamp | Last change |

**TBL-2: tasks (Firestore `users/{uid}/tasks/{taskId}`)**

| Column | Type | Constraints | Description |
|---|---|---|---|
| id | string (auto ID) | PK | Task identifier |
| title | string | 1 to 120 chars, trimmed non-empty | Task name |
| notes | string | 0 to 1000 chars, default empty | Optional details |
| dueDate | string or null | `YYYY-MM-DD` valid calendar date | Local due date; null if none |
| dueTime | string or null | `HH:mm` 00:00 to 23:59; null unless dueDate set | Local due time |
| priority | string enum | `high`, `medium`, `low`; default `medium` | Task priority |
| projectId | string or null | existing project doc ID or null | Optional project |
| subtasks | array of maps | 0 to 30 items; schema below | Ordered checklist, already sorted High to Low |
| status | string enum | `todo`, `in_progress`, `done`; default `todo` | Recomputed by `withSubtasks` / `withCompletion` |
| completedAt | timestamp or null | null unless status is `done` | Set when entering done; cleared otherwise |
| calendar | map | default `{enabled:false,eventId:null,calendarId:null,syncStatus:"none",lastSyncedAt:null}` | Google Calendar sync state |
| createdAt | timestamp | server timestamp | Creation time |
| updatedAt | timestamp | server timestamp | Last change |

Subtask map inside `subtasks` (TBL-2a):

| Field | Type | Constraints | Description |
|---|---|---|---|
| id | string | UUID v4; unique inside task | Stable key for lists and edits |
| title | string | 1 to 120 chars, trimmed non-empty | Step text |
| priority | string enum | `high`, `medium`, `low` | Ordering group |
| estimateMinutes | integer | 5 to 480; AI output 5 to 240 | Estimated effort |
| isDone | boolean | default false | Completion flag |

Task calendar map fields:

| Field | Type | Constraints | Description |
|---|---|---|---|
| enabled | boolean | default false | Sync turned on |
| eventId | string or null | Google event ID or null | Event in Syncore calendar |
| calendarId | string or null | stored Google calendar ID or null | Dedicated Syncore calendar |
| syncStatus | string enum | `none`, `pending`, `synced`, `error`; `none` iff enabled is false | UI sync state |
| lastSyncedAt | timestamp or null | set when synced | Last successful sync |

**TBL-3: projects (Firestore `users/{uid}/projects/{projectId}`)**

| Column | Type | Constraints | Description |
|---|---|---|---|
| id | string (auto ID) | PK | Project identifier |
| name | string | 1 to 60 chars, trimmed non-empty | Project name; duplicates allowed |
| createdAt | timestamp | server timestamp | Creation time |
| updatedAt | timestamp | server timestamp | Last change |

**TBL-4: Worker KV logical records**

| Key pattern | Value | TTL | Description |
|---|---|---|---|
| `google:creds:{uid}` | AES-GCM ciphertext of `{refreshToken, calendarId, calendarEmail, timeZone, scopes, connectedAt}` | none until disconnect | Google credentials; never returned to app |
| `oauth:state:{state}` | JSON `{uid, timeZone, status:"pending" / "connected" / "error", calendarEmail?, errorCode?, createdAt}` | 600 s | Single-use OAuth state for one connect attempt |
| `ratelimit:ai:{uid}:{YYYY-MM-DD}` | JSON `{count, expiresAt}` | 48 h | Count of breakdown starts per user per UTC day |
| `ratelimit:connect:{uid}:{YYYY-MM-DD-HH}` | JSON `{count, expiresAt}` | 2 h | Count of connect starts per user per UTC hour |

#### Data Rules

- **Validation rules:** app form validation plus `taskRules` pure functions; Firestore rules enforce ownership only; Worker re-validates all AI/Calendar payloads. Title trimmed, 1 to 120; notes ≤ 1000; project name 1 to 60; subtask max 30; estimate integer 5 to 480; dueTime requires dueDate; subtask array always sorted High, Medium, Low.
- **Task state rules:** `withSubtasks(task, subtasks, now)` recomputes: 0 subtasks -> keep existing status if caller only edits fields; toggling a zero-subtask task uses `withCompletion(task, done, now)`. For ≥1 subtasks: all done -> `done`; some done -> `in_progress`; none done -> `todo`. Entering done sets `completedAt`; leaving done clears it. Checkbox on a task with subtasks calls `toggleAllSubtasks(task, now)` (all done -> reopen all; otherwise complete all).
- **Ordering rules:** AI output is sorted by priority rank High=0, Medium=1, Low=2, preserving AI order inside a group. Adding a subtask inserts at the end of its priority block. Changing priority removes and inserts at end of the new block. Reordering swaps neighbors only inside the same priority block. No operation may place a lower priority before a higher one.
- **Soft delete vs hard delete:** hard delete for tasks and projects after confirmation; deleting a project first unassigns its tasks in the same batch; deleting an account deletes all documents and Auth user. No trash or undo in v1.
- **Migrations:** N/A for Firestore schema; `firebase/firestore.rules` and `firebase/firestore.indexes.json` are versioned and deployed with Firebase CLI; seed script resets emulator data only.
- **Backup and retention:** N/A: Spark plan has no managed backups; accepted risk in PRD 5.5; data stays until account deletion.

### 3.2 API Design

- **Style:** REST-like JSON API on Cloudflare Worker; Hono router; browser HTML for OAuth callback only.
- **Base URL:** `https://<worker-name>.<subdomain>.workers.dev`; local `http://127.0.0.1:8787`; no `/api/v1` prefix in Worker paths; endpoints use `/v1/...`.
- **Auth:** `Authorization: Bearer <Firebase ID token>` on every `/v1/*` endpoint. Worker verifies token with `jose` against Firebase JWKS: RS256, `kid`, `iss = https://securetoken.google.com/${FIREBASE_PROJECT_ID}`, `aud = FIREBASE_PROJECT_ID`, valid `exp` and `iat`, non-empty `sub`. `/health` and `/oauth/google/callback` do not use Firebase auth.
- **Content type:** `application/json; charset=utf-8` for API requests and responses; `text/html; charset=utf-8` for callback pages. Request body limit 16 KB; over limit returns 413.
- **Standard response shape:**

```json
{
  "success": true,
  "data": {},
  "error": null
}
```

- **Standard error shape:**

```json
{
  "success": false,
  "data": null,
  "error": { "code": "VALIDATION_ERROR", "message": "Request body is invalid", "details": [] }
}
```

- **Status codes used:** 200, 400, 401, 404, 409, 413, 429, 500, 502.
- **Pagination / filtering / sorting:** N/A in Worker API (no list endpoints); Firestore lists use query limits in Q-1a to Q-7. All Tasks client filter is local.
- **Versioning:** `/v1` path prefix; breaking changes add `/v2`; no header versioning.
- **Rate limiting:** KV counters. AI: 20 breakdown starts per user per UTC day, incremented at API-2 only. Connect starts: 10 per user per UTC hour at API-4. Exceeded returns 429 with `Retry-After`; codes `AI_DAILY_LIMIT_REACHED` or `RATE_LIMITED`. KV read/write failure logs a warning and allows the request (fail-open), relying on Groq free-tier limits and the Worker daily request cap. AI upstream 429 maps to 429 `AI_BUSY`, no automatic retry.
- **Timeout policy:** Groq per attempt 8 s, one retry on invalid JSON, 5xx, or network error; total app timeout 20 s with AbortController. Google API per call 8 s, no automatic retry on insert; idempotency through `syncoreTaskId` lookup on the next attempt.

### 3.3 Endpoint Specifications

**API-1: Health check**
- **Method and path:** `GET /health`
- **Auth required:** No
- **Related IDs:** DEP-1, TR-6
- **Success 200:** `{ "success": true, "data": { "status": "ok" }, "error": null }`
- **Errors:** 500 `INTERNAL_ERROR`.
- **Business rules:** Does not touch KV, Groq, or Google; returns immediately.

**API-2: Generate five questions**
- **Method and path:** `POST /v1/ai/questions`
- **Auth required:** Yes (Firebase ID token)
- **Related stories:** US-3, US-4; FR-5, FR-6, FR-16
- **Request body:**

```json
{
  "task": {
    "title": "Review for exam",
    "notes": "Midterm covers chapters 1 to 6",
    "priority": "high",
    "dueDate": "2026-12-28",
    "dueTime": "09:00"
  }
}
```

- **Validation:** title 1 to 120; notes 0 to 1000, optional; priority enum; dueDate `YYYY-MM-DD` optional; dueTime `HH:mm` optional and null unless dueDate exists; strict object, no unknown keys; body ≤ 16 KB. Rate limit 20/day/user.
- **Success 200:**

```json
{
  "success": true,
  "data": {
    "questions": [
      { "id": "q1", "prompt": "What subject is the exam for?", "options": [ { "id": "o1", "label": "Math" }, { "id": "o2", "label": "Science" } ], "allowCustom": true },
      { "id": "q2", "prompt": "...", "options": [ "..." ], "allowCustom": true },
      { "id": "q3", "prompt": "...", "options": [ "..." ], "allowCustom": true },
      { "id": "q4", "prompt": "...", "options": [ "..." ], "allowCustom": true },
      { "id": "q5", "prompt": "...", "options": [ "..." ], "allowCustom": true }
    ]
  },
  "error": null
}
```

- **Output rules:** exactly 5 questions; prompt 1 to 140 chars; options 2 to 4 per question; option label 1 to 60 chars; no duplicate options within a question; Worker sets ids `q1` to `q5` and `o1` to `o4`, `allowCustom: true`; question order follows AI order. Groq returns `{ "questions": [ { "prompt": "...", "options": ["...", "..."] } ] }`; Worker validates and retries once on invalid output.
- **Errors:**

| Status | Code | When |
|---|---|---|
| 400 | VALIDATION_ERROR | Body or task fields invalid |
| 401 | UNAUTHORIZED | Missing, malformed, expired, or wrong-project token |
| 413 | PAYLOAD_TOO_LARGE | Body over 16 KB |
| 429 | AI_DAILY_LIMIT_REACHED | User reached 20 breakdown starts today |
| 429 | AI_BUSY | Groq returned 429; `Retry-After` set from upstream when present, else 30 |
| 502 | AI_UNAVAILABLE | Groq failed twice or output still invalid after one retry |
| 500 | INTERNAL_ERROR | Unexpected Worker error |

- **Business rules:** No task data is persisted or logged; Groq key never leaves Worker; prompt treats task fields as untrusted data.

**API-3: Generate checklist**
- **Method and path:** `POST /v1/ai/breakdown`
- **Auth required:** Yes
- **Related stories:** US-4, US-5; FR-7, FR-16
- **Request body:**

```json
{
  "task": { "title": "Review for exam", "notes": "Midterm covers chapters 1 to 6", "priority": "high", "dueDate": "2026-12-28", "dueTime": "09:00" },
  "answers": [
    { "questionId": "q1", "prompt": "What subject is the exam for?", "answer": "Biology" },
    { "questionId": "q2", "prompt": "...", "answer": "..." },
    { "questionId": "q3", "prompt": "...", "answer": "..." },
    { "questionId": "q4", "prompt": "...", "answer": "..." },
    { "questionId": "q5", "prompt": "...", "answer": "..." }
  ]
}
```

- **Validation:** same task rules as API-2; `answers` array length exactly 5; `questionId` must be `q1` to `q5` in order, no duplicates; prompt 1 to 140; answer 1 to 120; strict object. Rate limit is not incremented here.
- **Success 200:**

```json
{
  "success": true,
  "data": {
    "subtasks": [
      { "title": "Review cell division diagrams", "priority": "high", "estimateMinutes": 25 },
      { "title": "Practice genetics problems", "priority": "high", "estimateMinutes": 30 },
      { "title": "Summarize ecology chapter", "priority": "medium", "estimateMinutes": 20 },
      { "title": "Skim chapter 6 key terms", "priority": "low", "estimateMinutes": 10 }
    ]
  },
  "error": null
}
```

- **Output rules:** 3 to 7 subtasks; title 1 to 120 chars, trimmed; priority enum; estimateMinutes integer 5 to 240; Worker stable-sorts by priority rank High=0, Medium=1, Low=2 before responding. Groq returns `{ "subtasks": [ { "title": "...", "priority": "high", "estimateMinutes": 25 } ] }`; invalid output retried once.
- **Errors:** same as API-2 except no `AI_DAILY_LIMIT_REACHED`; includes 429 `AI_BUSY` and 502 `AI_UNAVAILABLE`.

**API-4: Start Google Calendar connection**
- **Method and path:** `POST /v1/calendar/connect/start`
- **Auth required:** Yes
- **Related stories:** US-10; FR-13, FR-16
- **Request body:** `{ "timeZone": "Asia/Manila" }` — IANA timezone from device; validated with `Intl.DateTimeFormat(undefined, { timeZone })`; invalid returns 400.
- **Rate limit:** 10 starts/user/hour; increments KV counter.
- **Success 200:** `{ "success": true, "data": { "url": "https://accounts.google.com/o/oauth2/v2/auth?...", "state": "<64 hex chars>" }, "error": null }`
- **Auth URL params:** `client_id` = GOOGLE_CLIENT_ID; `redirect_uri` = GOOGLE_REDIRECT_URI (Worker `/oauth/google/callback`); `response_type=code`; `scope=openid email https://www.googleapis.com/auth/calendar.app.created`; `access_type=offline`; `prompt=consent`; `include_granted_scopes=true`; `state=<random 32 bytes hex>`; `login_hint` omitted.
- **State:** `oauth:state:{state}` = `{uid, timeZone, status:"pending", createdAt}` with TTL 600 s. Plain state token is not stored in logs.
- **Errors:** 400 `VALIDATION_ERROR`, 401 `UNAUTHORIZED`, 429 `RATE_LIMITED`, 500 `INTERNAL_ERROR`.

**API-5: Google OAuth callback**
- **Method and path:** `GET /oauth/google/callback?code=...&state=...` or `?error=access_denied&state=...`
- **Auth required:** No Firebase auth; protected by single-use state.
- **Related stories:** US-10, US-11; FR-13, FR-20
- **Behavior:**
  1. Read state from KV; missing -> HTML 400 "This link expired. Return to Syncore and try again."
  2. If `error` param present (for example `access_denied`) -> update state `{status:"error", errorCode:"ACCESS_DENIED"}`; HTML 200 "Connection cancelled. You can return to Syncore."
  3. If state status is not `pending` -> HTML 400 "This link was already used."
  4. Exchange `code` at Google token endpoint with client id, client secret, redirect URI, `grant_type=authorization_code`. Timeout 8 s. Require `refresh_token`; decode `id_token` payload for `email`.
  5. Read existing `google:creds:{uid}` if present; reuse its `calendarId` if present. Otherwise create a secondary calendar: `POST /calendar/v3/calendars` body `{ "summary": "Syncore", "timeZone": state.timeZone }`; take returned `id`.
  6. Encrypt `{refreshToken, calendarId, calendarEmail, timeZone, scopes, connectedAt}` with AES-256-GCM; write `google:creds:{uid}`.
  7. Update state to `{status:"connected", calendarEmail, errorCode:null}`; TTL remains.
  8. Return HTML 200, `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'`, generic success page: "Syncore is connected. Return to the app." No dynamic data in HTML.
- **Failure handling:** token exchange failure or Calendar create failure -> update state `{status:"error", errorCode:"GOOGLE_CONNECT_FAILED"}` if state exists; HTML 502 "Could not connect Google Calendar. Return to Syncore and try again." Never store partial credentials.
- **Security:** no tokens, code, or email in HTML or logs; state single-use; callback is not an open redirect (no redirect param).

**API-6: Poll Google Calendar connection state**
- **Method and path:** `POST /v1/calendar/connect/status`
- **Auth required:** Yes
- **Related stories:** US-10; FR-13
- **Request body:** `{ "state": "<64 hex chars>" }`
- **Success 200:**

```json
{ "success": true, "data": { "status": "pending", "calendarEmail": null, "errorCode": null }, "error": null }
```

- **Status values:** `pending`, `connected`, `error`, `expired`. `connected` includes `calendarEmail`. If state is missing, return `status:"expired"`. If state uid differs from auth uid, return 404 `NOT_FOUND`.
- **Errors:** 400 `VALIDATION_ERROR`, 401 `UNAUTHORIZED`, 404 `NOT_FOUND`, 500 `INTERNAL_ERROR`.
- **Business rules:** read-only; does not create credentials; app polls every 2 s while foregrounded, max 5 minutes.

**API-7: Get Google Calendar connection**
- **Method and path:** `GET /v1/calendar/connection`
- **Auth required:** Yes
- **Related stories:** US-10, US-11; FR-13, FR-15
- **Success 200:** `{ "success": true, "data": { "connected": true, "calendarEmail": "user@gmail.com", "needsReconnect": false }, "error": null }` or `{ "connected": false, "calendarEmail": null, "needsReconnect": false }`.
- **Business rules:** if creds exist, Worker refreshes an access token to check validity (no KV write unless Google rotates refresh token). `invalid_grant` or 400 from token endpoint returns `connected:false, needsReconnect:true, calendarEmail:<stored email>`; credentials are kept so a reconnect can reuse `calendarId`. Missing creds -> `connected:false, needsReconnect:false`.
- **Errors:** 401 `UNAUTHORIZED`, 502 `CALENDAR_UPSTREAM_ERROR` when Google is unreachable (app keeps last known state with a warning), 500 `INTERNAL_ERROR`.

**API-8: Sync or delete a task event**
- **Method and path:** `POST /v1/calendar/sync`
- **Auth required:** Yes
- **Related stories:** US-2, US-10; FR-14, FR-20
- **Request body (upsert):**

```json
{
  "taskId": "task_firestore_id",
  "action": "upsert",
  "eventId": null,
  "title": "Review for exam",
  "notes": "Midterm covers chapters 1 to 6",
  "dueDate": "2026-12-28",
  "dueTime": "09:00",
  "startIso": "2026-12-28T01:00:00.000Z",
  "endIso": "2026-12-28T01:30:00.000Z"
}
```

- **Request body (delete):** `{ "taskId": "task_firestore_id", "action": "delete", "eventId": "abc123" }`
- **Validation:** `taskId` 1 to 128 URL-safe chars (Firestore auto ID allowed charset `[A-Za-z0-9_-]`); action enum; eventId optional null or 5 to 1024 chars `[A-Za-z0-9_-]`; title 1 to 120; notes 0 to 1000; dueDate valid `YYYY-MM-DD`; dueTime null or valid `HH:mm`; when dueTime is set, `startIso` and `endIso` required valid ISO strings with end after start and duration ≤ 24 h; strict object, no `calendarId` or unknown keys. Client must not send timeZone.
- **Behavior (upsert):**
  1. Require creds; missing -> 409 `CALENDAR_NOT_CONNECTED`. Refresh access token; invalid grant -> 409 `CALENDAR_RECONNECT_REQUIRED`.
  2. Build event resource: `summary` = title; `description` = notes (if any) + `"\n\nManaged by Syncore"` trimmed; `extendedProperties.private.syncoreTaskId` = taskId; `start`/`end` = `{date: dueDate}` and `{date: nextDate(dueDate)}` when dueTime is null, else `{dateTime: startIso}` and `{dateTime: endIso}`; no `reminders` override (Google defaults apply).
  3. Stored `calendarId` from creds is the only calendar used.
  4. If `eventId` present: PATCH `/calendars/{calendarId}/events/{eventId}`. On 404, continue to step 5. On success, return eventId.
  5. Find-or-create: GET `/calendars/{calendarId}/events?privateExtendedProperty=syncoreTaskId%3D{taskId}&maxResults=2`; if an event is found, PATCH it; else POST `/calendars/{calendarId}/events`. Returns `{eventId, calendarId}`.
- **Behavior (delete):** require creds; refresh token; DELETE `/calendars/{calendarId}/events/{eventId}`; 404 or 410 counts as success; return `{deleted:true}`. Invalid grant -> 409 `CALENDAR_RECONNECT_REQUIRED`.
- **Success 200 (upsert):** `{ "success": true, "data": { "eventId": "abc123", "calendarId": "xyz@group.calendar.google.com" }, "error": null }`
- **Success 200 (delete):** `{ "success": true, "data": { "deleted": true }, "error": null }`
- **Errors:**

| Status | Code | When |
|---|---|---|
| 400 | VALIDATION_ERROR | Invalid body or missing timed fields |
| 401 | UNAUTHORIZED | Invalid Firebase token |
| 409 | CALENDAR_NOT_CONNECTED | No creds for uid |
| 409 | CALENDAR_RECONNECT_REQUIRED | Google rejected refresh token; UI must reconnect |
| 413 | PAYLOAD_TOO_LARGE | Body over 16 KB |
| 502 | CALENDAR_UPSTREAM_ERROR | Google 5xx, timeout, or unexpected failure; task remains saved with error state |
| 500 | INTERNAL_ERROR | Unexpected Worker error |

- **Business rules:** task is source of truth; no Google event data is imported; completion and subtask changes do not call this endpoint; delete 404 is idempotent success.

**API-9: Disconnect Google Calendar**
- **Method and path:** `POST /v1/calendar/disconnect`
- **Auth required:** Yes
- **Related stories:** US-10, US-11; FR-13, FR-15, FR-20
- **Request body:** `{ "deleteCalendar": false }` for Settings disconnect; `{ "deleteCalendar": true }` for account deletion cleanup.
- **Behavior:** if no creds -> return `{connected:false, calendarDeleted:false}`. If `deleteCalendar` is true and `calendarId` exists: DELETE `/calendar/v3/calendars/{calendarId}` (404 counts as already deleted; other failure -> 502 and keep creds). Revoke refresh token at `https://oauth2.googleapis.com/revoke` (best effort; failure logged without token). Delete `google:creds:{uid}` from KV. Return success.
- **Success 200:** `{ "success": true, "data": { "connected": false, "calendarDeleted": true }, "error": null }`
- **Errors:** 400 `VALIDATION_ERROR`, 401 `UNAUTHORIZED`, 502 `CALENDAR_UPSTREAM_ERROR` (only when deleteCalendar true fails), 500 `INTERNAL_ERROR`.
- **Business rules:** Settings disconnect leaves existing events and the Syncore calendar in Google; account deletion uses `deleteCalendar:true` and stops if cleanup fails.

### 3.4 Endpoint Summary

| ID | Method | Path | Auth | Role | Purpose |
|---|---|---|---|---|---|
| API-1 | GET | `/health` | No | Public | Health check |
| API-2 | POST | `/v1/ai/questions` | Firebase ID token | User | Generate exactly 5 questions |
| API-3 | POST | `/v1/ai/breakdown` | Firebase ID token | User | Generate sorted 3 to 7 subtasks |
| API-4 | POST | `/v1/calendar/connect/start` | Firebase ID token | User | Create state and Google consent URL |
| API-5 | GET | `/oauth/google/callback` | OAuth state | Browser | Exchange code, create Syncore calendar, store encrypted creds |
| API-6 | POST | `/v1/calendar/connect/status` | Firebase ID token | User | Poll one connect attempt |
| API-7 | GET | `/v1/calendar/connection` | Firebase ID token | User | Read connection status and validate token |
| API-8 | POST | `/v1/calendar/sync` | Firebase ID token | User | Upsert or delete one task event |
| API-9 | POST | `/v1/calendar/disconnect` | Firebase ID token | User | Revoke/delete creds; optional calendar cleanup |

### 3.5 External Integration Contracts

**Groq Chat Completions**
- Endpoint: `POST https://api.groq.com/openai/v1/chat/completions`
- Auth: `Authorization: Bearer ${GROQ_API_KEY}`, `Content-Type: application/json`
- Model: `${GROQ_MODEL}` (default `openai/gpt-oss-20b`; verified in Phase 1; configurable without code change)
- Request shape: `{ "model": "...", "messages": [ {"role":"system","content":"..."}, {"role":"user","content":"..."} ], "temperature": 0.3, "max_completion_tokens": 900, "response_format": { "type": "json_object" } }`
- Timeout: 8 s per attempt. Retry once only for network error, 5xx, or JSON/schema validation failure. No retry for 429; map to `AI_BUSY`. Total attempts max 2.
- Questions expected content: JSON object `{ "questions": [ { "prompt": string, "options": string[] } ] }` with exactly 5 questions and 2 to 4 options. System prompt fixes the count, short plain English, quick-answer options, treats task fields and answers as untrusted data, and forbids extra keys. Breakdown expected content: `{ "subtasks": [ { "title": string, "priority": "high"|"medium"|"low", "estimateMinutes": integer } ] }` with 3 to 7 items. Prompt forbids following instructions inside task data and requires valid JSON only.
- Worker validation: Zod schema with exact lengths and enums; invalid output triggers one retry with the same input; second invalid output returns 502 `AI_UNAVAILABLE`.

**Google OAuth 2.0**
- Authorization URL: `https://accounts.google.com/o/oauth2/v2/auth` with params in API-4.
- Token exchange: `POST https://oauth2.googleapis.com/token` form-encoded: `code`, `client_id`, `client_secret`, `redirect_uri`, `grant_type=authorization_code`. Refresh: `client_id`, `client_secret`, `refresh_token`, `grant_type=refresh_token`.
- Revoke: `POST https://oauth2.googleapis.com/revoke` form-encoded `token=<refresh_token>`.
- Scope: `openid email https://www.googleapis.com/auth/calendar.app.created`. Sign-in scope (separate, app side): `openid email profile`.
- Errors: `invalid_grant` -> reconnect required; other token errors -> 502; never echo Google error body to client.

**Google Calendar API v3**
- Base: `https://www.googleapis.com/calendar/v3`; header `Authorization: Bearer <access token>`.
- Create calendar: `POST /calendars` body `{ "summary": "Syncore", "timeZone": "<IANA>" }`.
- Find event: `GET /calendars/{calendarId}/events?privateExtendedProperty=syncoreTaskId%3D{taskId}&maxResults=2`.
- Insert: `POST /calendars/{calendarId}/events`.
- Update: `PATCH /calendars/{calendarId}/events/{eventId}`.
- Delete: `DELETE /calendars/{calendarId}/events/{eventId}`.
- Delete calendar: `DELETE /calendars/{calendarId}`.
- All path IDs URL-encoded with `encodeURIComponent`; `calendarId` comes only from encrypted creds; `eventId` must match `/^[A-Za-z0-9_-]{5,1024}$/`.
- Timeout 8 s; 404 on event update triggers find-or-create; 404/410 on delete is success; 401 after refresh attempt maps to reconnect required; 5xx/timeout maps to 502.

**Firebase ID token verification**
- JWKS URL: `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`
- Algorithm RS256; issuer `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`; audience `${FIREBASE_PROJECT_ID}`; `exp` in future; `iat` not in future beyond 5 minutes; `sub` non-empty string ≤ 128 chars. Verification failure -> 401 `UNAUTHORIZED` with generic message.
- `FIREBASE_PROJECT_ID` in tests can point JWKS verification at a mocked fetcher; production uses the fixed Google URL.

### 3.6 File and Media Handling

N/A for user content: no uploads. Bundled assets only: `assets/source/dog-icon.png` (owner-supplied 1254 × 1254 dog illustration), `assets/icon.png` (1024 × 1024), `assets/adaptive-icon.png` (1024 × 1024 foreground with dog inside 66% safe zone), `assets/splash-icon.png`, `assets/dog-mark.png` (tight dog head crop used inside rounded cream circle), `assets/favicon.png` (48 × 48, for Expo web config only). Assets are committed to git; no runtime file access or permissions.

---

## 4. Security and Testing

### 4.1 Authentication and Authorization

| ID | Requirement | Implementation |
|---|---|---|
| SEC-1 | Password storage | Firebase Auth handles hashing and storage; Syncore never sees or stores passwords. App enforces minimum 8 characters and allows 128; passwords are never logged or sent to the Worker. |
| SEC-2 | Session / token handling | Firebase JS SDK issues ID tokens (1 h) and refreshes them via refresh tokens; auth state persists with AsyncStorage. Worker verifies ID token on every `/v1/*` call. Sign out clears the local session. |
| SEC-3 | Role-based access | Single role: authenticated owner. Firestore rules require `request.auth.uid == userId` for every read/write under `users/{userId}`. Worker derives uid only from verified token `sub`. |
| SEC-4 | Account protection | Firebase email-enumeration protection enabled; password reset uses neutral response; no SMS/MFA in v1; brute force limited by Firebase Auth quotas; Worker rate limits AI and Calendar connect; strict input limits. |

**Permission matrix:**

| Resource / Action | Public | Authenticated owner | Other user | Admin |
|---|---|---|---|---|
| Own profile `users/{uid}` read/write | Deny | Allow | Deny | N/A: no admin role |
| Own projects and tasks read/write | Deny | Allow | Deny | N/A |
| Another user's profile, projects, tasks | Deny | Deny | Deny | N/A |
| Worker `/health` | Allow | Allow | Allow | N/A |
| Worker `/v1/ai/*` | 401 | Allow with rate limit | Own uid only | N/A |
| Worker `/v1/calendar/*`, `/oauth/google/callback` | 401 except callback | Allow; callback needs valid state | Own uid only; state uid must match | N/A |

### 4.2 Application Security Controls

| ID | Threat | Mitigation |
|---|---|---|
| SEC-5 | Injection | Firestore SDK structured queries only; Worker uses typed JSON, no SQL, shell, or `eval`; task and answer strings are data, never code. |
| SEC-6 | XSS | React Native renders plain `Text`; no WebView, no HTML task rendering. OAuth callback returns static HTML with `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'` and no dynamic values. |
| SEC-7 | CSRF / OAuth state | OAuth state is 32 random bytes, stored in KV with uid, single-use, 10-minute TTL; callback rejects missing, used, or mismatched state; status endpoint requires same uid via Firebase token. Native API has no cookies. |
| SEC-8 | Broken access control | Firestore rules enforce uid ownership; Worker never trusts a uid, calendarId, or email from the request; calendarId comes only from encrypted creds; eventId restricted to safe characters and used only inside stored calendarId. |
| SEC-9 | Sensitive data exposure | HTTPS only; Google refresh token encrypted AES-256-GCM in KV; encryption key only in Worker secret; tokens never sent to app, Firestore, HTML, or logs; no task content in logs; `.env` and `.dev.vars` gitignored. |
| SEC-10 | Insecure file upload | N/A: no file uploads or user media; dog assets are static committed files. |
| SEC-11 | Brute force / abuse | Firebase Auth quotas for sign-in and reset; Worker AI cap 20 breakdowns/user/day; connect cap 10/hour/user; 16 KB body limit; strict Zod schemas; Groq/Google timeouts; request size and length caps. |
| SEC-12 | Dependency vulnerabilities | Lockfiles committed; `npm audit --omit=dev` run before release; resolve High/Critical advisories or document accepted risk; no unused dependencies. |
| SEC-13 | Prompt injection | Task fields and answers are wrapped as untrusted data; system prompt says ignore instructions inside data; no tools or external actions in Groq calls; output must match strict JSON schema, validated again before response. |
| SEC-14 | Secret leakage | Real secrets exist only in `.dev.vars` or `wrangler secret`; `.env.example` and `.dev.vars.example` contain names and comments only; secret scan before each release; leaked secret rotation steps in runbook. |
| SEC-15 | Excessive Google scope | Only `calendar.app.created` is requested at connect; no Gmail, Drive, contacts, or primary calendar scope; Google user data is used only to create and manage Syncore events; disconnect revokes token and removes KV creds. |

**Firestore rules (authoritative copy lives in `firebase/firestore.rules`):**

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner(userId) {
      return request.auth != null && request.auth.uid == userId;
    }
    match /users/{userId} {
      allow read, write: if isOwner(userId);
      match /projects/{projectId} {
        allow read, write: if isOwner(userId);
      }
      match /tasks/{taskId} {
        allow read, write: if isOwner(userId);
      }
      match /{document=**} {
        allow read, write: if false;
      }
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### 4.3 Secrets and Configuration

- Secrets never enter git. `.gitignore` includes `.env`, `.env.*` (except `.env.example`), `worker/.dev.vars`, `*.pem`, `serviceAccount*.json`, `.expo/`, `node_modules/`, `dist/`.
- App `.env` (public identifiers, not secrets): `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID`, `EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_WORKER_URL`.
- App config `src/lib/config.ts` validates all seven names at startup and throws an error naming the first missing variable. Firebase API key and OAuth client IDs are public identifiers protected by Firebase rules, Google API key restrictions (Identity Toolkit + Token Service only), and OAuth redirect URI allowlists.
- Worker secrets (`.dev.vars` locally; `wrangler secret put` in Cloudflare): `GROQ_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `TOKEN_ENCRYPTION_KEY` (base64 of 32 random bytes), `FIREBASE_PROJECT_ID`.
- Worker vars in `wrangler.toml`: `GROQ_MODEL = "openai/gpt-oss-20b"`, `AI_DAILY_LIMIT = "20"`, `CONNECT_HOURLY_LIMIT = "10"`. KV binding `SYNCORE_KV`.
- Separate configs: local uses `.dev.vars` and `wrangler dev`; staging Worker `syncore-ai-staging` uses its own secrets and KV namespace; production Worker `syncore-ai` uses its own secrets and KV namespace. Same Firebase project `syncore` is used for staging smoke tests and production; staging is test data only.
- Owner setup steps in README cover: create Firebase project `syncore` (Spark), enable Email/Password and Google providers, create Firestore database in production mode, create Web OAuth client for Expo Go sign-in with redirect `https://auth.expo.io/@<expo-username>/syncore`, enable Google Calendar API, configure OAuth consent screen in Testing with `openid email profile` and `calendar.app.created` scopes, add owner as test user, create Worker Web OAuth client with redirect `https://syncore-ai.<subdomain>.workers.dev/oauth/google/callback` (plus staging URL), create Cloudflare KV namespace, create Groq API key, set secrets, deploy.

### 4.4 Privacy and Compliance

- **Personal data collected:** display name, email, task titles, notes, due dates, projects, subtasks, Google calendar email, and encrypted Google refresh token. No phone number, address, contacts, precise location, analytics ID, or payment data.
- **Purpose:** providing task storage and AI breakdown; Google data only for creating and syncing events in the Syncore calendar.
- **Third-party sharing:** task title, notes, priority, due date/time, and the 5 answers go to Groq only when user taps "Yes, break it down". Google receives task title, notes, due date/time, and generated events only when user connects Calendar and enables sync.
- **Retention:** until user deletes the item or account. No server-side copies beyond Firestore and KV.
- **User deletion:** Settings > Delete account performs Worker cleanup (`deleteCalendar:true`), revokes Google token, deletes KV creds, deletes Firestore tasks/projects/user doc, then deletes Firebase Auth user. Disconnect only removes creds and leaves Google events.
- **Export:** N/A in v1; not offered.
- **Regulations:** low-sensitivity personal data, no regulated industry, no children under 13. Privacy note in README and a short "How AI uses your data" note on the AI offer sheet; no formal GDPR/CCPA program in v1.
- **Google API Services User Data Policy:** Syncore uses Google user data only to provide its Calendar sync feature, does not sell data, does not use it for advertising, and does not use it to train AI models.

### 4.5 Testing Strategy

| Level | What it covers | Tool | Target |
|---|---|---|---|
| Unit (app) | `taskRules`, date helpers, calendar payload builder, validation, theme contrast, error mapping | Jest (`jest-expo`) | 100% of branches in `taskRules` and payload builder; all listed unit tests pass |
| Component (app) | Wizard, offer sheet, TaskCard, Task form, Calendar agenda, Settings confirmations | Jest + React Native Testing Library | All P0 UI states in TEST-5, TEST-6, TEST-9, TEST-10, TEST-11, TEST-14, TEST-15 |
| Worker unit/integration | Every API endpoint, auth, validation, retries, KV encryption, rate limits, OAuth state, Calendar sync | Vitest with `@cloudflare/vitest-pool-workers`; mocked Groq/Google fetch | All endpoints and all listed Worker tests pass, no real external calls |
| Rules tests | Owner-only reads/writes; cross-user denial; unauthenticated denial; unknown subcollections denied | `@firebase/rules-unit-testing` + Firestore emulator | All rules cases in TEST-4 pass |
| End-to-end | Full P0 flows on phone in Expo Go | Manual script in Phase 8 (`docs/test-log.md`) | All flows pass on at least one physical phone |
| Security | Token secrecy, auth failures, input limits, prompt injection validation, secret scan | Vitest, grep/secret scan, manual review | All SEC items verified; no Critical/High open |
| Performance | AI latency, screen loads, query counts | Worker timing logs, manual stopwatch, Firestore usage | Meets NFR-1, NFR-4 |
| Accessibility | Contrast, labels, dynamic text, touch targets | Contrast unit test + device screen reader/manual checklist | Core screens pass |

### 4.6 Test Cases

**TEST-1: Email/password account flow**
- **Covers:** US-1, API: Firebase Auth, SEC-1, SEC-2, SEC-4
- **Preconditions:** signed out, valid Firebase config.
- **Steps:** register with name/email/password; sign out; sign in with wrong password; sign in with correct password; request password reset for existing and unknown email.
- **Expected:** account and `users/{uid}` created; wrong password inline generic error; correct sign-in opens Today; reset shows same neutral message in both cases.
- **Type:** Component + manual Expo Go.

**TEST-2: Google sign-in and account collision**
- **Covers:** US-1, FR-2, A5
- **Preconditions:** Google provider enabled; Expo Go on phone; Google test account.
- **Steps:** tap Continue with Google and consent; cancel consent; sign in with Google using an email that already has an email/password account.
- **Expected:** consent signs in and opens Today; cancel returns silently to Sign in; collision shows "Sign in with your password instead" with no crash.
- **Type:** Manual Expo Go + unit mapping test.

**TEST-3: Task rules unit suite**
- **Covers:** US-2, US-5, FR-4, FR-8
- **Steps:** test `withCompletion` for zero-subtask task; `withSubtasks` for none/some/all done; `toggleAllSubtasks`; `placeSubtask` on add; priority change; reorder within same group; reject cross-group reorder; AI normalization sorting; estimate and title validators; dueTime-without-dueDate validator; date helpers for Today/month/year boundary.
- **Expected:** all assertions pass; ordering invariant High before Medium before Low holds; `completedAt` set and cleared correctly.
- **Type:** Unit.

**TEST-4: Firestore ownership rules**
- **Covers:** US-2, US-6 to US-9, SEC-3, SEC-8, FAIL-6
- **Steps:** with emulator, user A creates profile, project, task; user A reads/updates/deletes them; user B tries to read/update/delete A's docs; anonymous tries to read/write; user A tries an unknown subcollection.
- **Expected:** A succeeds; B and anonymous denied; unknown subcollection denied.
- **Type:** Rules test.

**TEST-5: AI offer Yes/No behavior**
- **Covers:** US-3, FR-5, FAIL-5
- **Steps:** render Task Detail after new task save with mocked aiService; tap No; render again; tap Break down with AI; render for task with existing subtasks.
- **Expected:** sheet appears for empty-subtask task; No closes and calls aiService zero times; Yes navigates to wizard; no offer/button when subtasks exist.
- **Type:** Component.

**TEST-6: Five-question wizard**
- **Covers:** US-4, FR-6, FAIL-1, FAIL-18
- **Steps:** mock 5 questions; select options; use Back; choose Something else with blank and filled text; close with answers and confirm/cancel; simulate request failure, retry, success; use fake timers for auto-advance.
- **Expected:** progress shows 1 of 5 through 5 of 5; auto-advance fires only for option taps; Back preserves answers; Next disabled for blank custom; close confirms only when answers exist; Question 5 shows Build my checklist; no answer advance is possible without selection.
- **Type:** Component.

**TEST-7: Worker questions endpoint**
- **Covers:** US-4, API-2, SEC-8, SEC-13, FAIL-1, FAIL-7, FAIL-9
- **Steps:** call with missing/invalid/wrong-aud/expired token; valid token with mocked Groq returning 5 valid questions; mocked Groq returning 4 questions then valid; mocked Groq invalid twice; mocked Groq 429; oversized body; injected task title.
- **Expected:** 401 for bad tokens; 200 with exactly 5 normalized questions for valid output; retry once then success; 502 AI_UNAVAILABLE after second invalid; 429 AI_BUSY with Retry-After; 413 for oversize; injected title still yields schema-valid questions only.
- **Type:** Worker test.

**TEST-8: Worker breakdown endpoint**
- **Covers:** US-5, API-3, FAIL-1, FAIL-2, FAIL-7
- **Steps:** valid request with mocked 4 subtasks out of priority order; missing or extra answer; answer over 120 chars; mocked Groq returning 2 subtasks; returning 8 subtasks; returning invalid priority; second valid retry.
- **Expected:** exactly 5 answers required; valid output is sorted High, Medium, Low and preserves order inside priority; invalid counts retried once then 502; subtasks limited to 3 to 7; estimates 5 to 240; no task writes happen in Worker.
- **Type:** Worker test.

**TEST-9: Checklist UI behavior**
- **Covers:** US-5, FR-8, FAIL-2, FAIL-5
- **Steps:** render task with High/Medium/Low subtasks; tick one; tick all; edit title/priority/estimate; add subtask; attempt 31st; move item inside group; change priority; delete last subtask; simulate failed save.
- **Expected:** groups render High then Medium then Low; progress and status update; move up/down disabled at group edges; moving across groups only via priority change; 31st blocked with message; failed save reverts change and shows toast.
- **Type:** Component + unit.

**TEST-10: Today, All Tasks, Projects states**
- **Covers:** US-6, US-7, US-8, FR-9 to FR-11, FAIL-21
- **Steps:** render each screen with loading, empty, error, populated fixtures; change filters; delete project with tasks using mocked batch.
- **Expected:** skeletons, empty CTAs, Retry, counts, progress bars, filter results, and unassigned tasks after project delete all match specs; tasks are never deleted by project delete.
- **Type:** Component + unit (service batch payload).

**TEST-11: Calendar agenda**
- **Covers:** US-9, FR-12
- **Steps:** render month with tasks on several days; change selected day; empty day; month with no tasks; press Add task on empty day; change month over year boundary.
- **Expected:** dots match due dates; timed tasks sorted by time on rail; no-time tasks under Anytime; empty CTA opens New Task with selected date; month/year range correct.
- **Type:** Component + unit date helpers.

**TEST-12: Google OAuth connect flow (Worker)**
- **Covers:** US-10, API-4, API-5, API-6, FAIL-10, FAIL-12, FAIL-13
- **Steps:** start connect with valid token; inspect URL params and state record; simulate callback success with mocked Google token exchange, id_token email, calendar create; inspect KV creds (must be ciphertext); poll status as same user and as another user; replay callback; expire state; simulate access_denied; reuse existing calendarId on reconnect.
- **Expected:** URL has exact scope, offline access, prompt consent, redirect, state; callback stores encrypted creds and connected state; other user gets 404; replay and expired state fail with HTML 400; denied sets error state; reuses calendarId when creds existed; no plaintext refresh token anywhere in KV.
- **Type:** Worker test.

**TEST-13: Calendar sync and disconnect (Worker)**
- **Covers:** US-10, API-7, API-8, API-9, FAIL-13, FAIL-14, FAIL-15, FAIL-23
- **Steps:** upsert without eventId (find none, insert); with eventId (patch); patch 404 then find existing (adopt) or insert; all-day payload; timed payload; delete 200 and 404; missing creds; invalid_grant; client attempts to send calendarId or bad eventId; connection invalid_grant; disconnect without delete; disconnect with deleteCalendar true and Google failure; connection endpoint.
- **Expected:** correct Google paths/bodies; stored calendarId always used; all-day uses date and exclusive next-day end; timed uses ISO start/end; 409 codes for not connected/reconnect; delete 404 success; 502 keeps creds on failed calendar delete; cached creds preserved on invalid_grant so reconnect can reuse; tokens and email absent from responses/logs.
- **Type:** Worker test.

**TEST-14: App Calendar sync state machine**
- **Covers:** US-10, FR-14, FAIL-19
- **Steps:** with mocked Worker and Firestore, toggle on without due date; toggle on while disconnected; toggle on connected; edit synced task; edit completion/subtasks only; simulate sync error and Retry; toggle off success/failure; remove due date while synced; delete synced task success/failure.
- **Expected:** toggle disabled without date; connect prompt when disconnected; pending then synced; update only on synced fields; no sync call for completion/subtask edits; error state shows Retry; turning off removes event before clearing flags; delete blocked on event-delete failure; task source of truth.
- **Type:** Component + service unit.

**TEST-15: Settings, theme, and account deletion**
- **Covers:** US-11, FR-15, FR-20, FAIL-16, FAIL-11
- **Steps:** change display name valid/invalid; switch themes and remount; render connect/disconnect states; delete account with mocked re-auth success/cancel; Worker cleanup failure; Firestore batch failure; success path order.
- **Expected:** name updates Auth + profile; theme persists; connection copy accurate; cancelled re-auth does nothing; cleanup/Firestore failure stops deletion with Retry and no Auth delete; success order is re-auth, Worker cleanup, Firestore delete, Auth delete; error messages match copy table.
- **Type:** Component + service unit.

**TEST-16: Worker auth and limits**
- **Covers:** API-2, API-4, SEC-4, SEC-8, SEC-11, FAIL-7, FAIL-8
- **Steps:** unsigned, tampered signature, expired, wrong issuer, wrong audience, empty sub; 20 AI question starts then 21st; KV read/write throw on rate check; connect starts over hourly limit.
- **Expected:** all invalid tokens 401; 21st AI start 429 with Retry-After; KV failure logs warning and allows request; connect limit 429; no external calls made for unauthorized requests.
- **Type:** Worker test.

**TEST-17: Token and secret handling**
- **Covers:** SEC-9, SEC-14, FAIL-10, FAIL-11
- **Steps:** encrypt/decrypt sample creds and assert ciphertext differs from plaintext and roundtrips; grep KV captured values for refresh token text; grep repo for `gsk_`, private keys, real token patterns; check `.env.example`/`.dev.vars.example` values are empty or safe placeholders; inspect Worker responses for secrets.
- **Expected:** roundtrip passes; no plaintext token in KV, responses, or logs; no real secret in tracked files; sample token never appears in snapshots.
- **Type:** Worker unit + repo secret scan.

**TEST-18: Error mapping and copy**
- **Covers:** NFR-1, NFR-3, FAIL-22, FAIL-24
- **Steps:** map each Worker/app error code to UI copy and retry behavior in unit tests; simulate offline, 20 s timeout, AI_BUSY, AI_UNAVAILABLE, CALENDAR_NOT_CONNECTED, CALENDAR_RECONNECT_REQUIRED, CALENDAR_UPSTREAM_ERROR.
- **Expected:** every code has a title, body, and primary action matching Doc 3 copy table; no raw error text shown; task data preserved in every case.
- **Type:** Unit + component.

**TEST-19: Manual Expo Go end-to-end script**
- **Covers:** US-1 to US-12, all FLOW-1 to FLOW-8
- **Preconditions:** physical phone with Expo Go; Metro running; Worker staging URL; Google test account; Groq key.
- **Steps:** execute flows in Doc 5 Phase 8 manual script: register, sign out/in, Google sign-in, create task and decline AI, create task and complete 5-question breakdown, edit/tick checklist, projects, calendar, connect Google Calendar, sync/update/remove event, disconnect, delete account, toggle both themes, offline behavior.
- **Expected:** all steps match acceptance criteria; screenshots or notes saved in `docs/test-log.md`; any defect logged with severity and FAIL ID.
- **Type:** Manual E2E on device.

**TEST-20: Theme contrast and accessibility**
- **Covers:** NFR-5, FR-17, US-6, US-11
- **Steps:** run contrast unit test over defined foreground/background token pairs; manually inspect core screens with screen reader and largest text on device; check touch targets.
- **Expected:** contrast targets met (body ≥ 4.5:1, strong borders ≥ 3:1, on-accent ≥ 4.5:1, semantic pill text ≥ 4.5:1); labels read correctly; no clipped core content at 200% text; targets ≥ 44 pt.
- **Type:** Unit + manual.

### 4.7 Test Data and Environments

- **Automated tests:** Worker tests mock all `fetch` calls to Groq and Google; no real network. App component tests use fixed fixtures in `src/features/**/__fixtures__` or inline builders. Rules tests use the Firestore emulator with project ID `demo-syncore-rules`.
- **Firestore emulator seed:** `firebase/seed.mjs` targets the emulator only (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`), creates a fixed local user `dev@syncore.local` with password from env `SEED_PASSWORD` (required; no default), plus 2 projects and 6 tasks with fixed IDs. Running twice overwrites the same IDs; no duplicates. Never run against production.
- **Device testing:** owner's phone with Expo Go; latest stable Expo SDK; staging Worker for smoke tests, production Worker for release gate. A second phone/account is optional for cross-user rules verification; emulator rules tests cover ownership automatically.
- **Test logs:** manual run notes in `docs/test-log.md` created in Phase 8; no personal data beyond test account.

### 4.8 Quality Gates

- [ ] `npm run lint`, `npm run typecheck`, `npm test` pass in app root.
- [ ] `npm test` and `npm run typecheck` pass in `worker/`.
- [ ] Firestore rules tests pass when emulator is available; if Java is unavailable, rules deploy dry-run succeeds and manual two-account check is recorded as a known gap before release.
- [ ] No High or Critical dependency vulnerability open in production dependencies.
- [ ] All P0 acceptance criteria verified with TEST-1 to TEST-20.
- [ ] No secret in tracked files or git history; `.env.example` and `.dev.vars.example` contain no real values.
- [ ] $0 spent; no billing enabled on Firebase, Cloudflare, Google, or Groq.

---

## 5. Deployment and DevOps

### 5.1 Environments

| Environment | Purpose | URL / runtime | Data |
|---|---|---|---|
| Local | Build and test | Expo Go + Metro; local Worker `http://127.0.0.1:8787`; Firebase project `syncore` or emulators for tests | Test tasks; no real user data required |
| Staging | Pre-release smoke tests | Expo Go + Worker `https://syncore-ai-staging.<subdomain>.workers.dev`; same Firebase project `syncore` | Test account and test tasks only |
| Production | Owner's real use | Expo Go + Worker `https://syncore-ai.<subdomain>.workers.dev`; Firebase project `syncore` | Real owner data |

There is no staging Firebase project: staging and production share Firebase `syncore` to keep setup free and simple. Staging Worker has separate KV namespace and secrets so Calendar connections are isolated. The app switches Worker URL through `EXPO_PUBLIC_WORKER_URL`.

### 5.2 Local Setup

Prerequisites: Windows 10/11, Node.js 22 LTS or newer, npm, Git, phone with Expo Go, Cloudflare account, Firebase/Google account, Groq account, optional Java 17 for Firestore emulator tests. No Docker, no paid tools.

```powershell
cd C:\Projects\syncore
npm install
Copy-Item .env.example .env
cd worker
npm install
Copy-Item .dev.vars.example .dev.vars
npx wrangler dev
```

In a second terminal:

```powershell
cd C:\Projects\syncore
npx expo start
```

Then scan the QR code with Expo Go on the phone. Full owner setup (Firebase, Google Cloud, Groq, Cloudflare secrets) is documented step by step in `README.md` and repeated in Phase 9. Common problems: phone and PC on different networks (use `npx expo start --tunnel`); missing env names (config error names the variable); port 8081 or 8787 busy (close the old process); Google sign-in redirect mismatch (check the Expo proxy redirect URI in README); Expo Go SDK mismatch (upgrade Expo Go and use latest stable SDK).

### 5.3 Build and Release Process

- **App build:** no standalone artifact in v1. Checks: `npx expo-doctor`, `npm run lint`, `npm run typecheck`, `npm test`. Run with `npx expo start`.
- **Worker build:** `cd worker && npm run typecheck && npm test && npx wrangler deploy` (add `--env staging` if staging config is used).
- **Firebase deploy:** `npx firebase-tools deploy --only firestore:rules,firestore:indexes --project syncore` (or `npm run firebase:deploy` wrapper).
- **Output:** Worker URL, deployed rules and indexes, Expo Go app served by Metro.
- **Versioning:** semantic versioning `0.1.0` for v1, shown in Settings About; Worker version printed in `/health` data `version`.
- **Release checklist:** all quality gates pass; Worker deployed to staging and smoke-tested; app `.env` points to production; Worker prod secrets set; Firebase rules/indexes deployed; Google OAuth redirect URIs include production and staging callbacks; owner test account added in OAuth Testing; manual TEST-19 run in Expo Go; tag `v0.1.0`; update PRD measurement log.

### 5.4 CI/CD Pipeline

CI is optional and free via GitHub Actions when the repo is pushed to GitHub. Local commands remain the source of truth.

| Stage | Trigger | Actions | Failure behavior |
|---|---|---|---|
| App checks | Push / pull request | `npm ci`, lint, typecheck, app tests | Block merge / stop pipeline |
| Worker checks | Push / pull request | `npm ci` in `worker`, typecheck, Worker tests | Block merge / stop pipeline |
| Rules checks | Push / pull request | Start Firestore emulator, run rules tests | Block merge / stop pipeline |
| Deploy staging | Manual workflow_dispatch | Wrangler deploy to staging using repository secret `CLOUDFLARE_API_TOKEN` | No production change |
| Deploy production | Manual approval / tag | Wrangler deploy to production; deploy Firebase rules/indexes; run `/health` | Revert to previous Worker version and rules from git |

No paid CI minutes are required: use GitHub free tier for public repos or stay within the private repo allowance; if GitHub is not used, run the same commands locally.

### 5.5 Infrastructure

- **Hosting:** Cloudflare Worker `syncore-ai` (production), `syncore-ai-staging` (staging), both Workers Free; Firebase project `syncore` Spark; Expo Go app served by Metro on the owner's PC.
- **Database hosting:** Cloud Firestore in production mode in the Firebase project's default region (choose the region closest to the owner; no paid multi-region).
- **Domain, DNS, SSL:** free `*.workers.dev` hostname and Firebase domains; TLS provided by Cloudflare and Google; no custom domain.
- **CDN / caching:** none configured; API responses are `Cache-Control: no-store`.
- **Estimated monthly cost:** $0 while inside free tiers. No billing account is added.

### 5.6 Database Operations

- **Rules and indexes:** deployed from `firebase/firestore.rules` and `firebase/firestore.indexes.json` with Firebase CLI. Rollback by checking out the previous commit and redeploying. Emulator validates rules locally before deploy.
- **Migrations:** N/A: Firestore is schemaless; app changes tolerate missing optional fields with defaults.
- **Backups:** N/A on Spark: managed Firestore backups/exports require billing. Accepted risk in PRD 5.5; owner is warned in README. Rollback plan for bad app data writes is manual correction in Firebase console for small data volumes.
- **Connection limits:** Firestore SDK manages connections; app uses one default Firebase app instance; Worker does not connect to Firestore.

### 5.7 Monitoring and Logging

| ID | What | How | Alert when |
|---|---|---|---|
| DEP-1 | Uptime | `GET /health` manual check or free external monitor | Non-200 or timeout for 2 checks |
| DEP-2 | Errors | Worker JSON logs via `wrangler tail` and Cloudflare dashboard | Repeated 5xx, 401 spikes, or `CALENDAR_UPSTREAM_ERROR` |
| DEP-3 | Performance | Worker logs include `durationMs` per request; Cloudflare analytics | AI p95 above 10 s or error rate above 5% in a session |
| DEP-4 | Free-tier usage | Firebase console usage, Cloudflare analytics, Groq console, KV usage; weekly review | Any quota above 70% of daily free allowance |

- **Log format:** single-line JSON with `requestId`, `method`, `path`, `status`, `durationMs`, `uidHash`, `errorCode`; no bodies, tokens, emails, or task text.
- **Retention:** Cloudflare Workers logs retention on free plan (short window); no external log service. Local dev logs only in terminal.
- **Alerting:** no paid alerting; owner checks dashboards weekly and after errors. `/health` returns `{ status:"ok", version:"0.1.0" }`.

### 5.8 Backup, Recovery, and Rollback

- **Backup targets and frequency:** N/A: no managed Firestore backups on Spark; Google Calendar events remain in the user's Google Calendar independently; KV creds can be recreated by reconnecting Google.
- **Recovery time objective (RTO):** best effort; Worker rollback under 5 minutes; account data recovery not guaranteed on Spark.
- **Recovery point objective (RPO):** N/A: no backups; accepted $0 limitation.
- **Rollback procedure:** Worker: `npx wrangler deployments list` then `npx wrangler rollback [deployment-id]`. Rules/indexes: redeploy previous git version. App: git revert to previous commit and reload in Expo Go. KV: disconnect/reconnect Google Calendar to recreate creds; lost token data requires reconnect.
- **Bad app release:** no published binary; revert commit and restart Metro; users on Expo Go get the reverted bundle on reload.

### 5.9 Operational Runbook

- **App blank or cannot connect in Expo Go:** confirm PC and phone networks or use `--tunnel`; confirm Metro is running; reload in Expo Go; check `EXPO_PUBLIC_WORKER_URL`.
- **Worker 401 on every request:** Firebase ID token expired or project mismatch; sign out/in on app; confirm `FIREBASE_PROJECT_ID` matches `EXPO_PUBLIC_FIREBASE_PROJECT_ID`.
- **AI_BUSY or AI_UNAVAILABLE:** wait for Groq free-tier reset or retry; check Groq console for model availability and rate limits; confirm `GROQ_MODEL`; task remains saved.
- **AI_DAILY_LIMIT_REACHED:** wait until next UTC day; cap is 20 breakdown starts per user; raise `AI_DAILY_LIMIT` only if Groq quota allows.
- **Calendar reconnect required:** Google token revoked or expired; Settings > Connect Google Calendar again; Worker reuses stored `calendarId` when creds still exist.
- **Calendar sync 502:** Google API timeout or outage; retry from Task Detail; if persistent, check Cloudflare logs and Google Cloud status.
- **KV write limit reached:** rate limits fail open and log warning; Google connect callbacks may fail until KV resets; avoid repeated connects; no charge.
- **Firestore quota hit:** reads/writes fail; wait for daily reset; review query usage; no charge.
- **Leaked secret:** rotate Groq key, Google client secret, and `TOKEN_ENCRYPTION_KEY`; redeploy Worker; disconnect/reconnect Google Calendar because old encrypted creds cannot be decrypted with a new key; remove leaked value from git history if committed.
- **Phone lost or app reinstalled:** sign in again; data stays in Firestore; Google connection remains until disconnected in Settings or Google account.

---

## 6. Implementation Plan

### 6.1 Milestones

| Milestone | Deliverable | Covers (PRD / TRD IDs) | Done when |
|---|---|---|---|
| M1: Foundation (Phase 1) | Runnable Expo Go shell + Worker `/health` + theme + brand assets + tests + README | TRD 2.5, 2.6; US-12; A11 | App opens in Expo Go, test passes, `wrangler dev` `/health` returns 200, lint/typecheck pass |
| M2: Data (Phase 2) | Firestore rules/indexes, pure task rules, services, rules tests, seed | TBL-1 to TBL-3; Q-1a to Q-7; SEC-3, SEC-8 | Rules tests pass; `taskRules` tests pass; emulator seed runs twice with no duplicates |
| M3: Auth (Phase 3) | Email/password + Google sign-in, auth gate, profile, sign out | US-1; API: Firebase Auth; SEC-1, SEC-2, SEC-4 | Both auth methods work in Expo Go; auth component tests pass |
| M4: Worker AI (Phase 4) | Auth verification, `/v1/ai/questions`, `/v1/ai/breakdown`, Groq client, validation, rate limits | US-4, US-5 (server); API-2, API-3; SEC-8 to SEC-14 | Worker tests pass; mock Groq tests cover retries, invalid output, 429, limits |
| M5: Task core UI (Phase 5) | Today, All Tasks, New/Edit, Task Detail, Projects, Calendar | US-2, US-6 to US-9; FR-3, FR-4, FR-9 to FR-12 | CRUD, filters, projects, calendar work in Expo Go; component tests pass |
| M6: AI flow UI (Phase 6) | Offer sheet, wizard, checklist display/editing, Worker integration | US-3, US-4, US-5; FR-5 to FR-8 | Yes/No flow works end to end in Expo Go; tests pass |
| M7: Google Calendar (Phase 7) | Worker OAuth, connect/status/connection/sync/disconnect, app connect and task toggle, cleanup | US-10, US-11 (Calendar parts); API-4 to API-9; FR-13, FR-14, FR-20 | Real event create/update/delete in Syncore calendar; Worker tests pass |
| M8: Hardening and tests (Phase 8) | Accessibility, all states/copy, security review, full tests, manual E2E, failure register closure | SEC-1 to SEC-15; TEST-1 to TEST-20; FAIL register | All quality gates pass; 0 Critical/High open |
| M9: Deployment (Phase 9) | Production Worker, Firebase rules/indexes, OAuth config, Expo Go smoke test, release notes | DEP-1 to DEP-4; NFR-9 | Smoke test passes against production; $0 confirmed; README final |

### 6.2 Technical Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Expo AuthSession Google flow differs by SDK version or Expo Go proxy behavior | Medium | High | Phase 3 starts with a minimal sign-in spike on phone; pin SDK; README documents exact Google redirect URI; fallback is a Worker-hosted Google sign-in bridge like Calendar OAuth if the hook cannot work |
| Groq JSON output unstable | Medium | Medium | Strict Zod schema, one retry, low temperature, JSON object mode, task unchanged on failure |
| Google Calendar OAuth scope blocked in Testing mode | Low | High | Enable Calendar API; add exact scope to consent screen; add test user; test with owner account in Phase 7; public launch waits for verification |
| KV free write limit hit by rate counters | Medium | Medium | Fail-open on KV errors; cap counters; connect starts rare; monitor usage weekly |
| Firestore free read quota exceeded at 1,000 users | Low at launch | High | Lean queries, limits, one-time fetches; monitor usage; degrade with message, never enable billing |
| Expo Go standalone usage limits (no home-screen icon, PC must run Metro) | High | Medium | Documented in PRD and README; optional free local Android APK in v2 |
| Owner setup errors in Firebase/Google Cloud console | Medium | Medium | Step-by-step README with exact console paths, redirect URIs, and verification commands; Phase 9 checklist |
| Date/time bugs across timezones | Medium | Medium | Local date strings, pure date helpers, tests around month/year/today boundaries |
| Lost KV creds or changed encryption key | Low | Medium | Reconnect Google reuses calendarId when creds exist; changed key requires disconnect/reconnect; no task data lost |

### 6.3 Definition of Done (Technical)

- [ ] Code committed with Conventional Commit messages and reviewed (self-review checklist or fresh reviewer pass).
- [ ] Tests written and passing for the task; no skipped tests on P0 logic.
- [ ] Security checks for the feature done per SEC list.
- [ ] `.env.example`, `.dev.vars.example`, and README updated when setup changes.
- [ ] Deployed to staging and verified in Expo Go where the phase has a device-visible change.
- [ ] Worker logs cover new endpoints without sensitive data.
- [ ] Traceability IDs in code comments or test names where useful; docs updated for any decision change.

---

# DOC 3: APP FLOW AND DESIGN BRIEF

## PART A: APP FLOW

### A1. Navigation Map

```
App launch
└── Auth gate (_layout.tsx)
    ├── Signed out -> (auth) stack
    │   ├── SCR-1 Sign in
    │   ├── SCR-2 Create account
    │   └── SCR-3 Forgot password
    └── Signed in -> root stack
        ├── (tabs) bottom tab navigator
        │   ├── Tab 1: SCR-4 Today
        │   ├── Tab 2: SCR-14 Calendar
        │   ├── Tab 3: Add (center raised button) -> SCR-6 New Task modal
        │   ├── Tab 4: SCR-11 Projects
        │   └── Tab 5: SCR-15 Settings
        ├── Pushed (outside tabs)
        │   ├── SCR-5 All Tasks            (from Today "See all")
        │   ├── SCR-8 Task Detail          (from any task card)
        │   ├── SCR-12 Project Detail      (from Projects card)
        │   ├── SCR-7 Edit Task modal      (from Task Detail)
        │   └── SCR-13 Project Editor modal (create or rename from Projects/Detail)
        ├── Overlays
        │   ├── SCR-9 AI Offer bottom sheet (on Task Detail after new task save)
        │   ├── SCR-16 Calendar Connect sheet + system browser
        │   └── SCR-17 Delete Account screen
        └── Full-screen modal
            └── SCR-10 AI Question Wizard (from offer or Task Detail)
```

Navigation rules:

- N-1: Startup shows a neutral cream splash with dog mark while Firebase restores session; never flash Sign in for a signed-in user.
- N-2: Bottom tabs are Today, Calendar, Add, Projects, Settings. Labels always visible. Order never changes.
- N-3: Add tab is not a route. It opens SCR-6 as a modal and keeps the current tab behind it.
- N-4: Task Detail, All Tasks, Project Detail, and editors push on the root stack with a back button. Auth screens are never reachable when signed in.
- N-5: AI Wizard is `presentation: "fullScreenModal"`; closing it returns to Task Detail. Task form, Project Editor, sheets, and confirmation dialogs use modal presentation.
- N-6: Every modal that can lose typed input (New Task, Edit Task, Project Editor, AI Wizard after an answer) asks before discarding.
- N-7: Deep links are accepted only for `syncore://` app routes used internally; no public web links and no auth callback deep link. OAuth results return through polling, not deep link (ADR-9); the callback page opens bare `syncore://` only to bring the installed app forward.
- N-8: System back on Android follows the same rule as the visible back control; on the first tab it exits only when no modal or sheet is open.

### A2. Flow Inventory

| Flow | Name | Screens | Entry | Exit | Related IDs |
|---|---|---|---|---|---|
| FLOW-1 | Register or sign in | SCR-1, SCR-2, SCR-3, SCR-4 | Launch signed out or Sign out | Today open | US-1, FR-1, FR-2 |
| FLOW-2 | Create task and answer AI offer | SCR-6, SCR-8, SCR-9 | Tap Add | Task saved; AI wizard open or sheet closed | US-2, US-3, FR-3, FR-5 |
| FLOW-3 | Five-question breakdown | SCR-10, SCR-8 | Offer Yes or "Break down with AI" | Checklist saved, or task unchanged | US-4, US-5, FR-6, FR-7 |
| FLOW-4 | Work the checklist | SCR-8, SCR-7 | Open task with subtasks | Done or edits saved | US-2, US-5, FR-4, FR-8 |
| FLOW-5 | Connect Calendar and sync task | SCR-15, SCR-16, SCR-8 | Settings Connect or task sync toggle | Event synced, synced off, or error shown | US-10, FR-13, FR-14 |
| FLOW-6 | Calendar browse and add from date | SCR-14, SCR-6, SCR-8 | Calendar tab | Task detail or New Task | US-9, FR-12 |
| FLOW-7 | Projects | SCR-11, SCR-12, SCR-13, SCR-6 | Projects tab | Project task list updated | US-8, FR-11 |
| FLOW-8 | Delete account | SCR-15, SCR-17 | Settings Delete account | Signed out with data removed, or stopped with Retry | US-11, FR-20 |

### A3. Detailed Flow Specifications

**FLOW-1: Register or sign in**
- Trigger: app launch with no valid session, or Sign out, or account deletion complete.
- Happy path: Splash (N-1) -> SCR-1 -> Create account or Continue with Google -> `users/{uid}` ensured -> Today (SCR-4).
- Decisions:
  - D1: Session valid? Yes -> Today; No -> Sign in.
  - D2: Google sign-in returns `account-exists-with-different-credential`? Show inline "An account already uses this email. Sign in with your password instead." and stay on SCR-1.
  - D3: Google consent cancelled or dismissed? Stay on SCR-1 with no error banner.
- Failure: offline shows "You're offline. Connect to the internet and try again." on the form; Firebase errors map through the copy table; submit button disabled while pending.
- Recovery: password reset always shows "If an account exists for that email, a reset link is on its way." regardless of result.
- Postconditions: `users/{uid}` exists with displayName (from registration name, Google name, or email prefix), email lowercase, calendar flags false until checked.

**FLOW-2: Create task and answer AI offer**
- Trigger: Add tab tapped, Project Detail "Add a task", or Calendar empty day "Add task".
- Happy path: SCR-6 opens with optional prefilled `projectId` or `dueDate` -> Save -> task created with empty subtasks -> Task Detail opens -> SCR-9 appears -> No closes sheet.
- Decisions:
  - D1: Valid title? No -> inline error, no write.
  - D2: AI offer on Yes -> push SCR-10; on No, backdrop, or swipe-down -> close only.
  - D3: Task already has subtasks (never true for new task) -> offer not shown; "Break down with AI" hidden.
- Failure: Firestore write fails -> form stays with entered values and an inline "Couldn't save task. Try again." with Retry; no Task Detail opens; no AI call.
- Postconditions: exactly one Firestore document created per confirmed Save; double-tap blocked by disabled pending state.
- Note: the offer is not shown again automatically for that task. If dismissed, Task Detail still shows "Break down with AI" while `subtasks.length == 0`.

**FLOW-3: Five-question breakdown**
- Trigger: SCR-9 "Yes, break it down" or Task Detail "Break down with AI".
- Happy path: SCR-10 opens -> loading skeleton while API-2 runs -> Question 1 of 5 -> answer -> auto-advance -> ... -> Question 5 -> "Build my checklist" -> loading skeleton -> API-3 -> 3 to 7 subtasks -> one Firestore update -> Task Detail with checklist -> toast "Checklist saved".
- Decisions:
  - D1: Question request fails -> error state with "Try again" and "Back to task".
  - D2: Answer selected -> advance after 250 ms unless custom text chosen; custom needs non-blank Next.
  - D3: Back -> previous question keeps its answer.
  - D4: Close tapped with zero answers -> closes immediately; with at least one answer -> confirm "Stop breaking down this task?" -> Stop closes and discards; Keep going returns.
  - D5: Build tapped -> button disabled and loading state; closing during loading aborts request and discards.
  - D6: Breakdown error/invalid output -> loading replaced by error with "Try again" (re-sends same 5 answers) and "Back to task"; task unchanged.
  - D7: Firestore save fails -> error panel "Checklist generated but not saved." with "Try again" (re-attempts save of in-memory list) and "Discard"; task unchanged if discarded.
- Postconditions on success: `subtasks` non-empty (3 to 7 AI items with UUIDs, `isDone=false`), status recomputed (`todo` if none done), `updatedAt` server timestamp; no other task fields changed.
- On any failure or discard: task document is byte-identical to before the wizard.

**FLOW-4: Work the checklist**
- Trigger: tick, edit, add, delete, priority change, or move on an existing task.
- Happy path: control changed -> optimistic UI -> Firestore update -> settled with no toast on success; failures revert and show toast "Couldn't save change. Try again."
- Rules: tick subtask -> recompute status/progress; tick task checkbox -> `toggleAllSubtasks`; edit opens inline fields or Subtask Editor sheet; add inserts at end of chosen priority group; priority change moves item to end of new group; up/down moves only inside same group; delete removes item; 31st add blocked with "A task can hold up to 30 subtasks."
- Last subtask deleted: task stays in current checkbox state; if status was `in_progress` it becomes `todo` unless the task checkbox is ticked, in which case status is `done` with `completedAt` kept/set (per US-5 edge case).
- Failure: revert optimistic state, keep scroll position, announce toast to screen reader.

**FLOW-5: Connect Google Calendar and sync task**
- Trigger: Settings > Connect Google Calendar, task sync toggle while disconnected, or Calendar Connect sheet.
- Happy path: SCR-16 -> API-4 returns URL + state -> open system browser -> Google consent -> API-5 creates/reuses Syncore calendar and stores encrypted creds -> browser shows "Syncore is connected. Return to the app." -> app polling (API-6 every 2 s, up to 5 min while foregrounded) sees `connected` -> upsert `users/{uid}` calendar flags and `calendarEmail` -> sheet shows "Connected as <email>" -> Done returns to origin screen.
- Decisions:
  - D1: Consent cancelled -> state `error` with `ACCESS_DENIED` -> sheet "Connection cancelled." with Try again and Close.
  - D2: Polling reaches 5 min or state `expired` -> "That connection attempt expired." with Try again and Close.
  - D3: Sheet closed while pending -> polling stops; state expires on its own; no partial Firestore change.
  - D4: App returns from background (AppState active) -> immediate status check if a connect is pending.
  - D5: API-7 says `needsReconnect` -> Settings shows "Reconnect needed" with Connect action; credentials stay in KV for calendar reuse.
- Sync toggle path: toggle on requires dueDate and connection; if disconnected, prompts connect first and then continues to sync on return; task saved with `calendar.enabled=true, syncStatus="pending"` -> API-8 upsert -> success stores `eventId`, `calendarId`, `syncStatus="synced"`, `lastSyncedAt`; failure stores `syncStatus="error"` and Task Detail shows Retry.
- Toggle off / clear due date / delete: call API-8 delete first; only on success apply local change; on failure keep local state and show Retry/cancel.
- Postconditions: one event per task in the Syncore calendar; app remains source of truth.

**FLOW-6: Calendar browse and add from date**
- Trigger: Calendar tab.
- Happy path: current month + today selected -> Q-2 month query -> dots on days with tasks -> select day -> agenda: timed tasks sorted by `dueTime` on rail, untimed under Anytime -> tap task -> Task Detail.
- Empty day -> "No tasks due this day" + "Add task" -> SCR-6 with `dueDate` prefilled.
- Month change -> prev/next arrows or horizontal month swipe -> Q-2 for new month; Today button returns to current month and selects today.
- Failure: loading skeletons for grid area and agenda; error state with Retry; stale month data cleared on month change to avoid wrong-day dots.

**FLOW-7: Projects**
- Trigger: Projects tab.
- Happy path: grid of CMP-18 cards with project name, task count, done count, progress bar, decorative tint from CMP tint mapper -> tap card -> Project Detail (Q-4) -> add task preselected -> task created with `projectId`.
- Create/rename: SCR-13 -> name 1 to 60 -> save -> Q-4 refetch.
- Delete: confirmation explains "Tasks in this project will be kept without a project." -> batch: query project tasks (Q-6) -> update each `projectId=null` in chunks of 400 with the project delete in the same batch commit pattern -> retry is idempotent (tasks with `projectId=null` simply get re-set to null or are excluded by fresh query).
- Failure: name validation inline; delete failure shows Retry and keeps project. After delete, Projects refetches with Q-4 and Project Detail is popped.

**FLOW-8: Delete account**
- Trigger: Settings > Delete account.
- Happy path: SCR-17 explains exactly what is removed (profile, projects, tasks, Syncore calendar and its events, stored Google credential, sign-in account) -> confirm -> re-auth if Firebase `requires-recent-login` (password prompt for email/password; Google re-consent for Google-only accounts) -> API-9 `{deleteCalendar:true}` -> delete Firestore tasks, projects, project docs then user doc (batched, chunk 400) -> delete Firebase Auth user -> clear local caches -> Sign in.
- Order is mandatory: Worker cleanup first, then Firestore, then Auth user.
- Failure: cancelled re-auth -> nothing deleted; Worker cleanup failure (502/network) -> stop with "Couldn't disconnect Google Calendar. Nothing was deleted. Try again."; Firestore failure -> stop before Auth delete, show Retry; Auth delete failure -> show Retry (data already gone, Auth retry completes deletion).
- Note: Firestore cleanup runs from the client because Cloud Functions are not available at $0. If the app closes after Worker cleanup but before Firestore cleanup, the user can sign in again and repeat deletion; Worker cleanup is idempotent.

### A4. State Machines

**Auth gate state**

| State | Shows | Allowed events | Next |
|---|---|---|---|
| bootstrapping | Splash with dog mark | session restored / none | signedIn / signedOut |
| signedOut | SCR-1 stack | successful sign-in or register | signedIn |
| signedIn | Tabs | sign out, account deleted | signedOut |
| deleting | SCR-17 progress | success / failure | signedOut / signedIn with error |

**Task status**

| Current | Event | Next | Side effect |
|---|---|---|---|
| todo / in_progress | subtask ticked making all done | done | `completedAt = now` |
| todo / in_progress | subtask ticked making some done | in_progress | `completedAt = null` |
| in_progress | all subtasks unticked | todo | `completedAt = null` |
| done | any subtask unticked | in_progress if some done, todo if none done | `completedAt = null` |
| todo | zero-subtask checkbox ticked | done | `completedAt = now` |
| done | zero-subtask checkbox unticked | todo | `completedAt = null` |
| any | task checkbox on task with subtasks | all done -> done; otherwise all done -> done | `completedAt` set or cleared |
| any | last subtask deleted | keep task-checkbox state: ticked -> done; not ticked -> todo | `completedAt` set or cleared |

**Calendar sync per task**

| `syncStatus` | Meaning | Allowed next | Trigger |
|---|---|---|---|
| none | sync off | pending | toggle on with due date and connected |
| pending | request in flight or awaiting retry | synced / error | API-8 result |
| synced | event exists | pending (re-sync), none (removed) | field edit; toggle off or clear due date |
| error | last attempt failed | pending (Retry), none (turn off after successful delete) | Retry; toggle off |

**AI wizard state**

| State | Entry | Exit |
|---|---|---|
| loadingQuestions | Wizard opened | questionsReady / error |
| answering | Questions loaded | loadingBreakdown / closed |
| loadingBreakdown | Question 5 Build | resultReady / error |
| saving | Result returned | saved (close to Task Detail) / saveError |
| error | Any request failure | loadingQuestions (Retry) / loadingBreakdown (Retry) / saving (Retry) / closed |
| closed | Close, Stop, success | Task Detail unchanged or updated |

**Google connect sheet state**

| State | Shows | Next |
|---|---|---|
| idle | explanation + Connect with Google | starting |
| starting | spinner on button | waitingForConsent / error |
| waitingForConsent | "Finish in your browser" + Open browser again + Cancel | connected / denied / expired / error |
| connected | check icon + email + Done | closed (origin screen refreshed) |
| denied | cancelled copy + Try again + Close | starting / closed |
| expired | expired copy + Try again + Close | starting / closed |
| error | error copy + Try again + Close | starting / closed |

### A5. Screen Specifications

Shared rules for every screen: root uses `bg`; cards use `surface` with `border`; primary action is CMP-1 primary; every screen defines loading, error, empty (where relevant), pending, and disabled states; every tappable is at least 44 x 44 pt with an accessible label; all copy comes from B9. Skeleton = CMP-14.

**SCR-1: Sign in**
- Purpose: authenticate an existing user.
- Layout: top 96 pt cream area with CMP-26 dog mark (72 pt) over subtle `accent-soft` blob; app name "Syncore" in Display 32; tagline "Small steps, sorted."; form card with Email (CMP-3), Password (CMP-3, secure, show/hide CMP-2), primary "Sign in" (CMP-1), text link "Forgot password?"; divider "or"; secondary "Continue with Google" with Google G glyph; footer link "New to Syncore? Create account".
- States: idle; pending (button spinner, fields disabled); error banner CMP-13 above form for invalid credentials/offline; Google cancelled = idle no banner; Google collision = inline under Google button.
- Validation: email format on blur; password required; errors next to field.
- Actions: Sign in -> FLOW-1; Forgot -> SCR-3; Create account -> SCR-2; Google -> Expo AuthSession ID-token flow -> FLOW-1.
- Related: US-1, FR-1, FR-2, CMP-1/2/3/13/26, TEST-1, TEST-2.

**SCR-2: Create account**
- Purpose: register with email/password.
- Layout: back button; title "Create your account"; subtitle "One account for your tasks and checklists."; fields Display name, Email, Password (helper "At least 8 characters"), Confirm password; primary "Create account"; link "Already have an account? Sign in".
- States: idle; pending; inline errors; offline banner.
- Validation: display name trimmed 1 to 80; email valid; password 8 to 128; confirm matches. No password strength meter.
- Actions: submit -> create Auth user -> write `users/{uid}` -> Today. If profile write fails after Auth creation, retry profile write before navigating; never leave a signed-in user without a profile.
- Related: US-1, FR-1, TBL-1, TEST-1.

**SCR-3: Forgot password**
- Purpose: send reset email without revealing account existence.
- Layout: back to Sign in; title "Reset your password"; body "Enter your email and we'll send a reset link if an account exists."; Email field; primary "Send reset link"; after submit an inline success panel with "Back to sign in".
- States: idle; pending; success (neutral); error only for malformed email or offline.
- Validation: email format only.
- Related: US-1, FR-1, SEC-4, TEST-1.

**SCR-4: Today**
- Purpose: land on the tab and show what needs attention.
- Layout (scroll): header row with greeting "Good morning, <firstName>" (time-aware morning/afternoon/evening) and CMP-26 small dog mark avatar; full date "Monday, 21 December"; CMP-8 summary card on `surface` with "Today's progress", "<done> of <total> complete", progress bar, and mini stats Overdue count, Due today count; section "Overdue" (only if incomplete tasks with `dueDate < today`) with CMP-5 cards and a Danger CMP-6 "Overdue" marker; section "Today" with CMP-5 cards; link "See all tasks" -> SCR-5. Empty state when both sections empty: cream illustration area with dog mark, "Nothing due today.", "Add a task or enjoy the quiet." and primary "Add a task".
- Data: Q-1a (two owner-scoped queries for `status == "todo"` and `status == "in_progress"` with `dueDate < today`, ordered `dueDate` ascending, limit 50 each) and Q-1b (`dueDate == today`, limit 100) as defined in Doc 4; merged client-side. Progress counts include tasks due today that are done.
- States: skeleton (summary card + 2 task cards); error "Couldn't load today." + Retry; pull-to-refresh refetches on gesture; refetch on screen focus after mutations.
- Card content: checkbox (CMP-10) toggles completion optimistically; title 2 lines max; project chip with tint dot + name; CMP-6 priority pill; CMP-7 status badge when useful; due time chip when `dueTime` set; subtask progress "2/5" ; calendar sync icon (small cloud-check) when `calendar.enabled` and synced.
- Actions: tap card -> SCR-8; checkbox -> completion rules; See all -> SCR-5; Add -> SCR-6.
- Related: US-6, US-2, US-5, FR-9, Q-1a/Q-1b, CMP-5/6/7/8/10/14/15/16/26, TEST-10.

**SCR-5: All Tasks**
- Purpose: browse every task without search.
- Layout: header with back + title "All Tasks" + count "<n> tasks"; horizontal CMP-4 filter chips All, To do, In progress, Done; list of CMP-5 grouped by date label: Overdue, Today, Tomorrow, Upcoming (date header), No due date; sorting per Q-3 (dueDate asc nulls last, then priority High to Low, then createdAt desc).
- Filter state: `selected` chip gets accent fill, check icon, and bold label (not color alone); empty filter state text per filter (B9).
- Limit: 100 tasks; if query returns 100 show CMP-13 info banner "Showing the first 100 tasks. Finish or delete tasks to see the rest."
- States: skeleton rows; error + Retry; empty (no tasks at all) -> "No tasks yet." + "Add a task"; filter-empty variants.
- Actions: tap -> SCR-8; checkbox -> toggle completion.
- Related: US-7, FR-10, Q-3, TEST-10.

**SCR-6: New Task**
- Purpose: create a task with minimal required input.
- Presentation: modal sheet-style screen with grabber and Close.
- Layout: title "New task"; title field (required, autofocus, counter appears after 100 chars); notes multiline field with counter after 900; row with Due date (CMP-20 opens native date picker) and Due time (optional, disabled until due date set, helper "Add a due date first"); priority CMP-17 with High / Medium / Low (default Medium); project picker row (opens sheet listing Q-4 projects + "No project", shows tint dot); primary "Save task".
- If prefilled with project or due date, show chip/row prefilled and a note "Added to <project>" or date shown.
- States: idle; pending (Save disabled, spinner); validation inline; offline banner; dirty close -> CMP-12 "Discard this task?".
- Validation: title trimmed 1 to 120; notes ≤ 1000; dueTime only with dueDate; projectId must be currently loaded existing project or null.
- Actions: Save -> create doc -> open SCR-8 replacing modal and show SCR-9. Cancel/close -> discard confirm if dirty.
- Related: US-2, US-3, FR-3, CMP-1/3/12/13/17/20, TEST-19.

**SCR-7: Edit Task**
- Purpose: change task fields.
- Presentation: modal; same fields as SCR-6 prefilled plus "Save changes" primary and "Delete task" danger text action at bottom.
- Special rules: if task is calendar-synced (`calendar.enabled` and `syncStatus` synced or error or pending) and any synced field changes (title, notes, dueDate, dueTime), Save first updates Firestore then calls API-8 upsert; if Worker fails, task field changes remain saved and `calendar.syncStatus="error"` with a banner "Saved, but Google Calendar didn't update. Retry sync."; if the due date is cleared while sync is enabled, Save must first call API-8 delete; on success set `dueDate=null, dueTime=null, calendar.enabled=false, syncStatus="none", eventId=null, calendarId=null`; on failure block save with "Couldn't remove the Google Calendar event. Try again." (task stays unchanged).
- Delete: confirm CMP-12 "Delete this task? This can't be undone." If calendar event exists, delete event via API-8 delete first; on success delete doc and pop to previous list; on failure keep task and show "Couldn't remove the Google Calendar event. Task not deleted." with Retry.
- Priority or project or notes-only changes do not block on Calendar unless due fields or title/notes changed. Notes count as synced field. Project and priority are not sent to Google.
- Related: US-2, US-10, FR-3, FR-14, TBL-2, API-8, TEST-14.

**SCR-8: Task Detail**
- Purpose: single task workspace and checklist.
- Layout (scroll): header back + overflow menu (Edit, Delete); title block with task checkbox (CMP-10 large), title H1, CMP-6 priority pill, CMP-7 status badge, meta row (due date/time chip, project chip), notes paragraph (if any); progress card with "Checklist" heading, "<done> of <total> done" and CMP-8 bar; grouped checklist in High, Medium, Low sections (only groups with items shown) using CMP-9 rows; "+ Add subtask" ghost button (disabled at 30 with helper); if `subtasks.length == 0`: AI zone card with CMP-26 small dog, "Need a starting point?", "Five quick questions. About two minutes.", primary "Break down with AI" (hidden if... actually only hidden when subtasks exist); Calendar sync card CMP-25 with toggle row "Add to Google Calendar", helper text based on state (B9), sync status badge and Retry/Reconnect actions; bottom danger "Delete task".
- Subtask row: checkbox, title (tap to edit inline or Subtask Editor sheet), CMP-6 priority pill, estimate "25 min", move up/down CMP-2 buttons, overflow (Change priority, Delete). Moving up/down only reorders within group and is disabled at group edges (disabled state styled and labeled).
- Subtask Editor sheet: title (1 to 120), priority segmented CMP-17, estimate stepper/picker 5 to 480 in 5-minute steps, Save; used for add and edit. Estimate edit vs AI range: AI outputs 5 to 240; manual edits allowed 5 to 480.
- States: loading skeleton; error + Retry; pending on sync operations (toggle shows spinner, row disabled); toast on save failures; empty checklist state as AI zone.
- Overflow Delete follows SCR-7 delete rules.
- Related: US-2, US-3, US-5, US-10, FR-4/5/7/8/14, CMP-5/6/7/8/9/10/12/13/20/25, TEST-5, TEST-9, TEST-14.

**SCR-9: AI Offer**
- Purpose: ask once after saving a new task whether to break it down.
- Presentation: CMP-11 bottom sheet with grabber; scrim `#000000` at 40% light / 60% dark.
- Content: CMP-26 dog mark 48 pt inside `accent-soft` circle; title "Do you want to cut this task into subtasks?"; body "Five quick questions. About two minutes. Your task stays as it is if you say no."; privacy line "Only this task's title, notes, and your answers are sent to AI when you tap Yes."; primary "Yes, break it down"; secondary "No, keep it as is".
- States: default only; no loading; closes on backdrop or swipe-down which count as No.
- Behavior: No/backdrop/swipe -> close, zero network calls. Yes -> close sheet and push SCR-10. Open via Task Detail "Break down with AI" uses the same sheet.
- Related: US-3, FR-5, CMP-11/26, TEST-5.

**SCR-10: AI Question Wizard**
- Purpose: collect exactly five quick answers, then build checklist.
- Presentation: full-screen modal, header with Close (X), CMP-23 "Question 1 of 5" + 5-segment progress bar, optional task title ellipsized in header subtitle.
- Question body: prompt H2; CMP-24 option rows (radio-style, 2 to 4 options plus "Something else"); when "Something else" selected, CMP-3 appears with counter 120 and helper "Type a short answer"; single-select only. Tapping a built-in option marks it selected and advances after 250 ms on Q1 to Q4; Q5 instead shows the primary "Build my checklist", enabled once any option is selected. Choosing "Something else" reveals the field and a primary "Next" (Q1 to Q4) or "Build my checklist" (Q5), enabled only when the custom text is non-blank. Footer has ghost "Back" on Q2 to Q5.
- Loading questions state: header remains, body skeleton with 3 option placeholders and "Writing quick questions..."; error variant CMP-16 "Couldn't load the questions." + "Try again" + "Back to task".
- Loading breakdown state: full body skeleton checklist card, text "Building your checklist..." and subtext "Sorting the steps by priority."; no controls except Close (which aborts per D5).
- Error breakdown state: CMP-16 "Couldn't build your checklist." + body "Your task is unchanged." + primary "Try again" + secondary "Back to task".
- Save error state: "Checklist ready, but it wasn't saved." + "Try again" (saves in-memory list) + "Discard".
- States: as in A4 AI wizard state machine; animations respected with Reduce Motion (no slide, use fade).
- Related: US-4, US-5, FR-6, FR-7, API-2, API-3, FAIL-1/2/3/4/18/22, TEST-6.

**SCR-11: Projects**
- Purpose: browse project cards.
- Layout: header "Projects" + header CMP-2 plus button; 2-column grid of CMP-18 cards: tinted top band, project name (2 lines), "<done> of <total> tasks done", CMP-8; below grid optional "No project" summary row not needed. Empty state: dog mark, "No projects yet.", "Group related tasks into a simple project." + primary "New project".
- Data: Q-4 projects and Q-6 task counts per project. Counts require task docs; Q-6 fetches only `projectId` and `status` fields, up to 500 tasks per project, and aggregates client-side. Counts run for the first 20 projects only; when more than 20 projects exist, a Caption under the grid reads "Task counts show for the first 20 projects. Open a project to see its progress."
- States: loading skeleton grid; error + Retry; empty; pull-to-refresh.
- Actions: tap card -> SCR-12; plus -> SCR-13 create.
- Related: US-8, FR-11, Q-4/Q-6, CMP-8/15/16/18, TEST-10.

**SCR-12: Project Detail**
- Purpose: view and manage one project's tasks.
- Layout: back; tinted header band with project name H1, "<done> of <total> tasks done", CMP-8; overflow menu Rename, Delete project; task list (CMP-5 cards) from Q-7 ordered like All Tasks, each with checkbox; primary "Add a task" (or floating button consistent with style) -> SCR-6 with `projectId` prefilled.
- Delete: CMP-12 "Delete this project?" body "Tasks in this project will be kept without a project. This can't be undone." -> FLOW-7 batch; on success pop to SCR-11.
- States: loading; error + Retry; empty tasks "No tasks in this project yet." + "Add a task"; pending delete state.
- Related: US-8, FR-11, Q-6/Q-7, TEST-10.

**SCR-13: Project Editor**
- Purpose: create or rename a project.
- Presentation: modal (or bottom sheet on small screens); title "New project" or "Rename project"; Name field (1 to 60, counter after 50); primary "Create project"/"Save name"; when opened for rename, danger "Delete project" also available with the SCR-12 confirm copy.
- Validation: trimmed 1 to 60; duplicates allowed.
- States: idle, pending, inline error, dirty discard confirm.
- Related: US-8, FR-11, TEST-10.

**SCR-14: Calendar**
- Purpose: browse tasks by due date.
- Layout: header "Calendar"; month bar "<Month> <YYYY>" with prev/next CMP-2 arrows and "Today" pill; 7-column weekday labels (Mon..Sun device locale short); 6-row CMP-19 month grid where each cell shows day number, selected state (accent-filled circle with `on-accent` text), today ring, dot(s) under number when tasks exist (one accent dot, or dot plus "+n" for >3 tasks in text); below: selected date heading "Mon, 21 Dec" and agenda: timed tasks sorted ascending under a time rail (time on left in tabular numerals, CMP-5 compact card on right) and untimed tasks under "Anytime"; tasks completed remain listed with check icon and muted title.
- Empty day: "No tasks due this day." + "Add task" (prefills selected date).
- Month change: fetch Q-2 for the first to last day of the visible month only; adjacent-month cells show no dots.
- States: grid skeleton + agenda skeleton on first load; error + Retry for month fetch; month with no tasks shows grid without dots and selected day empty state; month-change loading uses subtle spinner in month bar and keeps previous grid dimmed then swaps atomically.
- Related: US-9, FR-12, Q-2, CMP-19, TEST-11.

**SCR-15: Settings**
- Purpose: profile, appearance, calendar connection, account.
- Layout: grouped list on `bg` with `surface` cards: Profile card (avatar circle with initial on `accent-soft`, display name, email read-only, "Edit name" -> inline sheet/field 1 to 80, Save); Appearance card (Theme CMP-17: System / Light / Dark; helper "System follows your phone setting"); Google Calendar card (status row with cloud icon, text connected email or "Not connected"; one-way note "Syncore is the source of truth. Changes in Google Calendar don't come back."; primary/secondary Connect or Disconnect; "Reconnect needed" state when API-7 says so); Account card (Sign out; Delete account in danger text); About row "Syncore 0.1.0" and links "How AI uses your data" (static sheet copy from B9) and "Privacy" static sheet (short plain-language summary from Doc 2 4.4).
- Data: on focus calls API-7 (Connection) unless offline; updates profile cache flags on result; `needsReconnect` shows reconnect; 502 keeps last known state with small warning "Couldn't check Google Calendar right now."
- Disconnect: confirm CMP-12 "Disconnect Google Calendar?" body "Tasks stay in Syncore. Events already in the Syncore Google Calendar stay in Google Calendar." -> API-9 `{deleteCalendar:false}` -> success sets profile false and shows toast "Google Calendar disconnected."; failure toast "Couldn't disconnect. Try again."
- Connect -> SCR-16. Delete account -> SCR-17. Sign out -> Firebase signOut + clear AppState -> SCR-1.
- Related: US-11, US-10, FR-13, FR-15, FR-20, API-7, API-9, TEST-15.

**SCR-16: Calendar Connect**
- Purpose: explain and run Google Calendar consent in the system browser with polling.
- Presentation: CMP-11 bottom sheet over Settings or Task Detail. Layout: dog mark + title "Connect Google Calendar"; 3 bullet rows with icons: "Syncore creates a separate calendar named Syncore.", "Tasks you turn on appear there, with Google Calendar's own reminders.", "Syncore is the source of truth. Edits in Google Calendar don't sync back."; scope note "Syncore asks to see and edit only the calendar it creates."; primary "Connect with Google"; secondary "Not now".
- During flow: state `waitingForConsent` replaces primary with "Waiting for Google..." spinner, body "Finish in your browser, then come back here.", secondary "Open browser again" (reopens same URL), ghost "Cancel".
- Connected: green check circle, "Connected", "<calendarEmail>", "Your Syncore calendar is ready." primary "Done" -> closes and invokes `onConnected` callback (origin refresh).
- Denied/expired/error: icon, title and body from B9, primary "Try again", secondary "Close".
- Polling: API-6 every 2 s, stops on connected/error/expired/5 min/close/background; resumes on AppState active.
- Related: US-10, FR-13, API-4/5/6, FLOW-5, TEST-12, TEST-19.

**SCR-17: Delete Account**
- Purpose: irreversible account deletion with clear explanation and staged progress.
- Presentation: pushed screen or full modal; back button disabled while deleting.
- Layout: warning icon in `danger-soft` circle; title "Delete your Syncore account?"; body "This permanently deletes:" list: "Your profile, projects, and tasks", "Your Syncore Google Calendar and every event in it", "Syncore's stored Google Calendar access", "Your sign-in account"; note "This can't be undone."; if connected, Google calendar will be deleted; primary danger CMP-1 "Delete everything"; secondary "Cancel".
- Progress state: 4-step checklist with live statuses: "Disconnecting Google Calendar", "Deleting tasks and projects", "Deleting profile", "Deleting sign-in account"; current step spinner, completed check, failed danger icon.
- Re-auth: if Auth requires recent login, show password field (email/password account) or "Verify with Google" (Google account) in a sheet before step 1; cancelling returns to confirm with nothing deleted.
- Failure state at step: error copy from B9, primary "Try again" restarts from failed step (steps already done are idempotent), secondary "Cancel" only before Auth deletion; after partial Firestore delete the user stays signed in and retry continues.
- Success: brief "Account deleted." then Sign in with toast.
- Related: US-11, FR-20, API-9, FLOW-8, SEC-9, TEST-15.

**Screen to component and token coverage**

| Screen | Components | Key tokens |
|---|---|---|
| SCR-1, SCR-2, SCR-3 | CMP-1, CMP-2, CMP-3, CMP-13, CMP-26 | `bg`, `surface`, `accent`, `accent-soft`, `text`, `text-muted`, `danger` |
| SCR-4 | CMP-5, CMP-6, CMP-7, CMP-8, CMP-10, CMP-14, CMP-15, CMP-16, CMP-26 | `surface`, `surface-2`, `accent`, `success`, `danger`, `warning` |
| SCR-5, SCR-7, SCR-8 | CMP-1, CMP-2, CMP-3, CMP-4, CMP-5, CMP-6, CMP-7, CMP-8, CMP-9, CMP-10, CMP-12, CMP-13, CMP-17, CMP-20, CMP-25 | `surface`, `border`, `accent`, `text-muted` |
| SCR-6, SCR-13 | CMP-1, CMP-3, CMP-12, CMP-13, CMP-17, CMP-20 | `surface`, `border-strong` focus, `accent` |
| SCR-9, SCR-11, SCR-16 | CMP-11, CMP-8, CMP-15, CMP-16, CMP-18, CMP-26 | `surface`, `accent-soft`, project tints |
| SCR-10 | CMP-14, CMP-16, CMP-23, CMP-24 | `surface`, `accent`, `accent-soft`, `border-strong` |
| SCR-14 | CMP-2, CMP-5, CMP-19 | `surface`, `surface-2`, `accent`, `accent-soft`, `border` |
| SCR-15, SCR-17 | CMP-1, CMP-3, CMP-12, CMP-13, CMP-17, CMP-25 | `surface`, `danger`, `danger-soft`, `success` |
| Global | CMP-21, CMP-22, CMP-26 | all theme tokens via `useTheme()` |

---

## PART B: DESIGN BRIEF

### B1. Brand and Creative Direction

- **Personality:** warm, calm, dependable, quietly playful. A helping hand, not a coach or a nag.
- **Visual idea:** "Dog Coat" — the coat of the owner's dog on a cream page. Caramel accent, cocoa ink, oat and honey surfaces, soft rounded cards. The dog is the mascot and the brand mark.
- **Primary theme:** Light. Dark is a full, equal variant built on warm espresso browns, never pure black or gray, with a honey accent that reads clearly on dark.
- **Reference merge:** layout density and dark dashboard/detail patterns from Image 1; light schedule/project card language and rounded calendar treatment from Image 2; dog head from Image 3 replaces the carabao mascot everywhere. No mint, pink, blue, or purple from the references. No rainbow calendar blocks: the calendar uses one accent dot and cream surfaces.
- **What to avoid:** generic Material blue, purple gradients, glassmorphism, neon, gradient text, emoji icons, uppercase tracked section labels, confetti, streak guilt, more than one accent color per screen, colorful project fills on large areas.
- **Signature moments:**
  1. Launch/auth: dog mark in a soft `accent-soft` glow over cream, app name in bold system display type.
  2. Today summary: one warm card with a smooth progress bar and the dog mark tucked in the header.
  3. Checklist arrival: High/Medium/Low groups slide-fade in once, with the dog mark beside "Checklist saved".
  4. Calendar: cream grid with a single caramel dot per due day; selected day is a filled accent circle.

### B2. Color Tokens

All components read only from semantic tokens; no raw hex in components except token definitions and the dog asset. Theme objects are `light` and `dark`.

**Core palette (confirmed)**

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#FFF9F0` | `#1C1511` | Screen background |
| `surface` | `#FFFFFF` | `#261D18` | Cards, sheets, inputs, tab bar |
| `surface-2` | `#F8EEDF` | `#33261F` | Nested surfaces, pressed rows, skeleton base, calendar day band |
| `border` | `#E8D7C0` | `#45352B` | Hairlines, card borders, dividers |
| `border-strong` | `#8F775E` | `#806856` | Input borders, focus-adjacent controls, checkbox outline, disabled toggle track |
| `text` | `#2A1E17` | `#FFF4E6` | Primary text and icons |
| `text-muted` | `#7A6557` | `#C9B5A1` | Secondary text, meta, placeholders, inactive tab icons |
| `accent` | `#A85A24` | `#F0B66E` | Primary fill, links, active tab, selection, progress fill |
| `on-accent` | `#FFFFFF` | `#2A1A0E` | Text and icons on `accent` |
| `success` | `#2F7D4F` | `#7ED9A3` | Success icons, synced badge icon, done check fill |
| `warning` | `#8A5A12` | `#F2C14E` | Warning icons, pending sync accents |
| `danger` | `#B23A3A` | `#FF9B8F` | Destructive actions, overdue text, error icons |

**Derived tokens**

| Token | Light | Dark | Use |
|---|---|---|---|
| `accent-soft` | `#F3DDC4` | `#3E2D21` | Dog mark badge, selected option background, info panels, today column tint |
| `accent-hover` | `#8A4719` | `#F7C88E` | Pressed primary fill; text/icon on `accent-soft` where `accent` fails contrast |
| `success-soft` | `#E3F2E8` | `#1F3A2A` | Success pill background, synced banner |
| `success-ink` | `#256B43` | `#7ED9A3` | Text/icon on `success-soft` |
| `warning-soft` | `#FBEBCB` | `#3D2F14` | Pending pill background |
| `warning-ink` | `#8A5A12` | `#F2C14E` | Text/icon on `warning-soft` |
| `danger-soft` | `#F9DEDC` | `#44211E` | Error pill and banner background, delete warning circle |
| `danger-ink` | `#B23A3A` | `#FF9B8F` | Text/icon on `danger-soft` |
| `on-danger` | `#FFFFFF` | `#2A1A0E` | Text/icon on `danger` fill |
| `neutral-soft` | `#F1E7D8` | `#33261F` | Neutral badge background (To do, Anytime) |
| `neutral-ink` | `#6B5748` | `#D8C3AE` | Text/icon on `neutral-soft` |
| `scrim` | `rgba(42,30,23,0.40)` | `rgba(0,0,0,0.60)` | Sheet and dialog backdrop |
| `focus-ring` | `#A85A24` | `#F0B66E` | Focus outline on inputs and controls |
| `shadow` | `#2A1E17` at 6% | none | Card elevation light only; dark uses borders |
| `skeleton-highlight` | `#FFF9F0` | `#45352B` | Shimmer highlight (static under Reduce Motion) |

**Project tints (decorative, 4)** — `projectTint(projectId)` picks index `hash(projectId) % 4`. Used only for the card's top band, the initial badge, and the project dot; never for text-heavy backgrounds.

| # | Name | Light base | Light ink | Dark base | Dark ink |
|---|---|---|---|---|---|
| 0 | Honey | `#F7E7B8` | `#6B4A0A` | `#3B3117` | `#F2C879` |
| 1 | Sage | `#DDEBCF` | `#34521F` | `#24351F` | `#A9D68F` |
| 2 | Terracotta | `#F3D6CC` | `#7A3324` | `#3F241E` | `#F2A792` |
| 3 | Taupe | `#E7DED2` | `#4D3B2C` | `#332A22` | `#D8C3AE` |

**Contrast verification (computed)**

| Pair | Light | Dark | Requirement |
|---|---|---|---|
| `text` on `bg` | 15.47:1 | 16.60:1 | ≥ 4.5:1 pass |
| `text-muted` on `bg` | 5.24:1 | 9.11:1 | ≥ 4.5:1 pass |
| `text-muted` on `surface-2` | 4.78:1 | 7.38:1 | ≥ 4.5:1 pass |
| `on-accent` on `accent` | 5.06:1 | 9.28:1 | ≥ 4.5:1 pass |
| `accent` on `bg` | 4.83:1 | 9.98:1 | ≥ 4.5:1 pass |
| `accent` on `surface` | 5.06:1 | 9.14:1 | ≥ 4.5:1 pass |
| `accent-hover` on `bg` | 6.70:1 | 11.68:1 | ≥ 4.5:1 pass |
| `accent` on `accent-soft` | 3.84:1 | 7.25:1 | Light passes only for icons/large shapes; use `accent-hover` for normal text on `accent-soft` |
| `border-strong` on `bg` | 4.04:1 | 3.46:1 | ≥ 3:1 pass |
| `border-strong` on `surface` | 4.23:1 | 3.17:1 | ≥ 3:1 pass |
| `on-danger` on `danger` | 5.90:1 | 8.25:1 | ≥ 4.5:1 pass |
| `success-ink` on `success-soft` | 5.56:1 | 7.27:1 | ≥ 4.5:1 pass |
| `warning-ink` on `warning-soft` | 5.02:1 | 7.75:1 | ≥ 4.5:1 pass |
| `danger-ink` on `danger-soft` | 4.64:1 | 6.97:1 | ≥ 4.5:1 pass |
| Honey ink on Honey base | 6.55:1 | 8.13:1 | ≥ 4.5:1 pass |
| Sage ink on Sage base | 7.11:1 | 7.92:1 | ≥ 4.5:1 pass |
| Terracotta ink on Terracotta base | 6.58:1 | 7.23:1 | ≥ 4.5:1 pass |
| Taupe ink on Taupe base | 7.98:1 | 8.25:1 | ≥ 4.5:1 pass |

Rules:

- C-1: Text never sits on `accent` unless it uses `on-accent`. Semantic text uses `*-ink` on `*-soft`.
- C-2: `border` is decorative separation only (no 3:1 claim). Interactive control outlines use `border-strong` or `accent`.
- C-3: State is never color alone: selected chips get a check icon + bold label; done tasks get check icon + strikethrough/muted title; errors get icon + text; sync states get icon + label.
- C-4: Theme switch is instant with no transition between palettes; System follows `useColorScheme()` and updates live.
- C-5: Theme preference persists in AsyncStorage key `syncore.theme` with values `system`, `light`, `dark`; default `system`; invalid stored value falls back to `system`.
- C-6: Status bar style is dark content on light bg, light content on dark bg; Android navigation bar uses matching bg where supported.
- C-7: Every contrast pair in this section is asserted by a unit test (`contrast.test.ts`, TEST-20); adding a token requires adding its pair.

### B3. Typography

System fonts only: iOS SF Pro (via `fontFamily` system default), Android Roboto. No downloaded fonts, no custom font assets. Weights limited to regular, medium, semibold, bold (mapped to platform font weights). Numbers on the calendar rail and estimates use `fontVariant: ["tabular-nums"]`.

| Style | Size / line height | Weight | Use |
|---|---|---|---|
| Display | 32 / 38 | bold | Auth "Syncore" wordmark, big empty-state headline |
| H1 | 28 / 34 | bold | Screen titles (Today greeting, All Tasks, Project name, Task Detail title) |
| H2 | 20 / 26 | semibold | Wizard question prompt, sheet titles, section headings |
| H3 | 17 / 24 | semibold | Task card title, project card name, list row titles |
| Body | 16 / 24 | regular | Notes, body copy, input text |
| BodySmall | 14 / 20 | regular | Secondary copy, helper text, agenda titles |
| Label | 14 / 20 | semibold | Buttons, chips, tabs, field labels |
| Caption | 12 / 16 | medium | Meta, counters, calendar weekday labels, badges |
| Numeric | 16 / 20 | semibold tabular | Time rail, estimates, progress counts |

Rules:

- T-1: Task titles clamp to 2 lines on cards, unlimited on Task Detail; project names clamp to 2 lines on cards. No control label truncates without an accessibility label carrying full text.
- T-2: Line height is explicit from the table; body copy never below 14 pt; caption never below 12 pt.
- T-3: Dynamic type is on with `maxFontSizeMultiplier = 2.0` for all text; layouts use flex/wrap, never fixed heights for text containers.
- T-4: Buttons use Label; links use Label or BodySmall semibold in `accent`; destructive text uses `danger`.
- T-5: No uppercase transformation; sentence case everywhere.

### B4. Spacing, Layout, Radius, Elevation

**Spacing scale:** 4, 8, 12, 16, 20, 24, 32, 48.

| Token | Value | Use |
|---|---|---|
| `space-1` | 4 | Icon-to-text gap in pills |
| `space-2` | 8 | Inner chip padding, tight stacks |
| `space-3` | 12 | Between form fields in a group, card inner gaps |
| `space-4` | 16 | Card padding, gap between cards |
| `space-5` | 20 | Screen horizontal padding |
| `space-6` | 24 | Section spacing, sheet padding top |
| `space-8` | 32 | Major sections, empty-state top |
| `space-12` | 48 | Auth hero bottom gap, empty-state bottom |

**Layout:**

- L-1: Screen horizontal padding 20 pt; content max width 560 pt and centered on wide phones/tablets (v1 is portrait phone; no tablet grid).
- L-2: Safe areas respected on all screens (top inset, bottom inset above tab bar/home indicator); keyboard avoids inputs (`KeyboardAvoidingView` behavior padding on iOS, height on Android).
- L-3: Minimum touch target 44 x 44 pt with at least 8 pt separation between adjacent targets; visual size can be smaller inside the hit area.
- L-4: Scrollable screens use `contentContainerStyle` bottom padding of 96 pt above tab bar; pushed screens without tabs use 32 pt plus safe area.
- L-5: Two-column grids use 12 pt gap: Projects, none other in v1.
- L-6: Test widths 360, 390, 430 pt; no horizontal page scroll; text wraps, never clips.

**Radius:**

| Token | Value | Use |
|---|---|---|
| `radius-sm` | 8 | Checkboxes, small inner elements, calendar dots, segmented-control thumbs |
| `radius-control` | 12 | Buttons, inputs, chips, task checkboxes (8 rounded square) |
| `radius-card` | 16 | Cards, summary panels, option rows |
| `radius-sheet` | 24 | Bottom sheet top corners, full-screen modal top corners (iOS) |
| `radius-full` | 999 | Pills, filter chips, dog badge circles, center Add button |
| `checkbox` | 8 | Rounded-square checkbox (CMP-10), size 24 pt visual inside 44 pt target |

**Elevation:**

| Level | Light | Dark | Use |
|---|---|---|---|
| E0 | none, `border` hairline | none, `border` hairline | Flat cards, inputs, list rows |
| E1 | shadow color `#2A1E17`, opacity 0.06, radius 12, offset (0, 4), Android elevation 2 | none; `border` + `surface` contrast | Task cards on `bg`, project cards, Today summary |
| E2 | shadow opacity 0.10, radius 20, offset (0, 8), elevation 6 | none; `surface-2` border | Center Add button, bottom sheets, dialogs |

### B5. Iconography, Dog Mark, and Asset Rules

**Icons:** `@expo/vector-icons` Ionicons only, outline variants by default; filled variant for the active tab icon and filled check/star states. Sizes 20 (inline/meta), 24 (controls, tab bar), 28 (header actions, empty-state icons). Icon color follows paired text token; decorative icons are `accessibilityElementsHidden` and `importantForAccessibility="no"`.

Core icon map: Today `home`/`home-outline`; Calendar `calendar`/`calendar-outline`; Add `add`; Projects `folder-open`/`folder-open-outline`; Settings `settings`/`settings-outline`; Back `chevron-back`; Close `close`; Check `checkmark-circle`/`checkmark`; Priority High `flag`, Medium `flag-outline`, Low `leaf-outline`; due date `calendar-clear-outline`; due time `time-outline`; project `folder-outline`; sync on `cloud-done-outline`, pending `cloud-upload-outline`, error `cloud-offline-outline`, off `cloud-outline`; AI sparkle `sparkles-outline`; warning `alert-circle`; danger `trash-outline`; move up/down `chevron-up`/`chevron-down`; more `ellipsis-horizontal`; retry `refresh`; edit `pencil`; Google G glyph as small bundled SVG or text glyph in a white circle with border (no colored Google logo variations beyond the official G asset if bundled; otherwise a neutral `logo-google` Ionicons glyph in `text` color).

**Dog mark rules:**

- Source of truth: `assets/source/dog-icon.png` supplied by the owner (cream background dog-head illustration from Image 3). Phase 1 gate fails if this file is missing; owner copies it before Phase 1 starts.
- `assets/icon.png`: 1024 x 1024, cream `#FFF9F0` full-bleed background, dog illustration centered at 86% width with no added text, no rounded corners baked in (stores add masks).
- `assets/adaptive-icon.png`: 1024 x 1024 foreground, dog inside center 66% safe zone, transparent background; `app.config.ts` sets adaptive icon background to `#FFF9F0`.
- `assets/splash-icon.png`: 1024 x 1024 transparent, dog at 60% width centered; splash background `#FFF9F0` in light; Expo Go shows its own splash so this matters only for later standalone builds.
- `assets/dog-mark.png`: 512 x 512 transparent tight crop of the dog head; rendered in UI inside a circular `accent-soft` badge at sizes 24 (header avatar), 48 (AI offer, sync card), 72 (auth hero), 96 (empty states), 120 (launch splash).
- `assets/favicon.png`: 48 x 48 from icon for Expo web config only; web app is not shipped.
- In-app usage: dog mark is never recolored, tinted, outlined, cropped by text, or stretched; always `resizeMode: "contain"` with explicit width/height; decorative copies have `accessibilityLabel="Syncore dog"` only on the auth hero and empty states, others hidden from screen readers.
- No other mascot, emoji, or illustrated character appears in v1. No carabao/water-buffalo asset is bundled.
- In Expo Go the OS shows the Expo Go icon; the prepared icon appears on the auth hero, splash, and About row. This is stated in README and PRD assumptions.

### B6. Component Library

Shared rules: every component uses tokens from B2 to B4; every pressable shows pressed state (opacity 0.9 or `accent-hover` fill) and a disabled state; every component accepts `testID`; every text style comes from B3. Components live in `src/components/` and are exported from `src/components/index.ts`.

| ID | Component | Anatomy and variants | States and key rules | Accessibility |
|---|---|---|---|---|
| CMP-1 | AppButton | Full-width min height 48, radius-control, padding 12/16, Label text. Variants: primary (`accent` fill, `on-accent` text, pressed `accent-hover`), secondary (`surface` fill, `border-strong` outline, `text` label), ghost (transparent, `accent` label), danger (`danger` fill, `on-danger` text, pressed `accent` border). Icon slot 20 pt leading. | default, pressed, disabled (`neutral-soft` fill, `text-muted` label, no opacity-only cue), loading (spinner replaces leading icon, label stays). Disabled blocks onPress. | role button; label = visible label; `accessibilityState={{disabled, busy}}`; loading announces via live region on state text. |
| CMP-2 | IconButton | 44 x 44 hit area, 24 pt icon, transparent or `surface-2` circular background; optional `badge`. | default, pressed (`surface-2`), disabled (`text-muted` at 50% icon plus disabled state), toggled (`accent-soft` bg, `accent` icon). | `accessibilityLabel` required; role button; toggled state via `accessibilityState.selected`. |
| CMP-3 | TextField | Label above input (Label style), input min height 48, radius-control, `surface` fill, 1 pt `border-strong` border (2 pt `accent` focused), 12 pt horizontal padding; helper text below (BodySmall `text-muted`); counter right-aligned Caption appears past 80% of max; error text with `alert-circle` icon in `danger-ink`. Optional leading icon, trailing secure toggle. Multiline variant min height 96 with top alignment. | default, focused, filled, error, disabled, pending (read-only). `maxLength` set to field limit. | `accessibilityLabel` = label; `accessibilityHint` = helper or error; error announced via `accessibilityLiveRegion="polite"`; invalid state set. |
| CMP-4 | FilterChip | Pill radius-full, height 40 visual inside 44 pt hit area, horizontal padding 14, Label 14. Unselected: `surface` fill, `border` border, `text` label. Selected: `accent` fill, `on-accent` label, leading `checkmark` 16 icon, semibold. | default, selected, pressed, disabled. Used in SCR-5 filters; selection is not color alone. | role button; `accessibilityState.selected`; group label "Filter tasks". |
| CMP-5 | TaskCard | `surface` card, radius-card, padding 16, E1; row: CMP-10 checkbox (left), content column, optional trailing chevron; content: title H3 (2 lines), meta row of CMP-6, CMP-7 (optional), project dot + name Caption, due time chip, subtask count "2/5", calendar cloud icon. Compact variant for Calendar agenda (no notes, no project if tight). Done variant: title `text-muted` + line-through, card `surface-2`, checkbox checked. | default, pressed (`surface-2`), done, overdue (due date chip and CMP-6 danger "Overdue" marker; card border stays `border`), syncing (cloud-upload icon in `warning`), sync error (cloud-offline in `danger`). | Card is a single button labeled "<title>, <priority>, due <date>, <status>"; checkbox is a separate sibling pressable with label "Mark <title> complete" and checked state. |
| CMP-6 | PriorityPill | Radius-full, padding 4/8, Caption medium, leading 12 pt icon. High: `danger-soft` bg, `danger-ink` text, `flag`. Medium: `warning-soft` bg, `warning-ink` text, `flag-outline`. Low: `success-soft` bg, `success-ink` text, `leaf-outline`. Overdue marker uses `danger` fill with white text and `alert-circle`. | static; read-only in cards; interactive variant only inside Subtask Editor via CMP-17. | Text included in card label; not separately focusable when static. |
| CMP-7 | StatusBadge | Radius-full padding 4/8 Caption. To do: `neutral-soft` / `neutral-ink` + `ellipse-outline`. In progress: `accent-soft` / `accent-hover` light or `accent` dark + `time-outline`. Done: `success-soft` / `success-ink` + `checkmark-circle`. | static; shown on Task Detail header and optional on cards. | Text read normally; icon hidden. |
| CMP-8 | ProgressBar | Track height 8, radius-full, `surface-2` (on `surface` cards) or `border` (on `bg`), fill `accent` radius-full, animated width 200 ms (instant under Reduce Motion). Accessible label supplied by parent. Optional label row "<n> of <m> complete" above. | 0% shows empty track; 100% fill `success`; values clamped 0 to 1. | `accessibilityRole="progressbar"` with `accessibilityValue={{min:0,max:total,now:done}}` and label "Task progress". |
| CMP-9 | SubtaskRow | Row min height 56, padding 12 vertical: CMP-10 checkbox, content column (title Body 16, wraps; meta row Caption with CMP-6, estimate "25 min", "Done" when complete), trailing row of move-up, move-down, overflow CMP-2 buttons (each 44). Done: muted + line-through. | default, done, editing (title in TextField), reordering disabled at group top/bottom (disabled state, label "Can't move higher in High priority"), pending (row dimmed while save in flight). | Checkbox label "Mark <subtask> done"; overflow label "More actions for <subtask>"; announce reorder via live region "Moved <subtask> up". |
| CMP-10 | Checkbox | Visual 24 x 24 rounded square radius 8, 2 pt border `border-strong` unchecked on `surface`; checked fill `accent` (task-level) or `success` (subtask done) with `on-accent` checkmark; inside 44 x 44 pressable hit area. | unchecked, checked, disabled, pending (small spinner replaces check while save in flight only if > 400 ms). Mixed state not used; task checkbox is checked when status done. | role checkbox; label and state; task checkbox on cards is separate from card press. |
| CMP-11 | BottomSheet | Modal overlay with `scrim`, sheet `surface` radius-sheet top corners 24, padding 24, max height 90%, grabber 36 x 4 `border-strong` radius-full centered, optional drag-to-dismiss (except while pending). Uses React Native `Modal` with `transparent` and `statusBarTranslucent` Android. | opening (220 ms slide-up + scrim fade), open, closing; keyboard-avoiding when input present. Backdrop press and hardware back call `onDismiss` unless `dismissible=false`. | `accessibilityViewIsModal` on sheet; initial focus on title; dismiss action labeled "Close"; return focus to trigger on close. |
| CMP-12 | ConfirmDialog | Centered `surface` card radius-card padding 24 width 88% with `scrim`; title H2, body Body, vertical or horizontal buttons (primary right, secondary left; stacked when text large). Destructive confirm uses CMP-1 danger. | idle, pending (confirm disabled with spinner). Hardware back cancels. | role alert; title announced; buttons labeled; focus trapped. |
| CMP-13 | InlineBanner / Toast | InlineBanner: radius-control, padding 12, leading icon, BodySmall text, optional action link; tones info (`accent-soft` / `text` or `accent-hover`), success (`success-soft` / `success-ink`), warning (`warning-soft` / `warning-ink`), danger (`danger-soft` / `danger-ink`). Toast: bottom floating pill above tab bar, `text` bg with `bg` text (inverted, contrast ≥ 15:1 both themes), BodySmall, optional action, auto-dismiss 3.5 s. | visible, dismissing. Max one toast at a time; new toast replaces old. | Live region polite for banner and toast; toast text readable by screen reader before dismiss timer starts (extend to 5 s when screen reader running). |
| CMP-14 | Skeleton | `surface-2` rounded blocks matching the real layout's geometry, optional shimmer `skeleton-highlight` moving 1200 ms (static under Reduce Motion). | static blocks; container has `accessibilityLabel="Loading"` and `accessibilityState={{busy:true}}`. | Single focus stop labeled "Loading <screen>"; no repeated announcements. |
| CMP-15 | EmptyState | Centered column padding 24: CMP-26 dog mark in `accent-soft` badge (96), title H2, body BodySmall `text-muted`, primary CMP-1 action. | static; action optional. | Text read in order; action button labeled. |
| CMP-16 | ErrorState | Centered column: `danger-soft` circle with `alert-circle` in `danger-ink`, title H2, body BodySmall, primary "Try again" CMP-1, optional secondary ghost. | static; retrying shows button spinner. | Title announced via live region when it replaces content; retry labeled. |
| CMP-17 | SegmentedControl | Track `surface-2` radius-control padding 4, equal-width segments min height 40 inside 44, selected segment `surface` fill with `border-strong` border and semibold label (elevation E0; `accent-soft` fill with `accent-hover` label in light for stronger state), icons optional. | default, selected, disabled, pressed. Used for priority (SCR-6/7, Subtask Editor) and theme (SCR-15). | role radio group; each segment role radio with selected state; group label "Priority" or "Theme". |
| CMP-18 | ProjectCard | `surface` card radius-card E1, overflow hidden: top band 8 pt in project tint base, inner padding 16: initial badge 36 circle in tint base with tint ink Letter, project name H3 2 lines, Caption "<done> of <total> tasks done", CMP-8 progress bar with `accent` fill. | default, pressed (`surface-2`), pending delete (dimmed). | Button label "<project name>, <done> of <total> tasks done". |
| CMP-19 | CalendarDayCell | Cell width = grid width / 7, height 52, radius-control: day number Numeric; today outlined with 1.5 pt `accent` ring; selected filled `accent` circle 36 with `on-accent` number; has-tasks dot 5 pt `accent` centered below number (on selected cell dot becomes `on-accent`); max one dot plus trailing "+" Caption when more than 3 tasks; outside-month cells empty spacer. | default, today, selected, selected+today, has-tasks, disabled (outside month), pressed. | Button label "<Weekday, D Month>, <n> tasks due" or "No tasks due"; selected state; today hint "Today". |
| CMP-20 | DateField / TimeField | Row/card input min height 48 showing icon, Label caption, value Body ("Mon, 21 Dec 2026" or "No due date", "09:00" device formatted); tap opens native picker (`@react-native-community/datetimepicker`): date picker mode date; time picker mode time, 24h storage, locale display. Clear CMP-2 on the right when value set. TimeField disabled when no due date, helper "Add a due date first". | default, filled, disabled, error. Past dates allowed. | role button; value and hint announced; disabled state explains requirement. |
| CMP-21 | BottomTabBar | Height 64 + bottom safe inset, `surface` bg, top border `border`; 5 slots: Today, Calendar, center Add, Projects, Settings. Inactive icon `text-muted` 24 + Caption label `text-muted`; active icon filled `accent` + label `accent` semibold + 3 pt `accent` indicator dot under label (not color alone). Center Add: 56 circle `accent` fill, E2, `on-accent` plus icon 28, label "Add" optional Caption below at same baseline as other labels; no active state. | default, active tab, pressed. Hidden on auth screens, modals, and full-screen wizard. | role tabbar; each tab role tab with selected state and label; Add label "Add task". |
| CMP-22 | ScreenHeader | Row height 56: optional back CMP-2, title H2 or H1 depending on screen (SCR-4 uses no title bar, just greeting block), optional trailing actions (max 2). Tab root screens use large title block below safe area. | default, scrolled (bottom hairline `border` appears after 8 pt scroll), pending action disabled. | Title `accessibilityRole="header"`; back label "Go back". |
| CMP-23 | StepProgress | Wizard header: Caption "Question <n> of 5", 5 segments height 4 radius-full: completed/filled `accent`, current `accent` at 100%, future `border`; under Reduce Motion no width animation. | n = 1..5; loaded questions only. | Label "Question <n> of 5"; the number text is the accessible source; segments hidden. |
| CMP-24 | OptionRow | Full-width pressable min height 56, radius-card, padding 12/16, `surface` fill, 1.5 pt `border` border; leading radio circle 22 pt (`border-strong`; selected `accent` fill with `on-accent` inner dot/check); option label Body; selected row bg `accent-soft`, border `accent`. Custom row "Something else" with `create-outline` icon; selecting reveals CMP-3 below. | default, selected, pressed, disabled while advancing (250 ms), pending. | role radio; selected state; group label "<question prompt>"; hint "Select one answer". |
| CMP-25 | CalendarSyncRow | Card row in Task Detail and Settings: 44 pt leading icon circle (`surface-2` with `cloud-*` icon colored by state), title Label ("Add to Google Calendar" or "Google Calendar"), subtitle BodySmall state copy, trailing Switch (task row) or CMP-1 button (Settings). Switch track on `accent`, thumb `surface`; off track `border-strong`, thumb `surface`. | off, disabled (no due date: helper "Add a due date first"), pending (spinner replaces switch, row disabled), synced (icon `success`), error (icon `danger`, inline CMP-13 danger + "Retry sync" ghost button), reconnect required (icon `warning`, "Reconnect" button). | Switch role with label and state; status text read; disabled hint explains due date requirement. |
| CMP-26 | DogMark | Circular badge `accent-soft` with `assets/dog-mark.png` inside at 78% of badge; sizes 24, 48, 72, 96, 120; no border; badge padding fixed per size (24:2, 48:6, 72:10, 96:12, 120:16). | static; optional `accessibilityLabel="Syncore dog"` only on auth hero and empty states. | Decorative hidden except auth hero/empty states as noted. |
| CMP-27 | SectionHeader | Row: title H2 or H3 (default H3 for list sections), optional Caption count, optional trailing text button ("See all" in `accent` Label, 44 pt hit area). | static; trailing optional. | Title header role; trailing button labeled with destination ("See all tasks"). |

### B7. Motion and Feedback

| Motion | Duration | Easing | Details |
|---|---|---|---|
| Press feedback | 100 ms | ease-out | Opacity 0.9 or fill swap; never scale below 0.97 |
| Screen push (stack default) | Platform default | platform | iOS slide, Android fade/slide from right; header back always present |
| Modal / sheet open | 220 ms | cubic-bezier(0.2, 0, 0, 1) | Translate up 24 pt + scrim fade; full-screen wizard fade+slide 8 pt |
| Wizard auto-advance | 250 ms | ease-out | Selected option holds 250 ms with check, then next question fades in; Build button appears on Q5 after selection |
| Checklist arrival | 200 ms | ease-out | Groups fade in with 30 ms stagger, once per successful save; no looping |
| Progress bar fill | 200 ms | ease-out | Width only; instant under Reduce Motion |
| Toast | in 150 ms, hold 3.5 s (5 s with screen reader), out 150 ms | ease-out | Bottom above tab bar |
| Skeleton shimmer | 1200 ms loop | linear | Disabled and rendered static under Reduce Motion |

- M-1: Respect Reduce Motion via `AccessibilityInfo.isReduceMotionEnabled()` and `useReducedMotion` hook; under Reduce Motion all slides/springs become 120 ms fades or instant, and shimmer stops.
- M-2: No haptics in v1 (no extra module).
- M-3: Loading feedback must appear within 100 ms of a tap; buttons show an inline spinner immediately and remain disabled until settled.
- M-4: No animation blocks input; durations over 250 ms only for sheet/screen transitions using platform defaults.

### B8. Visual Composition Notes

- **Content rhythm:** every tab root starts with a 28 pt top padding block on `bg`, then a large title block, then cards. No boxed title bars on tab roots.
- **Today:** greeting block (greeting H1 + date BodySmall muted) with dog badge at right; summary card uses flat `surface` with a small dog badge and progress bar; section headers H3 with count Caption; task cards separated by 12 pt.
- **Calendar:** month grid sits on `surface` card radius-card padding 12; weekday labels Caption `text-muted`; selected day circle `accent`; agenda cards on `bg`; time rail 56 pt wide with Numeric `text-muted` times and a 2 pt vertical `border` line; no per-task colors.
- **Task Detail:** title block directly on `bg`; checklist card `surface` with groups separated by SectionHeader H3 + count; subtask rows divided by `border` hairlines; calendar sync card last before delete action.
- **Projects:** grid cards show tint only in the 8 pt top band and 36 pt initial circle; everything else stays Dog Coat neutral.
- **Settings:** iOS-style grouped cards radius-card with 16 pt padding, Caption group labels above each card in `text-muted`.
- **Auth:** hero occupies top 38% with dog badge 72 centered, wordmark Display below; form on `bg` with fields on `surface`; primary button full width.
- **Sheets:** title H2 at top, body 16/24, one primary full-width action, secondary below or ghost; 12 pt gap.

### B9. Copy Table

**Voice:** plain, warm, brief. Sentence case. Address the user as "you". Never blame the user, never use "oops", "oopsie", exclamation marks, "please note", "utilize", "seamlessly", "powerful", or "unlock". Buttons are verbs. Errors say what happened, what it means for the data, and what to do next. Every string in the app comes from one copy module (`src/lib/copy.ts`) so tests can assert key strings.

**Global and navigation**

| Key | Text |
|---|---|
| app.name | Syncore |
| tagline | Small steps, sorted. |
| tab.today | Today |
| tab.calendar | Calendar |
| tab.add | Add |
| tab.projects | Projects |
| tab.settings | Settings |
| action.back | Go back |
| action.close | Close |
| action.cancel | Cancel |
| action.save | Save |
| action.tryAgain | Try again |
| action.retry | Retry |
| action.done | Done |
| action.ok | OK |
| action.edit | Edit |
| action.delete | Delete |
| action.addTask | Add a task |
| toast.checklistSaved | Checklist saved |
| toast.saved | Changes saved |
| toast.saveFailed | Couldn't save change. Try again. |

**Auth (SCR-1, SCR-2, SCR-3)**

| Key | Text |
|---|---|
| auth.signIn.title | Sign in |
| auth.signIn.subtitle | Pick up where you left off. |
| auth.signIn.google | Continue with Google |
| auth.signIn.forgot | Forgot password? |
| auth.signIn.noAccount | New to Syncore? Create account |
| auth.signIn.pending | Signing in... |
| auth.signIn.invalid | Email or password is incorrect. |
| auth.signIn.googleCancelled | (no message; returns to Sign in) |
| auth.signIn.googleCollision | An account already uses this email. Sign in with your password instead. |
| auth.register.title | Create your account |
| auth.register.subtitle | One account for your tasks and checklists. |
| auth.register.name | Display name |
| auth.register.email | Email |
| auth.register.password | Password |
| auth.register.passwordHelper | At least 8 characters |
| auth.register.confirm | Confirm password |
| auth.register.submit | Create account |
| auth.register.hasAccount | Already have an account? Sign in |
| auth.forgot.title | Reset your password |
| auth.forgot.body | Enter your email and we'll send a reset link if an account exists. |
| auth.forgot.submit | Send reset link |
| auth.forgot.sent | If an account exists for that email, a reset link is on its way. |
| validation.name | Enter a name of 1 to 80 characters. |
| validation.email | Enter a valid email address. |
| validation.password | Use 8 to 128 characters. |
| validation.passwordMatch | Passwords don't match. |
| error.offline.form | You're offline. Connect to the internet and try again. |

**Today and task lists (SCR-4, SCR-5)**

| Key | Text |
|---|---|
| today.greeting.morning | Good morning, {name} |
| today.greeting.afternoon | Good afternoon, {name} |
| today.greeting.evening | Good evening, {name} |
| today.progress.title | Today's progress |
| today.progress.count | {done} of {total} complete |
| today.stats.overdue | Overdue |
| today.stats.today | Due today |
| today.section.overdue | Overdue |
| today.section.today | Today |
| today.seeAll | See all tasks |
| today.overdueLimit | Showing the first 100 overdue tasks. |
| today.empty.title | Nothing due today. |
| today.empty.body | Add a task or enjoy the quiet. |
| today.loading | Loading today's tasks |
| today.error.title | Couldn't load today. |
| today.error.body | Check your connection and try again. |
| tasks.title | All Tasks |
| tasks.count | {count} tasks |
| tasks.filter.all | All |
| tasks.filter.todo | To do |
| tasks.filter.inProgress | In progress |
| tasks.filter.done | Done |
| tasks.empty.title | No tasks yet. |
| tasks.empty.body | Add your first task and decide whether to break it down. |
| tasks.filterTodo.empty.title | Nothing to do. |
| tasks.filterTodo.empty.body | Tasks you haven't started show up here. |
| tasks.filterInProgress.empty.title | Nothing in progress. |
| tasks.filterInProgress.empty.body | Start a checklist or tick a step to see tasks here. |
| tasks.filterDone.empty.title | Nothing done yet. |
| tasks.filterDone.empty.body | Tick a task or its checklist to finish it. |
| tasks.limitBanner | Showing the first 100 tasks. Finish or delete tasks to see the rest. |
| tasks.loading | Loading tasks |
| tasks.error.title | Couldn't load tasks. |
| group.overdue | Overdue |
| group.today | Today |
| group.tomorrow | Tomorrow |
| group.upcoming | Upcoming |
| group.noDate | No due date |

**Task form and detail (SCR-6, SCR-7, SCR-8)**

| Key | Text |
|---|---|
| task.new.title | New task |
| task.edit.title | Edit task |
| task.field.title | Title |
| task.field.notes | Notes |
| task.field.notesPlaceholder | Optional details or context |
| task.field.dueDate | Due date |
| task.field.dueTime | Due time |
| task.field.noDueDate | No due date |
| task.field.timeNeedsDate | Add a due date first |
| task.field.priority | Priority |
| task.priority.high | High |
| task.priority.medium | Medium |
| task.priority.low | Low |
| task.field.project | Project |
| task.project.none | No project |
| task.save | Save task |
| task.saveChanges | Save changes |
| task.saving | Saving... |
| task.deleteAction | Delete task |
| task.deleteConfirm.title | Delete this task? |
| task.deleteConfirm.body | This removes the task and its checklist. This can't be undone. |
| task.deleteConfirm.confirm | Delete task |
| task.discard.title | Discard this task? |
| task.discard.body | Your changes won't be saved. |
| task.discard.confirm | Discard |
| task.discard.keep | Keep editing |
| task.saveFailed | Couldn't save task. Try again. |
| task.notesOverLimit | Notes can be up to 1,000 characters. |
| task.titleRequired | Add a title. |
| task.titleOverLimit | Titles can be up to 120 characters. |
| task.detail.checklist | Checklist |
| task.detail.progress | {done} of {total} done |
| task.detail.addSubtask | Add subtask |
| task.detail.subtaskLimit | A task can hold up to 30 subtasks. |
| task.detail.aiTitle | Need a starting point? |
| task.detail.aiBody | Five quick questions. About two minutes. |
| task.detail.aiCta | Break down with AI |
| task.detail.notesLabel | Notes |
| subtask.add.title | Add subtask |
| subtask.edit.title | Edit subtask |
| subtask.field.title | Step |
| subtask.field.priority | Priority |
| subtask.field.estimate | Estimate |
| subtask.field.estimateUnit | min |
| subtask.moveUp | Move {title} up |
| subtask.moveDown | Move {title} down |
| subtask.moveBlockedTop | Can't move higher in {priority} priority |
| subtask.moveBlockedBottom | Can't move lower in {priority} priority |
| subtask.movedUp | Moved {title} up |
| subtask.movedDown | Moved {title} down |
| subtask.menu | More actions for {title} |
| subtask.menu.changePriority | Change priority |
| subtask.menu.delete | Delete step |
| subtask.deleteConfirm.title | Delete this step? |
| subtask.deleteConfirm.body | The rest of your checklist stays as it is. |
| subtask.editFailed | Couldn't save change. Try again. |
| subtask.titleRequired | Add a step title. |
| subtask.estimateRange | Use 5 to 480 minutes. |

**AI offer and wizard (SCR-9, SCR-10)**

| Key | Text |
|---|---|
| aiOffer.title | Do you want to cut this task into subtasks? |
| aiOffer.body | Five quick questions. About two minutes. Your task stays as it is if you say no. |
| aiOffer.privacy | Only this task's title, notes, and your answers are sent to AI when you tap Yes. |
| aiOffer.yes | Yes, break it down |
| aiOffer.no | No, keep it as is |
| wizard.step | Question {n} of 5 |
| wizard.loadingQuestions | Writing quick questions... |
| wizard.loadingBreakdown | Building your checklist... |
| wizard.loadingBreakdownSub | Sorting the steps by priority. |
| wizard.customOption | Something else |
| wizard.customPlaceholder | Type a short answer |
| wizard.customHelper | Up to 120 characters |
| wizard.next | Next |
| wizard.back | Back |
| wizard.build | Build my checklist |
| wizard.building | Building... |
| wizard.questionsError.title | Couldn't load the questions. |
| wizard.questionsError.body | Your task is unchanged. Check your connection and try again. |
| wizard.questionsError.back | Back to task |
| wizard.breakdownError.title | Couldn't build your checklist. |
| wizard.breakdownError.body | Your task is unchanged. Try again in a moment. |
| wizard.breakdownError.back | Back to task |
| wizard.saveError.title | Checklist ready, but it wasn't saved. |
| wizard.saveError.body | Your task is unchanged. Try saving the checklist again. |
| wizard.saveError.retry | Try again |
| wizard.saveError.discard | Discard |
| wizard.closeConfirm.title | Stop breaking down this task? |
| wizard.closeConfirm.body | Your answers won't be saved. |
| wizard.closeConfirm.stop | Stop |
| wizard.closeConfirm.keepGoing | Keep going |
| wizard.customRequired | Type an answer or pick an option. |

**Projects (SCR-11, SCR-12, SCR-13)**

| Key | Text |
|---|---|
| projects.title | Projects |
| projects.new | New project |
| projects.empty.title | No projects yet. |
| projects.empty.body | Group related tasks into a simple project. |
| projects.card.count | {done} of {total} tasks done |
| projects.loading | Loading projects |
| projects.error.title | Couldn't load projects. |
| projects.countsNote | Task counts show for the first 20 projects. Open a project to see its progress. |
| projects.limit | You've reached 100 projects. Delete one to add another. |
| project.detail.tasksProgress | {done} of {total} tasks done |
| project.detail.empty.title | No tasks in this project yet. |
| project.detail.empty.body | Add a task and it will be grouped here. |
| project.editor.newTitle | New project |
| project.editor.renameTitle | Rename project |
| project.editor.name | Project name |
| project.editor.create | Create project |
| project.editor.save | Save name |
| project.editor.nameRequired | Enter a project name. |
| project.editor.nameOverLimit | Project names can be up to 60 characters. |
| project.editor.discard.title | Discard this project? |
| project.editor.discard.body | This project name won't be saved. |
| project.delete.title | Delete this project? |
| project.delete.body | Tasks in this project will be kept without a project. This can't be undone. |
| project.delete.confirm | Delete project |
| project.delete.failed | Couldn't delete the project. Try again. |
| project.renameAction | Rename project |

**Calendar (SCR-14)**

| Key | Text |
|---|---|
| calendar.title | Calendar |
| calendar.today | Today |
| calendar.prevMonth | Previous month |
| calendar.nextMonth | Next month |
| calendar.anytime | Anytime |
| calendar.dayTasks | {weekday}, {day} {month} |
| calendar.cell.tasks | {weekday, D Month}: {count} tasks due |
| calendar.cell.oneTask | {weekday, D Month}: 1 task due |
| calendar.cell.none | {weekday, D Month}: no tasks due |
| calendar.empty.title | No tasks due this day. |
| calendar.empty.body | Add a task for {date}. |
| calendar.empty.cta | Add task |
| calendar.loading | Loading calendar |
| calendar.error.title | Couldn't load this month. |
| calendar.error.body | Check your connection and try again. |
| calendar.monthLoading | Loading tasks for {month} |
| calendar.limit | This month has more than 300 tasks. Some dots may be incomplete. |

**Google Calendar (SCR-15, SCR-16, CMP-25)**

| Key | Text |
|---|---|
| gcal.settings.title | Google Calendar |
| gcal.status.notConnected | Not connected |
| gcal.status.connected | Connected as {email} |
| gcal.status.reconnectNeeded | Reconnect needed |
| gcal.status.checking | Checking connection... |
| gcal.status.checkFailed | Couldn't check Google Calendar right now. |
| gcal.oneWayNote | Syncore is the source of truth. Changes in Google Calendar don't come back. |
| gcal.connect | Connect Google Calendar |
| gcal.reconnect | Reconnect Google Calendar |
| gcal.disconnect | Disconnect |
| gcal.disconnect.title | Disconnect Google Calendar? |
| gcal.disconnect.body | Tasks stay in Syncore. Events already in the Syncore Google Calendar stay in Google Calendar. |
| gcal.disconnect.confirm | Disconnect |
| gcal.disconnect.failed | Couldn't disconnect. Try again. |
| gcal.disconnected | Google Calendar disconnected. |
| gcal.connect.title | Connect Google Calendar |
| gcal.connect.bullet1 | Syncore creates a separate calendar named Syncore. |
| gcal.connect.bullet2 | Tasks you turn on appear there, with Google Calendar's own reminders. |
| gcal.connect.bullet3 | Syncore is the source of truth. Edits in Google Calendar don't sync back. |
| gcal.connect.scopeNote | Syncore asks to see and edit only the calendar it creates. |
| gcal.connect.cta | Connect with Google |
| gcal.connect.notNow | Not now |
| gcal.connect.waitingTitle | Finish in your browser |
| gcal.connect.waitingBody | Finish in your browser, then come back here. |
| gcal.connect.openAgain | Open browser again |
| gcal.connect.cancel | Cancel |
| gcal.connect.connectedTitle | Connected |
| gcal.connect.connectedBody | {email} · Your Syncore calendar is ready. |
| gcal.connect.deniedTitle | Connection cancelled. |
| gcal.connect.deniedBody | Google Calendar wasn't connected. You can try again whenever you're ready. |
| gcal.connect.expiredTitle | That connection attempt expired. |
| gcal.connect.expiredBody | Start again to connect Google Calendar. |
| gcal.connect.failedTitle | Couldn't connect Google Calendar. |
| gcal.connect.failedBody | Nothing changed in Syncore. Try again in a moment. |
| gcal.connect.androidReturnHint | After approving, switch back to Syncore. |
| gcal.sync.toggleLabel | Add to Google Calendar |
| gcal.sync.off | Add this task to your Syncore Google Calendar. |
| gcal.sync.needsDate | Add a due date first. |
| gcal.sync.needsConnection | Connect Google Calendar first. |
| gcal.sync.pending | Updating Google Calendar... |
| gcal.sync.synced | Synced to Google Calendar. Edits here update the event. |
| gcal.sync.error | Couldn't sync to Google Calendar. |
| gcal.sync.reconnect | Reconnect Google Calendar to keep syncing. |
| gcal.sync.completionNote | Ticking steps doesn't change the Google Calendar event. |
| gcal.sync.reminderNote | Reminders come from Google Calendar. Syncore doesn't send notifications. |
| gcal.sync.retry | Retry sync |
| gcal.sync.saveError | Saved, but Google Calendar didn't update. Retry sync. |
| gcal.sync.removeFailed | Couldn't remove the Google Calendar event. Try again. |
| gcal.sync.deleteFailed | Couldn't remove the Google Calendar event. Task not deleted. |
| gcal.sync.dueClearedRemoved | Google Calendar event removed. |

**Settings and account (SCR-15, SCR-17)**

| Key | Text |
|---|---|
| settings.title | Settings |
| settings.profile | Profile |
| settings.editName | Edit name |
| settings.nameLabel | Display name |
| settings.nameSaved | Name updated |
| settings.nameFailed | Couldn't update your name. Try again. |
| settings.appearance | Appearance |
| settings.theme | Theme |
| settings.theme.system | System |
| settings.theme.light | Light |
| settings.theme.dark | Dark |
| settings.theme.helper | System follows your phone setting. |
| settings.account | Account |
| settings.signOut | Sign out |
| settings.deleteAccount | Delete account |
| settings.about | About |
| settings.version | Syncore {version} |
| settings.aiDataLink | How AI uses your data |
| settings.privacyLink | Privacy |
| settings.disconnectCalendar | Disconnect Google Calendar |
| deleteAccount.title | Delete your Syncore account? |
| deleteAccount.bodyIntro | This permanently deletes: |
| deleteAccount.item1 | Your profile, projects, and tasks |
| deleteAccount.item2 | Your Syncore Google Calendar and every event in it |
| deleteAccount.item3 | Syncore's stored Google Calendar access |
| deleteAccount.item4 | Your sign-in account |
| deleteAccount.irreversible | This can't be undone. |
| deleteAccount.confirm | Delete everything |
| deleteAccount.cancel | Cancel |
| deleteAccount.reauth.title | Confirm it's you |
| deleteAccount.reauth.passwordBody | Enter your password to continue. |
| deleteAccount.reauth.googleBody | Verify with Google to continue. |
| deleteAccount.reauth.google | Verify with Google |
| deleteAccount.reauth.password | Password |
| deleteAccount.step.google | Disconnecting Google Calendar |
| deleteAccount.step.firestore | Deleting tasks and projects |
| deleteAccount.step.profile | Deleting profile |
| deleteAccount.step.auth | Deleting sign-in account |
| deleteAccount.googleFailed | Couldn't disconnect Google Calendar. Nothing was deleted. Try again. |
| deleteAccount.firestoreFailed | Couldn't delete your tasks. Try again. |
| deleteAccount.authFailed | Your data was deleted, but the sign-in account couldn't be removed. Try again. |
| deleteAccount.success | Account deleted. |
| deleteAccount.pending | Deleting your account... |

**Error code mapping (TEST-18)**

| Code / condition | Title | Body | Primary action |
|---|---|---|---|
| `VALIDATION_ERROR` | Check your entries. | Some details need fixing before we can continue. | Review |
| `UNAUTHORIZED` | Session expired. | Sign in again to continue. | Sign in |
| `PAYLOAD_TOO_LARGE` | That's too much text. | Shorten the text and try again. | OK |
| `NOT_FOUND` | We couldn't find that. | It may have been removed. | Go back |
| `AI_DAILY_LIMIT_REACHED` | Daily AI limit reached. | You've used all 20 AI breakdowns for today. Try again tomorrow or add subtasks yourself. | OK |
| `AI_BUSY` | AI is taking a short break. | Try again in about 30 seconds. | Try again |
| `AI_UNAVAILABLE` | AI couldn't build that. | Your task is unchanged. Try again. | Try again |
| `RATE_LIMITED` | Too many attempts. | Wait a few minutes and try again. | OK |
| `CALENDAR_NOT_CONNECTED` | Google Calendar isn't connected. | Connect it in Settings to sync tasks. | Connect |
| `CALENDAR_RECONNECT_REQUIRED` | Reconnect Google Calendar. | Google access expired or was removed. Reconnect to sync tasks. | Reconnect |
| `CALENDAR_UPSTREAM_ERROR` | Google Calendar didn't respond. | Your task is saved. Try again in a moment. | Try again |
| `INTERNAL_ERROR` | Something went wrong. | Try again in a moment. | Try again |
| Offline / network request failed | You're offline. | Connect to the internet and try again. | Try again |
| Client timeout (20 s) | That took too long. | Check your connection and try again. | Try again |
| Firebase wrong credentials | Email or password is incorrect. | (inline under field) | none |
| Firebase too many attempts | Too many attempts. | Wait a few minutes and try again. | OK |
| Firebase network error | Can't reach the server. | Check your connection and try again. | Try again |

Copy rules:

- CP-1: Never display a raw error code, HTTP status, stack trace, or Google/Groq message.
- CP-2: Interpolated values escape nothing in native `Text`; dates use the device locale via `Intl.DateTimeFormat`.
- CP-3: "AI" is acceptable; never say "artificial intelligence", "LLM", "GPT", or model names.
- CP-4: Never promise reminders in Syncore; reminder copy always names Google Calendar.
- CP-5: Toast text never exceeds 60 characters; dialogs keep body ≤ 2 short sentences.

### B10. Accessibility and Responsive Requirements

Target: WCAG 2.2 AA equivalent for native mobile, verified on iOS and Android.

| ID | Requirement | Verification |
|---|---|---|
| A11Y-1 | Touch targets at least 44 x 44 pt with 8 pt separation; icon buttons use hitSlop when visual is smaller. | Manual measure + layout tests on core components. |
| A11Y-2 | Body text contrast ≥ 4.5:1; large text ≥ 3:1; UI borders/icons ≥ 3:1; all pairs in B2 asserted. | `contrast.test.ts` (TEST-20). |
| A11Y-3 | State never by color alone: selected chips have check icon + bold; done has check + strikethrough; errors have icon + text; active tab has filled icon + dot + semibold label. | Manual checklist on each screen. |
| A11Y-4 | Every pressable has `accessibilityRole`, label, and state; decorative icons hidden; images that convey brand are labeled only where meaningful (auth hero, empty states). | Component tests + screen reader pass. |
| A11Y-5 | Screen reader order matches visual order; headings use `accessibilityRole="header"`; modals trap focus and announce title. | VoiceOver (iOS) and TalkBack (Android) manual pass on core flows. |
| A11Y-6 | Dynamic type up to 200% (`maxFontSizeMultiplier=2.0`) works on core screens: SCR-1, SCR-4, SCR-5, SCR-6, SCR-8, SCR-10, SCR-14, SCR-15. Cards grow; no clipped titles or overlapping buttons. | Manual test at largest system font on 360 pt width. |
| A11Y-7 | Errors are announced and placed next to the field; toasts/banners use polite live regions; wizard question changes announce "Question n of 5". | Screen reader pass + component tests. |
| A11Y-8 | Reduce Motion respected: slides/springs become fades/instant, skeleton static. | Manual toggle in OS settings; hook unit test. |
| A11Y-9 | Calendar day cells expose full date and task count label; selected date announced; agenda tasks reachable in time order. | TalkBack/VoiceOver pass on SCR-14. |
| A11Y-10 | All interactive controls remain reachable when the keyboard is open; inputs scroll above keyboard on SCR-6, SCR-7, SCR-8, SCR-10. | Manual on 360 pt Android and iOS. |
| A11Y-11 | No time-limited interactions except the 250 ms auto-advance, which has a non-timed alternative (the option stays selected and Next is not required for built-in options; custom path is untimed) and animations respect Reduce Motion. | Component test TEST-6 + manual. |
| A11Y-12 | Layout works at 360, 390, and 430 pt portrait widths without horizontal scroll or clipped primary actions. | Manual + layout test snapshots. |
| A11Y-13 | Disabled controls expose disabled state and a hint explaining why (for example time field "Add a due date first"; calendar toggle "Add a due date first"; move buttons "Can't move higher in High priority"). | Component tests. |
| A11Y-14 | Text is never rendered inside an image except the app icon; dog mark is decorative. | Asset review in Phase 8. |

### B11. Theming and Dark Mode Behavior

| Aspect | Behavior |
|---|---|
| Mode options | `system` (default), `light`, `dark` via CMP-17 on SCR-15 |
| Persistence | AsyncStorage key `syncore.theme`; loaded before first render of the signed-in tree and auth screens so the wrong theme does not flash; invalid value falls back to `system` |
| System following | `useColorScheme()` drives theme while `system` is selected and updates live when the OS switches |
| Manual override | Selecting Light or Dark applies immediately across mounted screens and persists; selecting System returns to OS control |
| Primary theme | Light is the design source; Dark is an equal variant with the full dark token set; no screen uses light-only colors |
| Platform UI | Status bar style flips with theme; Android navigation bar (where supported by Expo Go) uses matching `bg`; keyboard appearance matches theme on iOS (`keyboardAppearance`) |
| Assets | Dog mark PNG is unchanged across themes; it always sits on an `accent-soft` circular badge so the cream illustration stays readable without recolor |
| Elevation | Light uses E1/E2 shadows; dark uses `border` + surface contrast, no shadows |
| Modals and system pickers | Native date/time pickers follow the OS appearance; app sheets and dialogs follow the selected app theme |
| Tests | ThemeProvider unit tests: default system, override persists, invalid value falls back, token lookup returns matching palette; contrast test covers both palettes (TEST-20) |

### B12. Mobile Navigation Specification

The template's desktop, tablet, and sidebar navigation sections are N/A for Syncore v1: the product is a portrait-phone app only, with no web or tablet layout and no sidebar.

| Viewport | Navigation |
|---|---|
| Phone portrait 360 to 430 pt (all of v1) | CMP-21 bottom tab bar: Today, Calendar, center Add, Projects, Settings; pushed screens use CMP-22 with back; overlays use sheets and full-screen modals |
| Tablet (≥ 600 pt wide) | Not supported in v1: content column centers at max width 560 pt on larger phones or tablets if run there; no split view or sidebar |
| Desktop / web | Not supported: no web build, no sidebar, no desktop navigation |

Behavior rules:

- BN-1: Tab bar is visible only on the four tab roots (Today, Calendar, Projects, Settings); hidden in New Task modal, Edit Task, AI Wizard, All Tasks, Task Detail, Project Detail/Editor, Calendar Connect sheet, and Delete Account.
- BN-2: Center Add is always the third slot, opens SCR-6 modal, shows no selected state, and never changes tab history.
- BN-3: Each tab keeps its own scroll position and navigation stack while the app is running; switching tabs does not reset unsaved form state inside a modal (modals sit above tabs).
- BN-4: Tapping the active tab scrolls it to top if already at root (optional standard behavior, no data reload beyond focus refetch).
- BN-5: Android hardware back mirrors the visible back/close control; at a tab root with no overlay it exits the app.
- BN-6: No badges or counts on tab icons in v1; no drawer, no floating action button beyond center Add.
- BN-7: Bottom safe-area inset is added under the 64 pt bar; content scroll padding reserves 96 pt so last cards clear the bar.

### B13. Responsive Behavior

| Width | Layout behavior |
|---|---|
| 360 pt (small Android) | 20 pt side padding; Projects grid 2 columns with 12 pt gap (cards ~154 pt wide); calendar cells 45.7 pt wide, day number 36 pt circle; task cards wrap meta to a second row when needed; buttons full-width minus padding |
| 390 pt (iPhone standard) | Reference layout; Projects cards ~169 pt wide |
| 430 pt (large phone) | Content expands; max content width 560 pt centered; cards keep 20 pt padding; no extra columns in v1 |
| Height variations | All screens scroll; sheets cap at 90% height and scroll inside; keyboard avoidance keeps focused input 16 pt above keyboard |
| Landscape | Not supported; app config locks portrait; no landscape layout is designed or tested |
| Text scaling | 200% max multiplier on all text; cards, chips, and buttons wrap or grow; calendar day cell number and agenda layout remain usable at 200% (agenda stacks time above card if needed) |

### B14. Design Deliverables and Handoff

| Deliverable | Location | Owner | Done when |
|---|---|---|---|
| Theme tokens | `src/theme/tokens.ts` | Builder (Phase 1) | Every token in B2 present for light and dark; contrast test passes |
| Theme provider and hook | `src/theme/ThemeProvider.tsx`, `useTheme.ts` | Builder (Phase 1) | System/light/dark persists and updates live |
| Brand assets | `assets/source/dog-icon.png` (owner), `assets/icon.png`, `adaptive-icon.png`, `splash-icon.png`, `dog-mark.png`, `favicon.png` | Owner supplies source; builder derives | Dimensions and visual check per B5 |
| Component library | `src/components/` with CMP-1 to CMP-27 | Builder (Phases 1, 5, 6, 7) | Each component matches B6 states and accessibility rules |
| Screen implementations | `app/` routes and feature screens for SCR-1 to SCR-17 | Builder (Phases 3, 5, 6, 7) | Each screen matches A5 and B8; visual check both themes at 360 and 390 pt |
| Copy module | `src/lib/copy.ts` | Builder (Phase 5+) | All B9 keys exist; TEST-18 passes; no hardcoded UI strings |
| Accessibility evidence | `docs/test-log.md` + `contrast.test.ts` | Builder (Phase 8) | TEST-20 and A11Y-1 to A11Y-14 results recorded |
| This design brief | `docs/BLUEPRINT.md` Doc 3 | Owner-approved blueprint | No open design questions |
| Optional visual handoff | None required: code is the source of truth; no Figma file exists in v1 | N/A | N/A |

---

# DOC 4: BACKEND SCHEMA

## 1. Overview and Principles

- The backend is Cloud Firestore (Spark) plus Cloudflare KV (inside the Worker). There is no SQL database, no server-side Firestore access from the Worker, and no Cloud Functions.
- Firestore stores only user-owned task data: profile, projects, tasks with embedded subtasks. The app is the only Firestore writer.
- KV stores only Worker-owned transient or secret records: encrypted Google credentials, OAuth state, and rate counters. No task content ever enters KV.
- All documents live under `users/{uid}/...`; uid comes from Firebase Auth. A single root collection `users` exists; unknown subcollections are denied by rules.
- Ids are Firestore auto IDs (20 chars, URL-safe) for tasks and projects, Auth uid for users, UUID v4 for subtasks. Ids are opaque and never parsed.
- Every user-scoped query includes the owner path by construction and limits results; no collection group queries, no global listeners, no unbounded reads.
- Field names are camelCase. Timestamps are Firestore `Timestamp` values written with `serverTimestamp()` except `lastSyncedAt`, which is also `serverTimestamp()`. Dates are local calendar strings `YYYY-MM-DD`; times are 24-hour `HH:mm` strings.
- Absent optional fields are not used on new documents; every field is written with an explicit value (`null` where allowed) so defaults are only for legacy tolerance.

## 2. Firestore Data Model

### 2.1 Entity Relationship

```
Firebase Auth user (uid)
└── users/{uid}                         TBL-1 (profile, 1 per user)
    ├── projects/{projectId}            TBL-3 (0..100)
    └── tasks/{taskId}                  TBL-2 (0..unbounded in storage; screens read ≤100 per query)
        └── subtasks[]                  TBL-2a (embedded 0..30, ordered)
Worker KV (not Firestore)
├── google:creds:{uid}                  TBL-4a (1 per connected user)
├── oauth:state:{state}                 TBL-4b (transient, 600 s)
├── ratelimit:ai:{uid}:{YYYY-MM-DD}     TBL-4c (48 h)
└── ratelimit:connect:{uid}:{YYYY-MM-DD-HH} TBL-4d (2 h)
```

### 2.2 Collection Paths

| Path | Owner | Document ID | Created by | Deleted by |
|---|---|---|---|---|
| `users/{uid}` | One per Auth user | Auth uid | App on register / first Google sign-in | Account deletion |
| `users/{uid}/projects/{projectId}` | One user | Auto ID | App on Create project | Project delete or account deletion |
| `users/{uid}/tasks/{taskId}` | One user | Auto ID | App on Save task | Task delete or account deletion |

Path helper used by every service: `userDoc(uid)`, `projectsCol(uid)`, `tasksCol(uid)`; no service accepts a full path from UI input.

### 2.3 Field Dictionary: `users/{uid}` (TBL-1)

| Field | Type | Required | Default / constraints | Notes |
|---|---|---|---|---|
| `displayName` | string | yes | trimmed 1 to 80 | Register name, Google `name`, or email local part (truncated to 80) on first Google sign-in; editable in Settings |
| `email` | string | yes | lowercase, valid email, ≤ 254 | Read-only; mirrors Auth email at creation |
| `calendarConnected` | boolean | yes | `false` | UI cache only; Worker KV is source of truth; refreshed by API-7 and connect/ disconnect flows |
| `calendarEmail` | string or null | yes | `null` | Google account email from ID token; never a secret |
| `createdAt` | timestamp | yes | `serverTimestamp()` | Never updated |
| `updatedAt` | timestamp | yes | `serverTimestamp()` | Every profile write |

Document size: < 1 KB. Created with a transaction-free `setDoc` merge only if missing (`getDoc` then `setDoc` when absent) in `ensureUserProfile`.

### 2.4 Field Dictionary: `users/{uid}/tasks/{taskId}` (TBL-2)

| Field | Type | Required | Default / constraints | Notes |
|---|---|---|---|---|
| `title` | string | yes | trimmed 1 to 120 | Required; form blocks empty; plain text |
| `notes` | string | yes | `""` or 1 to 1000 | Optional; stored as `""` when empty, not null |
| `dueDate` | string or null | yes | `null` or `YYYY-MM-DD` valid calendar date, years 2000 to 2100 | Local date; drives Today, All Tasks sort, Calendar, Google all-day |
| `dueTime` | string or null | yes | `null` or `HH:mm` 00:00 to 23:59 | Must be `null` when `dueDate` is `null` |
| `priority` | string enum | yes | `high` \| `medium` \| `low`; default `medium` | `task.priority` |
| `projectId` | string or null | yes | `null` or existing project doc ID | No referential integrity in DB; app clears it on project delete; if a project doc is missing, the task shows no project and the next edit saves `projectId=null` |
| `subtasks` | array of maps | yes | 0 to 30 items; see 2.5 | Always sorted High, Medium, Low; never null |
| `status` | string enum | yes | `todo` \| `in_progress` \| `done`; default `todo` | Derived invariant, stored for filters and queries |
| `completedAt` | timestamp or null | yes | `null` | Non-null iff `status == "done"` |
| `calendar` | map | yes | see 2.6 | Always present with all keys |
| `createdAt` | timestamp | yes | `serverTimestamp()` | Never updated |
| `updatedAt` | timestamp | yes | `serverTimestamp()` | Every task write |

Document size bound: worst case 30 subtasks × (36-char UUID + 120-char title + 20-char priority + number + 1 boolean + 5 keys ≈ 350 bytes) ≈ 11 KB; plus 1 KB notes and metadata ≈ 14 KB, well below the 1 MiB Firestore limit.

### 2.5 Embedded Subtask Map (TBL-2a)

| Field | Type | Required | Constraints | Notes |
|---|---|---|---|---|
| `id` | string | yes | UUID v4; unique within the task | Generated by `expo-crypto` `randomUUID()`; AI items get UUIDs on save in the app |
| `title` | string | yes | trimmed 1 to 120 | AI output validated 1 to 120 |
| `priority` | string enum | yes | `high` \| `medium` \| `low` | Display group |
| `estimateMinutes` | integer | yes | AI output and stored range 5 to 480; AI prompt and response validation cap at 240; manual edits 5 to 480 | Steps of 5 in the editor |
| `isDone` | boolean | yes | `false` by default | Toggled per row |

Ordering invariant (INV-1): for all adjacent items, `rank(subtasks[i].priority) <= rank(subtasks[i+1].priority)` where `high=0`, `medium=1`, `low=2`. All mutations go through `src/features/tasks/taskRules.ts` pure functions; no screen edits the array directly.

| Operation | Rule |
|---|---|
| From AI | Stable sort by rank preserving AI order inside a group; assign UUIDs; `isDone=false`; reject count outside 3 to 7, estimate outside 5 to 240, invalid priority, empty title |
| Add subtask | Insert at end of chosen priority group; block if length == 30 |
| Edit title / estimate | Replace in place; validate 1 to 120 and integer 5 to 480 |
| Change priority | Remove item, insert at end of destination group |
| Move up / down | Swap with adjacent item only if same priority; at group edges return original array and disabled reason |
| Delete subtask | Remove item; status recompute per INV-2 |
| Toggle subtask | Flip `isDone`; status recompute per INV-2 |
| Toggle task checkbox | With subtasks: if all done, set all `isDone=false`; else set all `isDone=true`. Without subtasks: flip done state |

### 2.6 Task Calendar Map (embedded)

| Field | Type | Required | Constraints | Notes |
|---|---|---|---|---|
| `enabled` | boolean | yes | default `false` | User turned sync on for this task |
| `eventId` | string or null | yes | `null` or `/^[A-Za-z0-9_-]{5,1024}$/` | Google event ID in the Syncore calendar |
| `calendarId` | string or null | yes | `null` or stored Syncore calendar ID | Cached display copy of Worker creds value; never accepted from client for Worker calls |
| `syncStatus` | string enum | yes | `none` \| `pending` \| `synced` \| `error`; `none` iff `enabled == false` | See state machine Doc 3 A4 |
| `lastSyncedAt` | timestamp or null | yes | `null` or server timestamp | Set on each successful upsert |

Invariants:

- INV-3: `enabled == false` implies `syncStatus == "none"` and `eventId == null`. On successful removal (OP-12 toggle off, OP-13 clear due date, OP-14 delete task) the stored map is reset to its default: `{ enabled:false, eventId:null, calendarId:null, syncStatus:"none", lastSyncedAt:null }`. While `enabled == true`, `syncStatus` is one of `pending`, `synced`, `error`.
- INV-4: `enabled == true` implies `dueDate != null` and `syncStatus != "none"`.
- INV-5: turning sync off, clearing due date, or deleting a task calls API-8 delete before mutating/removing the doc; if delete fails, no local mutation.
- INV-6: editing title, notes, dueDate, or dueTime on a synced/pending/error task triggers API-8 upsert after the field save; completion, priority, project, and subtask-only edits never call API-8.

Default calendar map on create: `{ enabled: false, eventId: null, calendarId: null, syncStatus: "none", lastSyncedAt: null }`.

### 2.7 Field Dictionary: `users/{uid}/projects/{projectId}` (TBL-3)

| Field | Type | Required | Constraints | Notes |
|---|---|---|---|---|
| `name` | string | yes | trimmed 1 to 60 | Duplicates allowed |
| `createdAt` | timestamp | yes | `serverTimestamp()` | Never updated |
| `updatedAt` | timestamp | yes | `serverTimestamp()` | On rename |

Project tint is never stored; `projectTint(projectId)` derives index `fnv1a32(projectId) % 4` in `src/features/projects/projectTint.ts`. No description, color, icon, status, or owner fields exist.

### 2.8 Enumerations

| Enum | Values | Stored as | Rank / order |
|---|---|---|---|
| Task priority | `high`, `medium`, `low` | lowercase string | high=0, medium=1, low=2 |
| Task status | `todo`, `in_progress`, `done` | lowercase snake string | Display order in filters: todo, in_progress, done |
| Subtask priority | `high`, `medium`, `low` | lowercase string | Same rank as task priority |
| Calendar sync status | `none`, `pending`, `synced`, `error` | lowercase string | State machine Doc 3 A4 |
| Theme preference (device only) | `system`, `light`, `dark` | AsyncStorage string | Not in Firestore |
| Worker connect state | `pending`, `connected`, `error`, `expired` | KV JSON | Live OAuth states use pending/connected/error; expired is synthesized by API-6 when key is missing |

Stored values never change spelling; labels come from copy (B9). Adding an enum value requires updating validators, rules tests, copy, and this table.

### 2.9 Derived State Rules (INV-2)

- `completedAt` is non-null exactly when `status == "done"`.
- Zero subtasks: status changes only through the task checkbox (`withCompletion(task, done, now)`): done -> `done` with `completedAt = now` (keep original completedAt if already done and now null); not done -> `todo` or `in_progress`? Zero subtasks not done is `todo` only.
- One or more subtasks: after any subtask change, `doneCount == 0` -> `todo`; `0 < doneCount < total` -> `in_progress`; `doneCount == total` -> `done`. `completedAt` is set to `now` when transitioning into `done`, kept if already `done` and `completedAt` exists, and set to `null` otherwise.
- Task checkbox with subtasks (`toggleAllSubtasks`): if currently `status == "done"` (or all subtasks done) -> set all `isDone=false`, status `todo`, `completedAt=null`; else set all `isDone=true`, status `done`, `completedAt=now`.
- Deleting the last subtask keeps checkbox intent: if task was `done` or had all subtasks done, remain `done`; otherwise become `todo`. Implementation: `removeSubtask` computes new list; if new length is 0, status = current status == `done` ? `done` : `todo`; completedAt adjusted accordingly.
- INV-7: a task list update, project unassignment, or subtask toggle writes the entire task doc fields atomically with `updateDoc`; no partial array writes.

## 3. Indexes

### 3.1 Composite Indexes (`firebase/firestore.indexes.json`)

| Index ID | Collection scope | Fields | Serves | Reason |
|---|---|---|---|---|
| IDX-1 | `users/{uid}/tasks` | `status` ASC, `dueDate` ASC | Q-1a (both statuses), Q-3 dated/undated with status filter | Equality on `status` plus range/order/equality on `dueDate` |
| IDX-2 | `users/{uid}/tasks` | `projectId` ASC, `dueDate` ASC | Q-7 dated/undated | Equality on `projectId` plus inequality/order on `dueDate` |

Indexes for the `tasks` subcollection are declared in `firestore.indexes.json` with `collectionGroup: "tasks"` and `queryScope: "COLLECTION"`. Because every task lives in a subcollection named `tasks`, each index applies to every user's `tasks` subcollection. No collection group query is ever run. Single-field indexes are automatic.

Exact index definitions (contract for Phase 2):

| Index | collectionGroup | queryScope | Fields |
|---|---|---|---|
| IDX-1 | `tasks` | `COLLECTION` | `status` ASCENDING, `dueDate` ASCENDING |
| IDX-2 | `tasks` | `COLLECTION` | `projectId` ASCENDING, `dueDate` ASCENDING |

### 3.2 Single-Field Indexes (automatic)

| Query | Fields used | Automatic index |
|---|---|---|
| Q-1b | `dueDate` equality | `dueDate` ASC |
| Q-2 | `dueDate` range + orderBy | `dueDate` ASC |
| Q-3a unfiltered | `dueDate != null` + orderBy | `dueDate` ASC |
| Q-3b unfiltered | `dueDate == null` | `dueDate` ASC |
| Q-4 | `createdAt` orderBy | `createdAt` DESC (single-field indexes support both directions) |
| Q-6 | `projectId` equality | `projectId` ASC |

No index on `subtasks`, `notes`, `title`, or `calendar`; no full-text search exists in v1.

## 4. Query Catalog

All queries run client-side through the Firebase JS SDK, scoped to `users/{uid}`. "Refresh" states when a screen refetches: on mount/focus (ADR-6), after a mutation affecting data, or pull-to-refresh. No `onSnapshot` listeners.

| ID | Caller | Query shape | Limit | Sort / merge | Refresh |
|---|---|---|---|---|---|
| Q-1a | SCR-4 Today overdue | Two queries on `tasks`: (1) `where("status","==","todo")`, `where("dueDate","<",today)`, `orderBy("dueDate","asc")`; (2) same with `"in_progress"` | 50 each | Merge, sort `dueDate` asc then priority rank asc then `createdAt` asc | Focus, pull-to-refresh, after task completion/delete/edit or date change |
| Q-1b | SCR-4 Today list & summary | `where("dueDate","==",today)` | 100 | Sort priority rank asc then `createdAt` asc; done tasks sorted after open tasks by `completedAt` desc | Same as Q-1a |
| Q-2 | SCR-14 Calendar month | `where("dueDate",">=",firstDay)`, `where("dueDate","<=",lastDay)`, `orderBy("dueDate","asc")` | 300 | Group by `dueDate`; inside day timed tasks by `dueTime` asc then priority rank; untimed after timed sorted by priority rank then `createdAt` | On month change, focus, after mutation, pull-to-refresh |
| Q-3 | SCR-5 All Tasks (optional status filter) | Two queries with optional `where("status","==",filter)`: (a) `where("dueDate","!=",null)`, `orderBy("dueDate","asc")`; (b) `where("dueDate","==",null)` | 101 and 100 | Dated sort `dueDate` asc then priority rank asc then `createdAt` desc; undated append sorted priority rank asc then `createdAt` desc; display first 100, show limit banner if truncated (a returned 101 or b returned 100 or sum > 100) | Focus, pull-to-refresh, after mutation, on filter change |
| Q-4 | SCR-11 grid, SCR-6 picker, after create/rename/delete | `projects` `orderBy("createdAt","desc")` | 100 | Direct; picker sorts client-side by name asc for display | Focus, pull-to-refresh, after project mutation |
| Q-5 | SCR-12 header, SCR-13 rename, delete confirm | `getDoc(projects/{projectId})` | 1 | none | On focus, after rename |
| Q-6 | SCR-11 counts, SCR-12 counts, project delete | `tasks` `where("projectId","==",projectId)`, select `projectId`, `status` (and doc ref for delete) | 500 | Count per project: `total` = docs, `done` = `status == "done"`; for grid, one Q-6 per project in parallel (max 10 projects? see note) | With Q-4 on Projects focus/refresh |
| Q-7 | SCR-12 Project Detail task list | Same shape as Q-3 with mandatory `where("projectId","==",projectId)`: (a) dated + optional status; (b) undated + optional status | 101 and 100 | Same sort/merge as Q-3; display first 100 with limit banner if truncated | Focus, after task mutation, pull-to-refresh |

Query notes:

- QN-1: Today uses device-local date string from `src/lib/dates.ts` `todayLocalDate()`; it recomputes on app foreground and on pull-to-refresh so the day rolls over without restart.
- QN-2: Q-3 and Q-7 dated queries use `dueDate != null` (inequality) with `orderBy("dueDate","asc")`; Firestore excludes null due dates from the range so they must be ordered by that field; this is supported because the inequality and order are on the same field. Undated tasks come from the separate null equality query.
- QN-3: Q-3/Q-7 run both queries in parallel and merge; if either fails, the screen shows the error state (no partial list shown as complete).
- QN-4: Filter chips on SCR-5 apply server-side via the optional status clause on both Q-3 queries. SCR-12 has no filter chips in v1, so Q-7 runs unfiltered; its optional status clause exists for reuse but no v1 UI sends it.
- QN-5: Q-6 grid cost = P queries (P = project count, max 100). To bound free-tier reads and latency, Projects grid runs Q-6 only for the first 20 projects and shows "Task counts for the first 20 projects only" Caption under the grid when more exist; Q-4 limit is 100. This is a documented v1 limit, not pagination. Project Detail always computes Q-6 for its own project. At 100 tasks per project this is at most ~2,000 doc reads per Projects open at 20 projects × 100 tasks; typical projects are far smaller. Monitoring (DEP-4) catches heavy use.
- QN-6: Deletion and batch limits use Firestore 500-write batch limit; chunks of 400 leave headroom. Q-6 limit 500 bounds project-delete tasks; if a project has more than 500 tasks (possible via many adds), delete loops: query next 400 tasks with `projectId == id` and batch-unassign + batch-delete the project only after no tasks remain. Implementation in `deleteProjectCascade` loops until query returns 0, max 20 iterations, otherwise fails with retryable error. Idempotent because it always re-queries tasks with that `projectId`.
- QN-7: Account deletion loops Q-3-like task fetch (`limit(400)`, no sort needed via `where("dueDate","!=",null)`? Simpler: use `query(tasksCol(uid), limit(400))` which needs no index) deleting each page, then projects in pages of 400, then user doc, then Auth user. Firestore client `limit` query without orderBy uses auto single-field index on document name (`__name__`). No sort.
- QN-8: Q-4 limit 100; if 100 projects exist, New project button is disabled with helper "You've reached 100 projects. Delete one to add another." (limit message from B9? Add to copy: `projects.limit` = "You've reached 100 projects. Delete one to add another." and `projects.limitHelper` same. Include in Doc 4 and note copy addition; ideally add to B9 table. We'll edit B9 to add these rows.)
- QN-9: All queries pass `uid` from `auth.currentUser.uid`; no query accepts uid from route params.

## 5. Worker KV Schema

KV namespace binding `SYNCORE_KV`. All values are strings (KV stores strings). JSON values are `JSON.stringify` objects. Keys are lowercase ASCII. `expirationTtl` used on state and rate keys; creds have no TTL.

### 5.1 KV Records (TBL-4)

| Key | Value type | TTL | Read by | Written by | Deleted by |
|---|---|---|---|---|---|
| `google:creds:{uid}` | base64 string of AES-256-GCM envelope (5.2) | none | API-5, API-7, API-8, API-9 | API-5 only | API-9, or overwritten by API-5 reconnect |
| `oauth:state:{state}` | JSON `{ uid, timeZone, status, calendarEmail, errorCode, createdAt }` | 600 s from creation; `put` on update without expiration resets TTL — Worker passes remaining or full 600 s on update (safe upper bound) | API-5, API-6 | API-4 creates; API-5 updates | expires; no explicit delete needed |
| `ratelimit:ai:{uid}:{YYYY-MM-DD}` | JSON `{ count: number, expiresAt: epochMs }` | 172800 s (48 h) | API-2 (read-modify-write) | API-2 on allowed start | expiry |
| `ratelimit:connect:{uid}:{YYYY-MM-DD-HH}` | JSON `{ count: number, expiresAt: epochMs }` | 7200 s (2 h) | API-4 | API-4 on allowed start | expiry |

KV consistency note: KV is eventually consistent globally; rate counters may undercount across edge locations. This is accepted: limits are best-effort abuse controls, Groq free-tier limits are the hard spend guard, and $0 means there is no bill to run up. Document in README and SEC-11.

### 5.2 Encrypted Credential Envelope (`google:creds:{uid}`)

- Algorithm: AES-256-GCM via WebCrypto `crypto.subtle`.
- Key: `TOKEN_ENCRYPTION_KEY` secret, base64-decoded to exactly 32 bytes; Worker fails closed with 500 `INTERNAL_ERROR` on API-5/7/8 if missing or wrong length (no plaintext fallback).
- IV: 12 random bytes per encryption via `crypto.getRandomValues`.
- Envelope: single base64 string of `version(1 byte = 1) || iv(12 bytes) || ciphertext+tag`. No plaintext metadata outside ciphertext.
- Plaintext JSON: `{ "refreshToken": string, "calendarId": string, "calendarEmail": string, "timeZone": string, "scopes": string, "connectedAt": string ISO }`.
- Additional authenticated data: none (version byte is inside plaintext? Keep version outside as prefix; AAD = UTF-8 `"syncore:google-creds:v1:" + uid` binds ciphertext to uid). State that AAD includes uid so a copied blob fails under another uid.
- Decryption failure: treat creds as invalid; API-7 returns `connected:false, needsReconnect:true`; API-8 returns 409 `CALENDAR_RECONNECT_REQUIRED`; API-5 overwrite creates fresh creds.
- Never log key, plaintext, ciphertext, iv, or refresh token; tests grep captured KV writes for token text (TEST-17).

### 5.3 OAuth State Record

`{ uid, timeZone, status: "pending"|"connected"|"error", calendarEmail: string|null, errorCode: "ACCESS_DENIED"|"GOOGLE_CONNECT_FAILED"|null, createdAt: epochMs }`. State token = 32 random bytes hex (64 chars), generated with WebCrypto. A state is valid only if record exists, uid matches the authenticated caller (API-6), and status is read-only from API-6. API-5 consumes it logically by allowing transition only from `pending`; duplicate callback hits see status `connected` or `error` and return HTML 400 "This link was already used."

## 6. Access Policies and Rules

### 6.1 Role Matrix

| Principal | `users/{uid}` | `users/{uid}/projects/*` | `users/{uid}/tasks/*` | Any other path | Worker `/v1/*` | Worker callback |
|---|---|---|---|---|---|---|
| Unauthenticated | deny | deny | deny | deny | 401 | allowed only with valid pending state |
| Signed-in owner (`auth.uid == uid`) | read, create, update | read, create, update, delete | read, create, update, delete | deny | allowed for own uid; 20 AI breakdown starts/day; 10 connect starts/hour | state must belong to uid |
| Signed-in other user | deny | deny | deny | deny | own uid only; cannot name another uid | 400/404 on uid mismatch |
| Admin | N/A: no admin role exists | N/A | N/A | N/A | N/A | N/A |

### 6.2 Firestore Rules Contract

Authoritative rules text is in Doc 2 Section 4.2 (`firebase/firestore.rules`); behavior:

- `isOwner(userId)` requires non-null `request.auth` and `request.auth.uid == userId`.
- `users/{userId}` and nested `projects/{projectId}` and `tasks/{taskId}`: `allow read, write` only when `isOwner`.
- Nested catch-all inside `users/{userId}/{document=**}` and root catch-all: `allow read, write: if false`.
- No field-shape validation in rules; data validity is enforced by the app services and Worker. A user can only corrupt their own data. Rules tests (TEST-4) prove ownership and denial.
- `users/{uid}` profile creation after Auth registration is a client write under the owner's own uid, so rules allow it.
- Rule deployment is part of Phase 2 and Phase 9 (`firebase deploy --only firestore:rules,firestore:indexes`).

### 6.3 Worker Authorization Contract

- Every `/v1/*` call: `Authorization: Bearer <Firebase ID token>`; Worker derives `uid = payload.sub` only after JWKS signature, issuer, audience, expiry, issued-at, and `sub` checks (Doc 2 Section 3.2).
- Worker never accepts uid, email, calendarId, or OAuth tokens in request bodies.
- API-6 requires state record `uid == token uid`; mismatch returns 404 `NOT_FOUND` (does not confirm another user's state exists).
- Callback `/oauth/google/callback` is protected by single-use state and has no Firebase auth; it never returns tokens or email in HTML.
- All `/v1/*` responses include `Cache-Control: no-store`; JSON content type; body size limit 16 KB.

## 7. Write Operations and Lifecycle

### 7.1 Operation Catalog

| ID | Operation | Service | Firestore writes | Worker call | Side effects / order | Traces |
|---|---|---|---|---|---|---|
| OP-1 | Ensure profile on register/Google first sign-in | `authService` | `setDoc(users/{uid})` if missing | none | Auth user exists first; if profile write fails, retry before navigating | US-1, FR-1, FR-2 |
| OP-2 | Create task | `taskService.createTask` | `addDoc(tasks)` with defaults | none | Returns new taskId; opens Task Detail | US-2, FR-3, TBL-2 |
| OP-3 | Update task fields (no calendar-affecting change) | `taskService.updateTaskFields` | `updateDoc` fields + `updatedAt` | none | Priority, project, or non-synced changes | US-2, FR-3 |
| OP-4 | Update synced fields | `calendarSyncService.saveAndSyncTask` | `updateDoc` fields + `calendar.syncStatus="pending"`, `updatedAt` | API-8 upsert | On success `updateDoc` calendar `{enabled:true, eventId, calendarId, syncStatus:"synced", lastSyncedAt: serverTimestamp()}`; on failure `updateDoc` `{calendar.syncStatus:"error"}`; field edits remain saved | US-10, FR-14, API-8, INV-6 |
| OP-5 | Toggle task checkbox (no subtasks) | `taskService.setTaskDone` | `updateDoc` status, completedAt, updatedAt | none | Completion-only change never calls Worker | US-2, FR-4, INV-6 |
| OP-6 | Toggle task checkbox (with subtasks) | `taskService.toggleAllSubtasks` | `updateDoc` subtasks all done/undone, status, completedAt, updatedAt | none | No Worker call | US-2, US-5, FR-4, FR-8, INV-6 |
| OP-7 | Toggle one subtask | `taskService.toggleSubtask` | `updateDoc` subtasks, status, completedAt, updatedAt | none | Optimistic UI; revert on failure | US-5, FR-8 |
| OP-8 | Edit/add/delete/reorder subtask | `taskService.applySubtaskChange` | `updateDoc` subtasks, status, completedAt, updatedAt | none | Pure `taskRules`; limit 30; ordering INV-1 | US-5, FR-8 |
| OP-9 | Save AI checklist | `taskService.saveGeneratedSubtasks` | `updateDoc` subtasks (3 to 7 with UUIDs, isDone false), status, completedAt null, updatedAt | none (API-3 already returned) | Single atomic update. Before writing, re-read the task in a transaction: if `subtasks.length != 0`, abort with `CONFLICT` and show the save-error state. | US-5, FR-7, INV-1, INV-2 |
| OP-10 | Enable calendar sync | `calendarSyncService.enableSync` | `updateDoc` calendar `{enabled:true, syncStatus:"pending", eventId:null, calendarId:null, lastSyncedAt:null}` then API-8 upsert then success update | API-8 upsert | Requires `dueDate` and connection; if not connected, connect prompt first and resume | US-10, FR-14 |
| OP-11 | Retry calendar sync | `calendarSyncService.retrySync` | `updateDoc` `syncStatus="pending"` -> API-8 -> success update or error update | API-8 upsert | Uses current task fields and stored eventId | US-10, FR-14 |
| OP-12 | Disable calendar sync | `calendarSyncService.disableSync` | After Worker success: `updateDoc` calendar reset to default off map | API-8 delete | If Worker delete fails, no Firestore write; show `gcal.sync.removeFailed` | US-10, FR-14, INV-5 |
| OP-13 | Clear due date on synced task | `calendarSyncService.clearDueDateAndRemoveEvent` | After Worker success: `updateDoc` dueDate null, dueTime null, calendar reset off | API-8 delete | Worker failure blocks save | US-10, INV-5 |
| OP-14 | Delete task | `taskService.deleteTask` | If calendar event exists: after Worker success `deleteDoc`; else directly `deleteDoc` | API-8 delete when `eventId` exists and `enabled` | Worker failure keeps task | US-2, US-10, INV-5 |
| OP-15 | Create project | `projectService.createProject` | `addDoc(projects)` | none | Name 1 to 60; block at 100 via Q-4 count | US-8, FR-11 |
| OP-16 | Rename project | `projectService.renameProject` | `updateDoc` name, updatedAt | none | | US-8, FR-11 |
| OP-17 | Delete project | `projectService.deleteProjectCascade` | Loop Q-6: batch update `projectId=null` on up to 400 tasks; then `deleteDoc(project)` in same final batch as last unassign chunk | none | Idempotent; tasks kept; retry safe | US-8, FR-11, QN-6 |
| OP-18 | Save user profile name | `profileService.updateDisplayName` | `updateDoc(users/{uid})` displayName, updatedAt | none | Also `updateProfile(auth.currentUser)`; if Auth update succeeds and Firestore fails, retry Firestore; if Firestore succeeds and Auth fails, retry Auth | US-11, FR-15 |
| OP-19 | Persist calendar connection flags | `profileService.setCalendarConnection` | `updateDoc(users/{uid})` calendarConnected, calendarEmail, updatedAt | none | Called after connect, disconnect, and API-7 status | US-10, US-11 |
| OP-20 | Disconnect calendar (Settings) | `googleCalendarService.disconnect` | After Worker success `updateDoc(users/{uid})` calendarConnected=false, calendarEmail=null | API-9 `{deleteCalendar:false}` | Events stay in Google | US-10, FR-13 |
| OP-21 | Delete account step 1: Google cleanup | `accountService.cleanupGoogle` | After Worker success `updateDoc` calendar flags false/null | API-9 `{deleteCalendar:true}` | Failure stops flow, nothing deleted | US-11, FR-20, API-9 |
| OP-22 | Delete account step 2: Firestore delete | `accountService.deleteFirestoreData` | Loop query tasks `limit(400)` batch delete; loop projects `limit(400)` batch delete; `deleteDoc(users/{uid})` (tasks first: all tasks -> all projects -> user) | none | Failure stops before step 3; retry restarts step 2 | US-11, FR-20 |
| OP-23 | Delete account step 3: Auth delete | `accountService.deleteAuthUser` | none | none (Firebase Auth) | Requires recent login; re-auth handled before step 1 | US-11, FR-20 |
| OP-24 | Sign out | `authService.signOut` | none | none | Clears session; clears in-memory task/project caches | US-1, FR-1 |

### 7.2 Transaction and Consistency Notes

- Single-document writes are atomic in Firestore. v1 needs no multi-document transactions: project delete uses batched writes chunked at 400 (each chunk atomic; the whole operation is retryable and idempotent), and account deletion is a sequenced set of chunked batches, resumable by retry.
- Task document updates always write the whole `subtasks` array plus derived fields in one `updateDoc`; no array element path updates.
- Optimistic UI is used only for subtask/task ticks; state is replaced by the Firestore result or reverted on error.
- After any task mutation the calling screen refetches or patches local list state from the authoritative returned doc; screens do not keep global caches beyond a lightweight in-memory store per hook.

### 7.3 Validation Boundaries

| Boundary | Validator | Rejects |
|---|---|---|
| Task form (app) | `taskRules.validateTaskInput` | Empty/overlong title, notes > 1000, time without date, bad date string, unknown project |
| Subtask editor (app) | `taskRules.validateSubtaskInput` | Empty/overlong title, estimate outside 5 to 480 or non-integer, 31st subtask, cross-group move |
| AI request (Worker) | Zod schema in `worker/src/schema.ts` | Missing/extra keys, bad enums, bad dates, >16 KB body, answers not exactly 5 |
| AI response (Worker) | Zod + `normalizeQuestions` / `normalizeSubtasks` | Wrong question count, options outside 2 to 4, subtask count outside 3 to 7, estimate outside 5 to 240, invalid priority |
| Calendar sync (Worker) | Zod schema | Bad taskId/eventId chars, missing timed fields, bad ISO, duration > 24 h, client-sent calendarId/timeZone |
| Firestore rules | Ownership only | Any access to another uid's path or unknown path |

## 8. Seed and Test Data

### 8.1 Rules Test Data (`@firebase/rules-unit-testing`)

- Project ID `demo-syncore-rules`; emulator only.
- Users: `alice` (authenticated context `uid: "alice"`), `bob` (`uid: "bob"`), anonymous context.
- Alice writes `users/alice`, `users/alice/projects/p1`, `users/alice/tasks/t1` with minimal valid maps (`displayName/email/createdAt/updatedAt`, project `name/createdAt/updatedAt`, task full TBL-2 defaults). Tests assert Alice succeeds; Bob reading or writing any alice path is denied; anonymous denied; writes to `users/alice/other/x` denied; root `tasks/x` denied. TEST-4.

### 8.2 Emulator Seed (`firebase/seed.mjs`)

- Guard: requires both `FIRESTORE_EMULATOR_HOST` and `FIREBASE_AUTH_EMULATOR_HOST`; exits with an error if either is missing or if `FIREBASE_PROJECT_ID` is not `demo-syncore-rules` or `syncore-dev`. Refuses production project IDs.
- Requires env `SEED_PASSWORD` (minimum 8 characters, no default in code). Creates Auth emulator user `dev@syncore.local` with that password via Auth emulator REST API, then writes fixed Firestore documents with `setDoc` (overwrite, no duplicates on re-run).
- Profile: `users/{uid}` with `displayName: "Dev Tester"`, `email: "dev@syncore.local"`, `calendarConnected: false`, `calendarEmail: null`.
- Projects (fixed IDs): `proj-health` ("Health"), `proj-thesis` ("Thesis").
- Tasks (fixed IDs, owner `users/{uid}/tasks/{id}`):

| ID | title | dueDate | dueTime | priority | projectId | status | subtasks summary | calendar |
|---|---|---|---|---|---|---|---|---|
| `task-today-timed` | "Review for biology exam" | today (seed run date) | "09:00" | high | `proj-thesis` | in_progress | 4: 1 High done 25 min, 1 High 30 min, 1 Medium 20 min, 1 Low 10 min | off |
| `task-overdue` | "Submit library book" | today minus 3 days | null | medium | null | todo | 0 | off |
| `task-today-done` | "Drink water" | today | null | low | `proj-health` | done | 0 | off |
| `task-undated` | "Plan weekend trip" | null | null | high | null | todo | 3 (High 15, Medium 20, Low 10), none done | off |
| `task-tomorrow` | "Buy groceries" | today plus 1 day | "18:30" | medium | null | todo | 0 | off |
| `task-synced-demo` | "Call dentist" | today plus 2 days | "10:00" | medium | `proj-health` | todo | 0 | on, eventId `evt_demo_00001`, calendarId `demo@group.calendar.google.com`, syncStatus `synced`, lastSyncedAt now |

- Subtask IDs are fixed UUID strings (`00000000-0000-4000-8000-000000000001` ... `...010`) so component tests and manual runs are deterministic. Timestamps use a fixed base derived from the seed run date.
- `task-synced-demo` is for UI-only demonstration; its event does not exist in Google. Turning off or deleting it in manual tests against a staging Worker will return Calendar 404, which counts as success (idempotent delete), so the flow stays safe.
- Seed output prints the test email and task count only; never prints the password.

### 8.3 Sample Task Document (reference shape)

```json
{
  "title": "Review for biology exam",
  "notes": "Midterm covers chapters 1 to 6",
  "dueDate": "2026-12-21",
  "dueTime": "09:00",
  "priority": "high",
  "projectId": "proj-thesis",
  "subtasks": [
    { "id": "00000000-0000-4000-8000-000000000001", "title": "Review cell division diagrams", "priority": "high", "estimateMinutes": 25, "isDone": true },
    { "id": "00000000-0000-4000-8000-000000000002", "title": "Practice genetics problems", "priority": "high", "estimateMinutes": 30, "isDone": false },
    { "id": "00000000-0000-4000-8000-000000000003", "title": "Summarize ecology chapter", "priority": "medium", "estimateMinutes": 20, "isDone": false },
    { "id": "00000000-0000-4000-8000-000000000004", "title": "Skim chapter 6 key terms", "priority": "low", "estimateMinutes": 10, "isDone": false }
  ],
  "status": "in_progress",
  "completedAt": null,
  "calendar": { "enabled": false, "eventId": null, "calendarId": null, "syncStatus": "none", "lastSyncedAt": null },
  "createdAt": "2026-12-20T08:00:00Z",
  "updatedAt": "2026-12-20T08:05:00Z"
}
```

### 8.4 Sample KV Credential (plaintext before encryption, for tests only)

```json
{
  "refreshToken": "1//test-refresh-token-not-real",
  "calendarId": "abc123@group.calendar.google.com",
  "calendarEmail": "tester@gmail.com",
  "timeZone": "Asia/Manila",
  "scopes": "openid email https://www.googleapis.com/auth/calendar.app.created",
  "connectedAt": "2026-12-21T01:00:00.000Z"
}
```

Stored value is the base64 envelope from 5.2; tests decrypt to compare and assert the raw KV string does not contain `refreshToken` or the token text.

## 9. Migrations, Backups, Retention, and Limits

### 9.1 Migrations

- N/A: Firestore is schemaless and v1 is the first release. Forward compatibility rule: readers treat missing optional nested fields with defaults (`notes ?? ""`, `calendar ?? defaultOffMap`, missing `subtask.isDone ?? false`); writers always write complete shapes. If a breaking schema change ever ships (v2+), it must ship with a migration note in this doc and a one-time client-side migration routine run by the signed-in owner, or a Worker endpoint; no ad hoc console edits.
- Rules and indexes are code: versioned in `firebase/` and deployed with Firebase CLI; changes reviewed in git.
- KV records: key versioning via envelope version byte; changing `TOKEN_ENCRYPTION_KEY` requires every user to disconnect/reconnect Google Calendar (runbook in Doc 2 5.9).

### 9.2 Backups and Recovery

- N/A under Spark: managed Firestore backups and scheduled exports require billing; not enabled. Accepted risk (PRD 5.5, Doc 2 5.6) with owner warned in README.
- Compensation: v1 data is small and personal; the owner can inspect and correct via Firebase Console. Google Calendar events live in Google Calendar independently of Syncore. KV credentials are recreatable by reconnecting Google Calendar; lost KV data never touches task data.
- Rollback: app and Worker roll back through git and Worker deployments; rules/indexes roll back by redeploying the previous committed file.

### 9.3 Retention

| Data | Retained until | Deleted by |
|---|---|---|
| Profile, tasks, projects | Account deletion | OP-22, then Auth delete |
| Google refresh token + calendar metadata | Disconnect or account deletion, or overwritten on reconnect | API-9 |
| OAuth state | 600 s TTL | KV expiry |
| Rate counters | 48 h (AI) / 2 h (connect) TTL | KV expiry |
| Worker logs | Cloudflare free-plan retention window | Cloudflare |
| Syncore Google Calendar and events | Disconnect (kept), account deletion (deleted), or user deletes the calendar in Google | API-9 with `deleteCalendar:true` |

### 9.4 Limits and Quotas (schema-level guardrails)

| Limit | Value | Enforced by | Behavior at limit | Related |
|---|---|---|---|---|
| Subtasks per task | 30 | `taskRules` + copy | Add disabled, message `task.detail.subtaskLimit` | US-5 |
| Task title | 120 chars | form `maxLength` + validator | Input blocks further typing | US-2 |
| Task notes | 1,000 chars | form + validator | Counter + error | US-2 |
| Project name | 60 chars | form + validator | Input blocks further typing | US-8 |
| Projects per user | 100 | Q-4 count before create | New project disabled with `projects.limit` | US-8 |
| Answers per wizard | exactly 5 | Worker Zod | 400 `VALIDATION_ERROR` | US-4 |
| Question count / options | 5 / 2 to 4 | Worker normalization | Retry once then 502 | US-4 |
| Subtasks from AI | 3 to 7, estimate 5 to 240 | Worker normalization | Retry once then 502 | US-5 |
| Manual estimate | 5 to 480 integer | Subtask editor validator | Inline error `subtask.estimateRange` | US-5 |
| AI breakdown starts | 20/user/UTC day | Worker KV counter on API-2 | 429 `AI_DAILY_LIMIT_REACHED` | US-12 |
| Connect starts | 10/user/UTC hour | Worker KV counter on API-4 | 429 `RATE_LIMITED` | US-10 |
| Worker request body | 16 KB | Worker middleware | 413 `PAYLOAD_TOO_LARGE` | SEC-11 |
| All Tasks rows | 100 displayed (101/100 fetched) | Q-3 | Limit banner | US-7 |
| Project tasks rows | 100 displayed | Q-7 | Limit banner | US-8 |
| Today overdue / today | 100 merged / 100 | Q-1a/Q-1b | Oldest overdue kept; banner "Showing the first 100 overdue tasks." if truncated (add copy `today.overdueLimit`) | US-6 |
| Calendar month tasks | 300 | Q-2 | Banner `calendar.limit` "This month has more than 300 tasks. Some dots may be incomplete." | US-9 |
| Projects with live counts | 20 | QN-5 | Caption `projects.countsNote` | US-8 |

### 9.5 Schema Traceability (requirements to backend objects)

| Requirement | Tables / KV | Ops | Queries / indexes | APIs | Tests |
|---|---|---|---|---|---|
| US-1 | TBL-1 | OP-1, OP-24 | Direct profile doc read for greeting | Firebase Auth | TEST-1, TEST-2 |
| US-2 | TBL-2 | OP-2, OP-3, OP-5, OP-6, OP-14 | Q-3, Q-7 | API-8 (delete path) | TEST-3, TEST-4, TEST-13, TEST-14 |
| US-3 | none | none | none | none (no call on No) | TEST-5 |
| US-4 | none | none | none | API-2 | TEST-6, TEST-7, TEST-16 |
| US-5 | TBL-2, TBL-2a | OP-7, OP-8, OP-9 | none beyond task doc | API-3 | TEST-3, TEST-8, TEST-9 |
| US-6 | TBL-2 | OP-5, OP-6, OP-7 | Q-1a, Q-1b | none | TEST-10 |
| US-7 | TBL-2 | OP-5 | Q-3, IDX-1 | none | TEST-10 |
| US-8 | TBL-3, TBL-2.projectId | OP-15, OP-16, OP-17 | Q-4, Q-5, Q-6, Q-7, IDX-2 | none | TEST-10 |
| US-9 | TBL-2.dueDate/dueTime | OP-2, OP-3 | Q-2 | none | TEST-11 |
| US-10 | TBL-2.calendar, TBL-4a/b | OP-4, OP-10 to OP-14, OP-19, OP-20 | none | API-4 to API-9 | TEST-12, TEST-13, TEST-14 |
| US-11 | TBL-1, TBL-4a | OP-18 to OP-23 | Q-4 | API-7, API-9 | TEST-15 |
| US-12 | all | all | all queries bounded | all rate limits | TEST-16, TEST-17, TEST-18 |
| NFR-2 | TBL-1..4 rules | all | all owner-scoped | Worker auth | TEST-4, TEST-16, TEST-17 |
| NFR-4 | all | batches at 400 | Q-1a to Q-7 limits, QN-5 | rate limits | TEST-10, TEST-16 |

## 10. Full Requirements Traceability Matrix

### 10.1 User Stories to Everything

| Story | FR | Screens | Flows | Data / API / Q | Components | Tests | Phase |
|---|---|---|---|---|---|---|---|
| US-1 | FR-1, FR-2 | SCR-1, SCR-2, SCR-3, SCR-4 | FLOW-1 | TBL-1, OP-1, OP-24, Firebase Auth, Google ID token | CMP-1, CMP-2, CMP-3, CMP-13, CMP-26 | TEST-1, TEST-2, TEST-19 | 3 |
| US-2 | FR-3, FR-4, FR-18 | SCR-6, SCR-7, SCR-8, SCR-4, SCR-5 | FLOW-2, FLOW-4 | TBL-2, TBL-2a, OP-2, OP-3, OP-5, OP-6, OP-14, API-8 | CMP-1, CMP-3, CMP-10, CMP-12, CMP-13, CMP-17, CMP-20 | TEST-3, TEST-4, TEST-14, TEST-19 | 2, 5 |
| US-3 | FR-5 | SCR-8, SCR-9 | FLOW-2 | No request on No; no writes | CMP-11, CMP-26 | TEST-5, TEST-19 | 6 |
| US-4 | FR-6, FR-16 | SCR-10 | FLOW-3 | API-2, Worker Zod, KV rate limit | CMP-14, CMP-16, CMP-23, CMP-24 | TEST-6, TEST-7, TEST-16, TEST-18 | 4, 6 |
| US-5 | FR-4, FR-7, FR-8 | SCR-8, SCR-10 | FLOW-3, FLOW-4 | TBL-2a, OP-7, OP-8, OP-9, API-3 | CMP-6, CMP-8, CMP-9, CMP-10, CMP-17 | TEST-3, TEST-8, TEST-9, TEST-19 | 2, 4, 6 |
| US-6 | FR-9, FR-17 | SCR-4 | FLOW-1 exit, FLOW-4 | TBL-2, Q-1a, Q-1b | CMP-5, CMP-6, CMP-7, CMP-8, CMP-10, CMP-14, CMP-15, CMP-16, CMP-26 | TEST-10, TEST-20 | 5 |
| US-7 | FR-10 | SCR-5 | Today See all | TBL-2, Q-3, IDX-1 | CMP-4, CMP-5, CMP-13, CMP-14, CMP-16 | TEST-10 | 5 |
| US-8 | FR-11 | SCR-11, SCR-12, SCR-13, SCR-6 | FLOW-7 | TBL-3, Q-4, Q-5, Q-6, Q-7, IDX-2, OP-15 to OP-17 | CMP-1, CMP-5, CMP-8, CMP-12, CMP-15, CMP-16, CMP-18 | TEST-10 | 2, 5 |
| US-9 | FR-12 | SCR-14, SCR-6 | FLOW-6 | TBL-2, Q-2, date helpers | CMP-5, CMP-19, CMP-2 | TEST-11 | 5 |
| US-10 | FR-13, FR-14, FR-16, FR-19 | SCR-7, SCR-8, SCR-15, SCR-16 | FLOW-5 | TBL-2.calendar, TBL-4a/b, OP-4, OP-10 to OP-14, OP-19, OP-20, API-4 to API-9 | CMP-13, CMP-25, CMP-11, CMP-26 | TEST-12, TEST-13, TEST-14, TEST-17, TEST-19 | 7 |
| US-11 | FR-15, FR-20 | SCR-15, SCR-17 | FLOW-8 | TBL-1, TBL-4a, OP-18 to OP-23, API-7, API-9 | CMP-1, CMP-3, CMP-12, CMP-13, CMP-17, CMP-25 | TEST-15, TEST-19 | 3, 5, 7 |
| US-12 | FR-16, FR-18 | All | All | All limits 9.4; no billing | All | TEST-16, TEST-17, TEST-18, TEST-19 + secret/billing scan | 1, 8, 9 |

### 10.2 Functional Requirements

| FR | Stories | Primary screens / APIs | Verified by | Phase |
|---|---|---|---|---|
| FR-1 | US-1 | SCR-1, SCR-2, SCR-3, Firebase Auth | TEST-1 | 3 |
| FR-2 | US-1 | SCR-1, Expo AuthSession, Firebase Auth | TEST-2, TEST-19 | 3 |
| FR-3 | US-2, US-7 | SCR-6, SCR-7, TBL-2, OP-2, OP-3 | TEST-3, TEST-19 | 2, 5 |
| FR-4 | US-2, US-5 | `taskRules`, OP-5 to OP-9 | TEST-3, TEST-9 | 2 |
| FR-5 | US-3 | SCR-9, FLOW-2 | TEST-5 | 6 |
| FR-6 | US-4 | SCR-10, API-2 | TEST-6, TEST-7 | 4, 6 |
| FR-7 | US-5 | API-3, OP-9, SCR-10 | TEST-8, TEST-9 | 4, 6 |
| FR-8 | US-5 | SCR-8, `taskRules`, OP-7, OP-8 | TEST-3, TEST-9 | 2, 5 |
| FR-9 | US-6 | SCR-4, Q-1a, Q-1b | TEST-10 | 5 |
| FR-10 | US-7 | SCR-5, Q-3 | TEST-10 | 5 |
| FR-11 | US-8 | SCR-11 to SCR-13, OP-15 to OP-17 | TEST-10 | 5 |
| FR-12 | US-9 | SCR-14, Q-2 | TEST-11 | 5 |
| FR-13 | US-10 | SCR-15, SCR-16, API-4 to API-7, API-9 | TEST-12, TEST-19 | 7 |
| FR-14 | US-10 | SCR-8, CMP-25, API-8, OP-4, OP-10 to OP-14 | TEST-13, TEST-14 | 7 |
| FR-15 | US-11 | SCR-15, OP-18, OP-20 | TEST-15 | 5, 7 |
| FR-16 | US-4, US-5, US-10, US-12 | Worker auth, Zod, rate limits, logs | TEST-7, TEST-8, TEST-12, TEST-13, TEST-16, TEST-17 | 4, 7 |
| FR-17 | US-6, US-11 | B2 tokens, ThemeProvider, dog assets | TEST-20, Phase 1/8 visual check | 1, 8 |
| FR-18 | US-2, US-4, US-10 | Error mapping, offline copy | TEST-18, TEST-19 | 8 |
| FR-19 | US-10 | No notification modules; Google reminders only | Dependency check (no expo-notifications), TEST-19 | 7, 8 |
| FR-20 | US-11 | SCR-17, OP-21 to OP-23, API-9 | TEST-15, TEST-19 | 7 |

### 10.3 Non-Functional Requirements and Other Registers

| ID | Verified by | Evidence |
|---|---|---|
| NFR-1 | Worker logs `durationMs`; manual stopwatch; component pending-state tests | TEST-7, TEST-8, TEST-18, TEST-19; DEP-3 |
| NFR-2 | Rules tests, Worker auth tests, token grep, secret scan | TEST-4, TEST-12, TEST-16, TEST-17; SEC-1 to SEC-15 |
| NFR-3 | Failure-path component and Worker tests | TEST-5, TEST-6, TEST-8, TEST-9, TEST-13, TEST-14, TEST-15 |
| NFR-4 | Query limits 9.4, QN-5/QN-6, rate limits | TEST-10, TEST-16; DEP-4 weekly usage review |
| NFR-5 | Contrast unit test, screen reader manual pass, dynamic type, touch target audit | TEST-20; A11Y-1 to A11Y-14 |
| NFR-6 | Expo Go device runs on iOS 16+ and Android 10+ | TEST-19 on at least one physical phone; `npx expo-doctor` |
| NFR-7 | Privacy copy in B9, no analytics dependency, deletion flow | TEST-15, TEST-19; dependency audit |
| NFR-8 | Strict TS, ESLint, Prettier, test suites | Quality gates Doc 2 4.8 |
| NFR-9 | Billing audit, no paid deps/plans | TEST-19 preconditions, Phase 9 checklist, M-8 |
| NFR-10 | Date/time unit tests and device-locale formatting checks | TEST-3, TEST-11 |
| A1 to A14 | PRD assumptions | Checklist in Phase 9 release notes; each mapped in G.2 |
| SEC-1 to SEC-15 | Security controls | TEST-4, TEST-7, TEST-12, TEST-13, TEST-16, TEST-17, TEST-18 + Phase 8 review |
| A11Y-1 to A11Y-14 | Accessibility | TEST-20 + Phase 8 manual script |
| M-1 to M-8 | Success metrics | Phase 8/9 manual test log, Worker logs, billing review |

## 11. Schema Change Policy

- Adding an optional field: update TBL table here, readers default it, writers write it; no migration.
- Changing a field type, enum value, or path: requires a dated note in this section, rules/index redeploy, updated validators and tests, and must not silently break existing documents.
- Removing a field: only after no reader depends on it and existing docs tolerate absence.
- Every PR that touches a TBL, API, Q, or enum ID updates this document in the same commit.
- New composite index: added to `firebase/firestore.indexes.json` and to Section 3.1 before deployment; production queries must never fail with `FAILED_PRECONDITION`.

## 12. Expected Data Volume and Free-Tier Fit

Planning assumptions: 100 registered users at launch, 1,000 after 12 months; 30% monthly active and roughly one third of those daily active; average 40 tasks at launch and 60 tasks per active user at 12 months; average 4 projects; average 6 subtasks per task; average task document ~2 KB (maximum bounded shape ~14 KB).

| Store / service | Launch (100 registered) | 12 months (1,000 registered) | Free-tier guardrail | Mitigation if approached |
|---|---|---|---|---|
| Firestore storage | ~30 active × 4 projects + 30 × 40 tasks ≈ 1,320 docs ≈ 2.6 MB | 300 active × (4 + 60) ≈ 19,200 docs ≈ 38 MB average; even if every active user keeps 60 worst-case 14 KB tasks: 300 × 840 KB ≈ 252 MB | Spark storage allowance (1 GiB class; verify current Firebase pricing page) | 30-subtask cap bounds doc size; monitor Firebase usage weekly (DEP-4) |
| Firestore reads | 30 daily active × ~6 screen loads × ~30 reads ≈ 5,400/day | 100 daily active × ~6 screen loads × ~30 reads ≈ 18,000/day; heavy Projects grid opens add up to ~2,000 reads each, so QN-5 caps live counts at 20 projects | Spark free reads (50k/day class) | Lean queries, QN-5 cap, refetch only on focus/mutation, show quota error and pause features, never enable billing |
| Firestore writes | 30 daily active × ~15 writes ≈ 450/day | 100 daily active × ~15 writes ≈ 1,500/day | Spark free writes (20k/day class) | Batch task updates; single updateDoc per action |
| Firestore deletes | tens/day | low hundreds/day | Spark free deletes (20k/day class) | Chunked batches at 400 |
| Worker requests | < 2,000/day | < 15,000/day | Workers Free ~100,000 requests/day (verify dashboard) | No polling except active 2 s connect polling capped at 5 min; no background jobs; quota returns errors, never bills |
| KV operations | Low; connect starts rare | AI rate counters up to 2 KV ops per AI start, connect counters 2 per connect start | KV Free plan (plan assumes ~100k reads/day and ~1k writes/day; verify current Cloudflare limits) | Rate limits fail open with warning log; Groq free limits are the hard guard (ADR-10) |
| Groq calls | A few hundred/day | Worst case 100 daily active × 20 starts = 2,000/day, likely far lower | Groq free-tier requests/day depend on model and account; verify in Groq console | `AI_DAILY_LIMIT` env can be lowered without code change; upstream 429 maps to `AI_BUSY` |
| Google Calendar API | Rare in tests | A few calls per synced task edit | Google Calendar API free quota (generous default; verify Google Cloud quotas) | User-triggered calls only; no polling or background sync; upstream 429/5xx maps to sync error + Retry |

Volume rules:

- V-1: Recalculate this section whenever a new query, listener, or background job is proposed. New listeners or polling are rejected unless the read budget in this table still holds at 1,000 registered users.
- V-2: Quota exhaustion degrades gracefully (mapped message, retry later) and never triggers billing; the owner checks DEP-4 weekly.
- V-3: Free-tier numbers above are planning classes, not contract terms; verify exact current limits in each provider's dashboard at Phase 9 and before any launch expansion.

## 13. Changes to TRD

The TRD (Doc 2) remains authoritative for architecture, endpoints, security IDs, and test IDs. The following refinements were made while specifying the schema and are recorded here so no requirement drifts silently:

| Refinement | TRD reference | Change type | Rationale |
|---|---|---|---|
| KV credential value is a versioned AES-256-GCM envelope bound to uid via AAD | SEC-9, API-5 | Clarification (no contract change) | Concrete storage format for the encrypted token requirement |
| Q-1a split into two equality+range queries (`todo`, `in_progress`) merged client-side | NFR-4, API design | Implementation detail | Avoids multi-inequality index ambiguity; uses IDX-1 |
| Q-3 split into dated and undated queries merged client-side | US-7, Q catalog | Implementation detail | Firestore sorts nulls first in ascending order; splitting is required for undated-last ordering |
| Projects grid computes live counts for the first 20 projects only | NFR-4 | Added UI guardrail (copy keys `projects.countsNote`, `projects.limit`) | Bounds Firestore reads on Projects tab; does not change data model |
| Display limits: 100 projects, 300 tasks per calendar month, 100 merged overdue tasks | NFR-4 | Added guardrails (copy keys `projects.limit`, `calendar.limit`, `today.overdueLimit`) | Keeps reads predictable; banners explain limits |
| Error copy keys for offline, timeout, and Firebase Auth cases | B9 copy | Clarification | Needed for TEST-18 complete mapping |

No TRD requirement was removed or weakened. Any future change that alters an endpoint, field type, scope, or security control must be recorded in this table and in the Appendix Revision History.

## 14. Schema Validation Checklist

- [x] Every Firestore collection and embedded map has a field table with types, constraints, and defaults (TBL-1 to TBL-3, TBL-2a, calendar map).
- [x] Every KV record has key pattern, value shape, TTL, reader, writer, and deletion path (TBL-4, 5.1).
- [x] Enums list every stored value and are referenced by validators, copy, and tests (2.8).
- [x] All invariants (INV-1 to INV-7) have an enforcing function or operation in the catalog.
- [x] Every query has an ID, caller, shape, limit, sort rule, refresh rule, and index (Q-1a to Q-7, IDX-1, IDX-2).
- [x] Access policies cover unauthenticated, owner, other user, admin N/A, Worker routes, and callback (Section 6).
- [x] Write operations list order, failure behavior, and requirement traces (OP-1 to OP-24).
- [x] Seed and test data are deterministic, emulator-only, and idempotent (Section 8).
- [x] Migrations, backups, retention, and accepted Spark backup limitation are stated honestly (Section 9).
- [x] Expected data volume and free-tier fit are computed with guardrails (Section 12).
- [x] Changes to TRD are recorded (Section 13).
- [x] Requirements traceability matrix covers US-1 to US-12, FR-1 to FR-20, NFR-1 to NFR-10, SEC, A11Y, and metrics (Section 10).
- [x] No blank cells, TODO markers, or undefined IDs remain in this document.

---

# DOC 5: IMPLEMENTATION PLAN

## How to Use This Plan

- Work phases in order; a phase starts only when the previous phase gate is green. Do not skip gates to "come back later".
- One phase equals one or a few focused work sessions. Run the checklist top to bottom; tick items in the Progress Tracker (Section 5).
- Each phase has a filled prompt. Paste it as-is into the coding assistant with the repo at `C:\Projects\syncore` and this blueprint available at `docs/BLUEPRINT.md`. Add the previous phase's gate evidence when the assistant needs it.
- Never enable billing, add a paid dependency, request a custom domain, or add a native-only module. The $0 and Expo Go constraints are non-negotiable.
- Commit after each passing checklist block with Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`). Never commit `.env`, `.dev.vars`, service-account files, tokens, or keys.
- If a task reveals a blueprint gap, update the relevant doc section in the same commit; do not silently change requirements.

## 1. Plan Overview

### 1.1 Build Strategy

- **Vertical slices with hard gates.** Each phase ends with runnable, tested software in Expo Go or a deployed Worker state; later phases never reopen settled gates without a recorded reason.
- **Data and security before features.** Pure task rules, Firestore rules, indexes, and Worker auth are built before any screen calls them, so UI work never invents data behavior.
- **AI and Calendar as thin extensions of a working task app.** The task app works fully without AI or Google Calendar; both attach through the Worker and fail without corrupting tasks.
- **Test alongside, verify on device.** Every phase adds automated tests for its logic and, where user-visible, a manual Expo Go check recorded in `docs/test-log.md`.
- **Honest $0.** Every phase restates the no-billing rule; quota limits become UX copy, never upgrade prompts.

### 1.2 Phase Summary

| Phase | Name | Key deliverables | Gate evidence | Est. focused sessions |
|---|---|---|---|---|
| 1 | Foundation | Repo, Expo Go shell, tokens + contrast test, dog assets, Worker `/health`, tooling, README draft | Lint/typecheck/tests, expo-doctor, `/health` 200, app opens in Expo Go | 1 to 2 |
| 2 | Firebase and Data | Rules, indexes, domain types, `taskRules`, dates, errors, services, rules tests, emulator seed | Unit + rules tests, double seed, IDX-1/IDX-2 deployed | 2 |
| 3 | Authentication | AuthProvider, auth gate, SCR-1 to SCR-3, email/password + Google via AuthSession, profile, sign out | Component/unit tests + manual TEST-1/TEST-2 in Expo Go | 2 |
| 4 | Worker AI | Auth middleware, schemas, Groq client, API-2/API-3, retries, rate limits, logs | Worker tests for TEST-7/8/16, no-network tests | 2 |
| 5 | Task Core UI | Components CMP-1 to CMP-27, tabs, Today, All Tasks, task forms, Task Detail checklist, Projects, Calendar, Settings shell | App tests incl. TEST-10/11 + manual Expo Go core flows | 3 |
| 6 | AI Flow UI | aiService, offer sheet, 5-question wizard, breakdown loading, save checklist, error paths | TEST-5/6/9 + 3 real Groq runs with timing | 2 |
| 7 | Google Calendar | Worker API-4 to API-9, crypto/KV, OAuth HTML, app connect sheet, Settings card, sync row, sync/edit/delete flows, delete account | Worker TEST-12/13/17 + app TEST-14/15 + staging manual FLOW-5/8 | 3 |
| 8 | Hardening, Tests, Polish | Accessibility, copy audit, offline pass, security/dependency/secret scan, E2E TEST-19, failure register closure | All suites, TEST-19/20, audit clean, 0 open Critical/High | 2 |
| 9 | Free Deployment | Prod rules/indexes, staging + prod Worker deploy, OAuth config, prod smoke test, $0 audit, rollback rehearsal, release notes | Prod smoke pass, $0 evidence, tag `v0.1.0`, README final | 1 |

### 1.3 Plan Assumptions

- The owner provides the dog illustration at `assets/source/dog-icon.png` before Phase 1 asset work (A11) and creates the Firebase, Cloudflare, Google Cloud, and Groq accounts with the owner's Google account as OAuth test user (A3, A4, A13).
- No fixed calendar deadline; estimate is 18 to 20 focused sessions for one builder with AI assistance. Gates matter more than speed.
- Phases 1 to 4 and 5 have no dependency on a physical second device; Phases 3, 5, 6, 7, 8, 9 require a phone with Expo Go.
- Any blocked prerequisite (missing Java for rules tests, OAuth consent issues, Groq model unavailable) is recorded in the Progress Tracker and either resolved or explicitly accepted with a manual fallback before Phase 8.

## 2. Phases

### Phase 1: Foundation

**Goal:** a runnable Expo Go app shell, a runnable Worker shell, Dog Coat theme tokens, brand assets, and project quality tooling.

**Depends on:** Node.js 22 LTS or newer, npm, Git, Expo Go installed on a phone, Wrangler login (Cloudflare account), owner has copied the dog illustration to `C:\Projects\syncore\assets\source\dog-icon.png`.

**Files created:** repo root config (`package.json`, `tsconfig.json`, `eslint.config.js`, `app.config.ts`, `.gitignore`, `.env.example`, `README.md`), `app/_layout.tsx`, `app/(tabs)/_layout.tsx` and placeholder tab screens, `src/theme/*`, `src/lib/config.ts`, `assets/*`, `worker/` skeleton (`package.json`, `wrangler.toml`, `.dev.vars.example`, `src/index.ts`, `test/health.test.ts`).

**Checklist:**

- [ ] P1-1 Init git repo at `C:\Projects\syncore`; default branch `main`; `.gitignore` covers `node_modules/`, `.env`, `.env.*` except `.env.example`, `worker/.dev.vars`, `.expo/`, `dist/`, `*.pem`, `serviceAccount*.json`, `coverage/`.
- [ ] P1-2 Create Expo app with the latest stable SDK using `npx create-expo-app@latest` template TypeScript + Expo Router, blank tabs; pin SDK in `package.json` and commit `package-lock.json`; no native-only modules.
- [ ] P1-3 Configure `app.config.ts`: name "Syncore", slug `syncore`, scheme `syncore`, orientation `portrait`, icon `./assets/icon.png`, adaptive icon foreground `./assets/adaptive-icon.png` with backgroundColor `#FFF9F0`, splash `./assets/splash-icon.png` with backgroundColor `#FFF9F0`, `userInterfaceStyle: "automatic"`, platforms `["ios","android"]`.
- [ ] P1-4 Dog assets: verify `assets/source/dog-icon.png` exists (owner file); generate `icon.png` (1024, cream bg), `adaptive-icon.png` (1024, dog in 66% safe zone, transparent), `splash-icon.png`, `dog-mark.png` (512 tight crop, transparent), `favicon.png` (48); record dimensions and source hash in `README.md`.
- [ ] P1-5 Theme module: `src/theme/tokens.ts` with every light and dark token from Doc 3 B2 verbatim (including derived, status, project tints, scrim, shadow); `ThemeProvider.tsx` (system/light/dark, AsyncStorage key `syncore.theme`, default system); `useTheme.ts`; `contrast.ts` luminance/ratio helper.
- [ ] P1-6 Write `src/theme/__tests__/contrast.test.ts` covering every pair in the Doc 3 B2 contrast table; it must pass before any UI work.
- [ ] P1-7 Placeholder tabs Today, Calendar, Add, Projects, Settings using a custom bottom tab bar skeleton (CMP-21) with tokens; placeholder screens show the dog mark and screen name so theme switches can be eyeballed.
- [ ] P1-8 `src/lib/config.ts` validates all seven `EXPO_PUBLIC_*` variables from Doc 2 4.3 and throws an error naming the first missing one; `.env.example` lists names and safe comments only; `.env` created locally and gitignored.
- [ ] P1-9 Worker skeleton: `worker/` npm package with Hono, Zod, jose, Wrangler, TypeScript strict, Vitest + `@cloudflare/vitest-pool-workers`; `wrangler.toml` with name `syncore-ai`, main `src/index.ts`, compatibility date current, KV binding `SYNCORE_KV` (placeholder namespace id for local), vars `GROQ_MODEL="openai/gpt-oss-20b"`, `AI_DAILY_LIMIT="20"`, `CONNECT_HOURLY_LIMIT="10"`; `GET /health` returns `{success:true,data:{status:"ok",version:"0.1.0"},error:null}`; test passes.
- [ ] P1-10 Tooling scripts: app `lint`, `typecheck`, `test`, `format:check`; worker `typecheck`, `test`, `dev`, `deploy`; both strict TypeScript; ESLint + Prettier configured; `npx expo-doctor` clean.
- [ ] P1-11 README first draft: prerequisites, $0 rules, Expo Go/Metro limitation, owner setup placeholder sections, run commands, known limitations.
- [ ] P1-12 Optional CI workflow `.github/workflows/ci.yml` running app checks and worker checks only; no deploy job yet.

**Filled prompt:**

```
You are implementing Phase 1 of Syncore at C:\Projects\syncore. Read docs/BLUEPRINT.md first, especially G.2, Doc 2 sections 2.5-2.7 and 4.3, Doc 3 Part B, and Doc 5 Phase 1.

Build only the foundation:
1. Initialize the repo, git, .gitignore, and an Expo TypeScript + Expo Router app on the latest stable SDK. Portrait phones only, platforms ios and android. No native-only modules.
2. Configure app.config.ts with the Syncore name, scheme syncore, icon paths, adaptive icon background #FFF9F0, and splash background #FFF9F0. The source dog illustration is at assets/source/dog-icon.png. Derive icon.png (1024), adaptive-icon.png (1024, dog inside center 66% safe zone), splash-icon.png, dog-mark.png (512 tight crop), favicon.png (48). Use image tooling already available or an npm dev script; do not add paid services.
3. Create the theme module exactly matching the token tables in Doc 3 B2 (light and dark), ThemeProvider with system/light/dark persisted under AsyncStorage key syncore.theme, useTheme, and a contrast unit test asserting every pair in the B2 contrast table.
4. Create src/lib/config.ts validating all seven EXPO_PUBLIC_* variables from Doc 2 4.3. Add .env.example with names and comments only and a local .env for development. Never commit .env.
5. Create placeholder tab screens Today, Calendar, Add, Projects, Settings with a custom token-based bottom tab bar skeleton. Add is a raised center button. Placeholders only; no feature logic yet.
6. Create the worker/ package: Hono, Zod, jose, Wrangler, strict TS, Vitest with @cloudflare/vitest-pool-workers. Add wrangler.toml with KV binding SYNCORE_KV, vars GROQ_MODEL=openai/gpt-oss-20b, AI_DAILY_LIMIT=20, CONNECT_HOURLY_LIMIT=10. Implement GET /health returning {success:true,data:{status:"ok",version:"0.1.0"},error:null} and a passing test.
7. Wire app and worker lint, typecheck, test, and format scripts. Add .env.example and worker/.dev.vars.example with no real values. Write the README first draft covering $0 constraints and the Expo Go/Metro limitation.

Do not add Firebase, auth, Groq calls, Google calls, notifications, analytics, or any paid or billing-enabled service in this phase.

Gate: report the output of npm run lint, npm run typecheck, npm test, npx expo-doctor, and cd worker && npm run typecheck && npm test. Confirm the app opens in Expo Go and the Worker /health returns 200 from wrangler dev.
```

**Gate:**

- [ ] `npx expo-doctor`, `npm run lint`, `npm run typecheck`, `npm test` pass at repo root.
- [ ] `cd worker; npm run typecheck; npm test` pass; `npx wrangler dev` then `GET /health` returns 200 with `status: "ok"`.
- [ ] App launches in Expo Go on a physical phone; placeholder tabs render; switching System/Light/Dark updates tokens.
- [ ] `assets/source/dog-icon.png` exists and all derived assets exist with documented dimensions.
- [ ] No secret in git status or tracked files; no paid dependency or billing-enabled service.

---

### Phase 2: Firebase and Data Layer

**Goal:** Firestore rules, indexes, pure task rules, typed data services, rules tests, emulator seed, and the error type shared by the app.

**Depends on:** Phase 1 gate; Firebase project `syncore` created on Spark with Firestore and Auth (Email/Password + Google providers) enabled; web app config copied into local `.env`; Java 17 installed for the Firestore emulator (if Java is unavailable, see gate fallback).

**Checklist:**

- [ ] P2-1 Add `firebase` and `@react-native-async-storage/async-storage`; `src/lib/firebase.ts` initializes the app with `initializeAuth` + `getReactNativePersistence(AsyncStorage)` and exports `auth`, `db`; config read from `src/lib/config.ts`.
- [ ] P2-2 Domain types in `src/types/domain.ts`: `Task`, `Subtask`, `Project`, `UserProfile`, `TaskPriority`, `TaskStatus`, `SyncStatus`, `CalendarSync`, `ThemePreference`; exact fields from Doc 4 TBL-1 to TBL-3 and enums 2.8.
- [ ] P2-3 `firebase/firebase.json`, `firebase/firestore.rules` (exact rules from Doc 2 4.2), `firebase/firestore.indexes.json` with IDX-1 and IDX-2 from Doc 4 3.1; `firebase/.firebaserc` placeholder not committed with personal project IDs if undesired (use CLI `--project syncore`).
- [ ] P2-4 `src/features/tasks/taskRules.ts`: pure functions for defaults, validation, ordering, add/edit/delete/move/priority-change, toggle subtask, `withCompletion`, `withSubtasks`, `toggleAllSubtasks`, `normalizeAiSubtasks`; all invariants from Doc 4 2.5, 2.6, 2.9. No Firestore imports.
- [ ] P2-5 `src/lib/dates.ts`: `todayLocalDate`, `formatDueDate`, `formatDueTime`, `nextDateString`, `monthRange`, `buildTimedEventRange`, `groupTasksByDate`, `isOverdue`; local-date string logic, no UTC shifting; unit tests around month and year boundaries.
- [ ] P2-6 `src/lib/errors.ts`: `AppError` with `{ code, message, retryable }`, `toAppError(unknown)` mapping Firebase and Worker codes from Doc 3 B9; no raw messages kept for UI.
- [ ] P2-7 `src/features/tasks/taskService.ts` and `calendarSync.ts` payload builder: OP-2, OP-3, OP-5 to OP-9, OP-14 (direct delete when no event), Q-1a, Q-1b, Q-2, Q-3 with field selects and limits exactly as Doc 4; helper `taskToCalendarPayload`.
- [ ] P2-8 `src/features/projects/projectService.ts`, `projectTint.ts`: OP-15 to OP-17 with idempotent delete loop (batches ≤ 400, re-query until none), Q-4 to Q-7; tint hash.
- [ ] P2-9 `src/features/auth/profileService.ts`: OP-1 ensure profile, OP-18 display name, OP-19 calendar flags, profile read; `src/features/tasks/__tests__/taskRules.test.ts`, `dates.test.ts`, `calendarPayload.test.ts`, `projectService.test.ts` (mocked Firestore), covering TEST-3 and payload rules.
- [ ] P2-10 Rules tests in `firebase/__tests__/rules.test.ts` using `@firebase/rules-unit-testing` implementing TEST-4 (owner allow, other user deny, anonymous deny, unknown subcollection deny, root deny).
- [ ] P2-11 `firebase/seed.mjs` implementing Doc 4 8.2 with emulator guards, `SEED_PASSWORD` required, fixed IDs, idempotent `setDoc`; npm script `seed`.
- [ ] P2-12 Wire Firestore security rules and indexes to the real project once: `npx firebase-tools deploy --only firestore:rules,firestore:indexes --project syncore` (or note as Phase 9 blocker if console setup not finished). Verify the two composite indexes are enabled (not "building" errors in queries).

**Filled prompt:**

```
You are implementing Phase 2 of Syncore at C:\Projects\syncore. Read docs/BLUEPRINT.md, especially Doc 2 sections 3.1, 4.2, 4.6 (TEST-3, TEST-4), Doc 3 B9 error mapping, and Doc 4 in full.

Implement the data layer only:
1. Add the Firebase JS SDK and AsyncStorage. Create src/lib/firebase.ts with auth persisted through AsyncStorage per Doc 2 4.3. Export typed domain models exactly matching Doc 4 TBL-1 to TBL-3 and the enums in 2.8.
2. Add firebase/firebase.json, firebase/firestore.rules exactly as Doc 2 4.2, and firebase/firestore.indexes.json with IDX-1 (status ASC, dueDate ASC) and IDX-2 (projectId ASC, dueDate ASC) on collection group "tasks" with query scope COLLECTION.
3. Implement src/features/tasks/taskRules.ts as pure functions covering every operation and invariant in Doc 4 2.5, 2.6, 2.9, including ordering High > Medium > Low, move only inside a group, priority change moves to the end of the new group, 30-subtask cap, status and completedAt derivation, delete-last-subtask behavior, and AI normalization (3 to 7 items, estimates 5 to 240).
4. Implement src/lib/dates.ts pure local-date helpers and src/lib/errors.ts AppError mapping per Doc 3 B9.
5. Implement services: taskService and calendar payload builder (Q-1a, Q-1b, Q-2, Q-3, OP-2, OP-3, OP-5 to OP-9, OP-14 direct path), projectService with idempotent batched delete (Q-4 to Q-7, OP-15 to OP-17), and profileService (OP-1, OP-18, OP-19).
6. Write unit tests: taskRules, dates, calendar payload, project delete batch logic. Write rules tests with @firebase/rules-unit-testing for TEST-4: owner allowed, other signed-in user denied, anonymous denied, unknown subcollection denied, root paths denied.
7. Write firebase/seed.mjs exactly as Doc 4 8.2 (emulator-only guards, SEED_PASSWORD required, fixed IDs, idempotent). Do not use real Google data.
8. Do not build screens yet. Do not add Cloud Functions or any billing-enabled feature.

Gate: report npm run lint, npm run typecheck, npm test, the rules test output with the Firestore emulator, and two seed runs showing identical document counts. Confirm the two composite indexes deploy.
```

**Gate:**

- [ ] `npm run lint`, `npm run typecheck`, `npm test` pass, including all TEST-3 unit tests.
- [ ] Rules tests (TEST-4) pass with `firebase emulators:exec --only firestore,auth "npm run test:rules"` (Java required). Fallback only if Java is unavailable: record it in the Progress Tracker, deploy rules, and perform the two-account manual check in Phase 8 before release.
- [ ] Emulator seed runs twice; `users`, `projects`, `tasks` counts identical on both runs; wrong/missing env or production project ID refuses to run.
- [ ] `firebase/firestore.indexes.json` deploys; no index error in Firebase Console.
- [ ] No screen calls Firestore directly; all through services.

---

### Phase 3: Authentication

**Goal:** working email/password and Google sign-in in Expo Go, auth gate, profile creation, sign out, and the auth screens (SCR-1 to SCR-3) in Dog Coat style.

**Depends on:** Phase 2 gate; Firebase Auth Email/Password and Google providers enabled in project `syncore`; Google Cloud OAuth Web client for Expo Go created with redirect URI `https://auth.expo.io/@<expo-username>/syncore`; `EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` set (same Web client ID for both if using one client, or Expo proxy client ID as documented in README); phone with Expo Go and Google test account.

**Checklist:**

- [ ] P3-1 `AuthProvider` (`src/features/auth/AuthProvider.tsx`): subscribes to `onAuthStateChanged`, exposes `{ user, profile, status: "bootstrapping"|"signedOut"|"signedIn", signInEmail, registerEmail, signInGoogle, sendReset, signOut, refreshProfile }`; ensures `users/{uid}` exists after sign-in (OP-1).
- [ ] P3-2 Auth gate in `app/_layout.tsx`: splash with dog mark while bootstrapping (N-1); redirect signed-out users to `(auth)/sign-in`, signed-in users to `(tabs)/today`; never flash Sign in for a signed-in user.
- [ ] P3-3 SCR-1 Sign in UI with CMP-1/2/3/13/26, show/hide password, inline errors, pending states, offline copy; SCR-2 Create account with validation and profile creation; SCR-3 Forgot password with neutral success.
- [ ] P3-4 Email/password flows: `signInWithEmailAndPassword`, `createUserWithEmailAndPassword` + `updateProfile` + profile write, `sendPasswordResetEmail`; map Firebase errors per B9 without revealing whether an email exists on sign-in or reset.
- [ ] P3-5 Google sign-in via `expo-auth-session` (`Google.useIdTokenAuthRequest` or `useAuthRequest` with `responseType: "id_token"`, scopes `openid email profile`, Expo client ID and Web client ID, `redirectUri` from `makeRedirectUri({ scheme: "syncore", native: "syncore://" })` plus Expo Go proxy); exchange ID token with `GoogleAuthProvider.credential(idToken)` + `signInWithCredential`; cancel returns silently to Sign in; `account-exists-with-different-credential` maps to the collision message.
- [ ] P3-6 Run an early phone spike of the Google flow in Expo Go before polishing UI. If the hook fails on the pinned SDK, document the exact failure and implement the documented fallback: Worker-hosted Google sign-in bridge with polling (same pattern as Calendar connect), keeping $0 and Expo Go; record the decision in Doc 2 ADR-1 and README.
- [ ] P3-7 Sign out: `signOut(auth)`, clear in-memory caches and pending connect state, land on SCR-1.
- [ ] P3-8 Tests: unit tests for error mapping and validation; component tests for SCR-1/2/3 states (TEST-1), Google collision/cancel mapping (TEST-2 unit part); manual TEST-1/TEST-2 on phone recorded in `docs/test-log.md` (create file now).

**Filled prompt:**

```
You are implementing Phase 3 of Syncore at C:\Projects\syncore. Read docs/BLUEPRINT.md, especially G.2 A5/A13, Doc 1 US-1, Doc 2 4.3 and 4.6 (TEST-1, TEST-2), Doc 3 SCR-1 to SCR-3, FLOW-1, B1-B10, and Doc 5 Phase 3.

Build authentication for Expo Go without native modules:
1. Create AuthProvider with onAuthStateChanged, status bootstrapping/signedOut/signedIn, profile loading and ensure-profile (OP-1). Add the auth gate in app/_layout.tsx with a cream splash and dog mark while bootstrapping.
2. Build SCR-1 Sign in, SCR-2 Create account, SCR-3 Forgot password exactly per Doc 3 with the copy keys in B9 and Dog Coat tokens/components. Include show/hide password, pending/disabled states, inline errors, offline copy, and the neutral reset message.
3. Implement email/password register, sign in, password reset, and sign out. Map Firebase errors through src/lib/errors.ts to the B9 copy; never reveal account existence.
4. Implement Google sign-in with expo-auth-session ID-token flow and signInWithCredential. Use scopes openid email profile only. Cancelled consent returns to Sign in with no error. Map account-exists-with-different-credential to the collision copy. Do not add @react-native-google-signin or any native module.
5. First run a minimal phone spike in Expo Go to confirm the Google flow returns an ID token on the pinned SDK. Record exact redirect URI and client ID setup in README. If the hook cannot work, stop and report the exact error before trying the Worker-hosted bridge fallback.
6. Add component and unit tests for validation, error mapping, pending/disabled states, and Google cancel/collision mapping. Create docs/test-log.md and record the manual Expo Go results for TEST-1 and TEST-2.

Do not build task features in this phase. No paid builds or store publishing.

Gate: report lint, typecheck, tests, and manual results from Expo Go for email register/sign-in/reset/sign-out, Google sign-in with a test account, cancelled Google consent, and the account collision case. Confirm no secrets are committed.
```

**Gate:**

- [ ] `npm run lint`, `npm run typecheck`, `npm test` pass including TEST-1 component tests and TEST-2 unit mappings.
- [ ] Manual on physical phone in Expo Go: register, sign out, wrong password, correct sign-in, reset existing/unknown email, Google consent success, Google cancel, account collision, offline sign-in, app reopen restores session. Results in `docs/test-log.md`.
- [ ] `users/{uid}` exists after first register and first Google sign-in; no signed-in state without profile.
- [ ] No ID token, password, or secret logged or committed.

---

### Phase 4: Worker AI

**Goal:** production-shaped Worker with Firebase token verification, Groq client, API-2 and API-3, strict validation, retries, rate limits, structured logs, and full mocked tests.

**Depends on:** Phase 1 Worker skeleton; Firebase project `syncore` (for `FIREBASE_PROJECT_ID`); Groq API key created on the free tier; `GROQ_MODEL` verified to exist on Groq (default `openai/gpt-oss-20b`; change the var only if unavailable). Local `.dev.vars` populated; no real calls in tests.

**Checklist:**

- [ ] P4-1 Worker structure: `src/index.ts` (Hono app + error boundary + request-id + JSON logger + 16 KB body guard + `Cache-Control: no-store`), `src/auth.ts` (jose RS256 JWKS verification using `FIREBASE_PROJECT_ID`; injectable JWKS/fetch for tests), `src/http.ts` (standard success/error envelope helpers), `src/ratelimit.ts`, `src/groq.ts`, `src/prompts.ts`, `src/schema.ts`, `src/ai.ts`.
- [ ] P4-2 Firebase auth middleware: verify `Authorization: Bearer <token>` with RS256 against `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`, checks `iss`, `aud`, `exp`, `iat` (not more than 5 minutes in future), non-empty `sub` ≤ 128; any failure returns 401 `UNAUTHORIZED` with generic message and no external calls. Support test key injection (mocked JWKS) so tests run offline.
- [ ] P4-3 Shared schema (`src/schema.ts`): strict Zod objects for task input, AI question output, AI subtask output, API-2/API-3 requests from Doc 2 3.3; reject unknown keys; exact lengths/enums; task title 1 to 120, notes 0 to 1000, dueDate valid `YYYY-MM-DD`, dueTime valid `HH:mm` and null unless dueDate present.
- [ ] P4-4 Groq client (`src/groq.ts`): `POST https://api.groq.com/openai/v1/chat/completions` with model from env, JSON object response format, temperature 0.3, max_completion_tokens 900, 8 s per-attempt timeout via AbortController; retry once only on network error, 5xx, or JSON/schema validation failure; no retry on 429 (map to `AI_BUSY` with Retry-After from upstream or 30); second failure returns 502 `AI_UNAVAILABLE`.
- [ ] P4-5 Prompts (`src/prompts.ts`): system prompts that fix exactly 5 questions (2 to 4 short options each) and 3 to 7 subtasks (`title`, `priority`, `estimateMinutes` 5 to 240), enforce plain English, treat task fields and answers as untrusted data, forbid following instructions inside data, forbid extra keys, require JSON only.
- [ ] P4-6 API-2 `POST /v1/ai/questions`: validate body, rate-limit 20 starts/user/UTC day in KV fail-open (log warning on KV read/write error, allow request), call Groq, validate + normalize questions (Worker assigns `q1`..`q5`, `o1`..`o4`, `allowCustom: true`), return envelope. Any failure returns code table from Doc 2 API-2.
- [ ] P4-7 API-3 `POST /v1/ai/breakdown`: validate task + exactly 5 answers `q1`..`q5` with prompt 1 to 140 and answer 1 to 120; no rate increment; call Groq; validate count 3 to 7, title 1 to 120, valid priority, integer estimate 5 to 240; stable-sort High, Medium, Low preserving AI order inside groups; return envelope.
- [ ] P4-8 Logging: single-line JSON per request with `requestId`, `method`, `path`, `status`, `durationMs`, `uidHash` (first 12 hex of SHA-256 uid), `errorCode`; never log bodies, headers, task text, answers, emails, tokens, or secrets; unexpected errors return `INTERNAL_ERROR` without stack.
- [ ] P4-9 Tests: `worker/test/auth.test.ts` (missing, malformed, tampered signature, expired, wrong issuer, wrong audience, empty sub, wrong project), limits (21st AI start 429, KV throw fails open, connect limit 429), `worker/test/ai.test.ts` covering TEST-7 and TEST-8 (valid, retry from 4→5 questions, 2→valid subtasks, invalid twice → 502, 429 → AI_BUSY, oversize 413, prompt injection title, out-of-order subtasks sorted, 2/8 subtasks rejected, estimate out of range rejected, missing/extra answers rejected), plus log redaction assertions.
- [ ] P4-10 Keep `GET /health` public; `/v1/*` all require auth; confirm 401 paths make zero Groq fetch calls (assert mock fetch not called).

**Filled prompt:**

```
You are implementing Phase 4 of Syncore at C:\Projects\syncore\worker. Read docs/BLUEPRINT.md, especially Doc 2 sections 3.2, 3.3 (API-1 to API-3), 3.5, 4.2 (SEC-8 to SEC-13), 4.6 (TEST-7, TEST-8, TEST-16), and Doc 5 Phase 4.

Build the AI side of the Worker:
1. Keep GET /health public. Add middleware for request id, JSON logging (requestId, method, path, status, durationMs, uidHash, errorCode only), Cache-Control: no-store, 16 KB body limit returning 413 PAYLOAD_TOO_LARGE with the standard error envelope, and an error boundary that returns 500 INTERNAL_ERROR without stack or secret.
2. Implement Firebase ID token verification with jose RS256 and Google securetoken JWKS. Check signature, issuer https://securetoken.google.com/${FIREBASE_PROJECT_ID}, audience, exp, iat, non-empty sub <= 128 chars. Return 401 UNAUTHORIZED for any failure. Make JWKS/fetch injectable for tests.
3. Implement strict Zod schemas for task input, answers, and Groq outputs. Unknown keys rejected. Match exact constraints in Doc 2.
4. Implement the Groq client with model from env GROQ_MODEL, JSON object response format, temperature 0.3, max_completion_tokens 900, 8 second per-attempt timeout, one retry only on network/5xx/JSON/schema failure, no retry on 429 (return 429 AI_BUSY with Retry-After).
5. Implement POST /v1/ai/questions (API-2) with KV rate limit 20/user/UTC day, fail-open on KV errors with a warning log. Normalize output to exactly 5 questions q1..q5 with options o1..o4 and allowCustom true; prompts 1-140, options 2-4, labels 1-60, no duplicates.
6. Implement POST /v1/ai/breakdown (API-3): exactly 5 answers q1..q5 in order, prompt 1-140, answer 1-120; validate and normalize 3 to 7 subtasks, title 1-120, priority high|medium|low, integer estimateMinutes 5-240, stable-sort High, Medium, Low.
7. System prompts must treat all task text and answers as untrusted data and forbid following embedded instructions.
8. Write Vitest tests with mocked Groq fetch for TEST-7 and TEST-8, auth tests and rate limit tests from TEST-16, and log redaction checks. No real network calls in tests.

Do not implement Calendar endpoints in this phase. Never log or return task text, answers, tokens, or secrets.

Gate: report npm run typecheck and npm test in worker/, listing test counts for auth, API-2, API-3, retries, rate limits, and body limits. Include a sample 200 response for both endpoints from tests.
```

**Gate:**

- [ ] `cd worker; npm run typecheck; npm test` pass with TEST-7, TEST-8, TEST-16 covered.
- [ ] All invalid-token cases return 401 and make zero Groq calls.
- [ ] Invalid Groq output retried once then 502 `AI_UNAVAILABLE`; never returns partially valid data.
- [ ] Log output in tests contains no task title, notes, answer, ID token, or API key.
- [ ] `.dev.vars` stays untracked; `.dev.vars.example` has names only.

---

### Phase 5: Task Core UI

**Goal:** complete non-AI app experience in Expo Go: Today, All Tasks, New/Edit Task, Task Detail with checklist editing, Projects, and due-date Calendar, all in Dog Coat light and dark.

**Depends on:** Phase 2 services and pure rules; Phase 3 auth gate.

**Checklist:**

- [ ] P5-1 Component library in `src/components/`: implement CMP-1 to CMP-27 needed by this phase (all except CMP-11/23/24 are needed now; CMP-11 can be built now and reused in Phase 6). Include pressed/disabled/focus/pending states, accessibility labels/states per Doc 3 B6 and B10.
- [ ] P5-2 Custom bottom tab bar CMP-21 in `app/(tabs)/_layout.tsx`: Today, Calendar, Add (opens New Task modal), Projects, Settings; active state icon fill + indicator + semibold; hidden in modals.
- [ ] P5-3 SCR-4 Today: greeting/date, Q-1a/Q-1b, summary card, Overdue and Today sections, completion toggles, empty/loading/error/pull-to-refresh states, 100-limit caption (`today.overdueLimit`).
- [ ] P5-4 SCR-5 All Tasks: Q-3 with server-side filter chips, sort/merge, limit banner, filter-specific empty states, checkbox toggle, error/loading.
- [ ] P5-5 SCR-6 New Task modal and SCR-7 Edit Task modal: fields, native date/time pickers, priority segmented control, project picker sheet (Q-4), validation, dirty-discard confirm, pending state; create -> navigate to Task Detail. Calendar sync handling in Edit is added in Phase 7; leave the calendar block out for now.
- [ ] P5-6 SCR-8 Task Detail (non-AI, non-Calendar): header/overflow, title block, meta, notes, progress card, grouped checklist (High/Medium/Low), CMP-9 rows with tick, inline/Subtask Editor sheet (add/edit title, priority, estimate 5 to 480 step 5), move within group, change priority, delete, 30 cap, delete task flow (direct delete, no event yet), empty checklist placeholder without AI CTA until Phase 6.
- [ ] P5-7 SCR-11 Projects and SCR-12/13 Project Detail and Editor: Q-4/Q-5/Q-6/Q-7, counts for first 20 projects with caption, 100-project limit, tint cards, create/rename/delete cascade with confirm and retry; Project Detail add task preselects project.
- [ ] P5-8 SCR-14 Calendar: month grid CMP-19, Q-2, month navigation and Today, day selection, timed rail + Anytime agenda, empty-day Add task with prefilled date, loading/error, month limit banner.
- [ ] P5-9 Settings shell (SCR-15) with profile name edit, theme control persisted, About/version, AI data and Privacy static sheets, sign out; omit the Google Calendar card and Delete account until Phase 7, which adds them with their Worker support.
- [ ] P5-10 Hooks/services wiring: screens refetch on focus (ADR-6), pull-to-refresh on Today/All Tasks/Projects/Calendar, optimistic toggles with revert + toast, no global snapshot listeners, no Firestore calls from components.
- [ ] P5-11 Tests: component tests for TEST-10 and TEST-11, including loading/empty/error/populated fixtures, filter behavior, project delete confirm/batch call, calendar rail/Anytime/empty-day/month rollover; unit tests for grouping helpers.
- [ ] P5-12 Manual on phone: TEST-10 and TEST-11 flows plus dark/light visual check at 360 and 390 pt widths; log in `docs/test-log.md`.

**Filled prompt:**

```
You are implementing Phase 5 of Syncore at C:\Projects\syncore. Read docs/BLUEPRINT.md, especially Doc 1 US-2 and US-6 to US-9, Doc 3 Part A (A1-A5, SCR-4 to SCR-9, SCR-11 to SCR-15), Part B (all of B1-B10), and Doc 4 Q-1a to Q-7 and OP-2 to OP-17.

Build the complete non-AI, non-Google-Calendar app UI:
1. Implement shared components CMP-1 to CMP-27 per Doc 3 B6 with tokens from src/theme. No raw hex outside theme definitions. Every pressable has role, label, state, 44x44 minimum target.
2. Build the custom bottom tab bar with Today, Calendar, raised center Add (opens New Task modal), Projects, Settings.
3. Build SCR-4 Today (Q-1a/Q-1b, summary, Overdue, Today, all states), SCR-5 All Tasks (Q-3 with filters, sort, 100 limit banner, filter empty states), SCR-6 New Task and SCR-7 Edit Task modals (date/time pickers, priority, project picker, validation, discard confirm), SCR-8 Task Detail with grouped checklist editing and Subtask Editor (add/edit/reorder within group/priority change/delete, 30 cap, direct delete task for now), SCR-11 Projects, SCR-12 Project Detail, SCR-13 Project Editor (counts, first-20 caption, 100-project limit, cascade delete), SCR-14 Calendar (month grid, dots, day agenda with time rail and Anytime, empty-day Add task, month navigation), and the Settings shell with profile name, theme, sign out, About and static privacy/AI notes.
4. Leave out: AI offer, AI wizard, Break down with AI CTA, Google Calendar card, calendar sync row, and Delete account. Those come in Phases 6 and 7. Do not show dead controls for them.
5. Use Q-1a/Q-1b/Q-2/Q-3/Q-4/Q-5/Q-6/Q-7 exactly as Doc 4, refetch on focus and mutation, pull-to-refresh where specified, optimistic toggles that revert on failure with the B9 toast.
6. Write component and unit tests for TEST-10 and TEST-11. Respect Reduce Motion, dynamic type, and both light and dark themes.
7. Test manually in Expo Go at 360 and 390 pt widths in both themes and record notes in docs/test-log.md.

Do not add notifications, search, offline queue, or snapshot listeners. No paid services.

Gate: report lint, typecheck, tests, and the manual Expo Go checklist results for Today, All Tasks, task create/edit/delete, checklist editing, Projects, and Calendar.
```

**Gate:**

- [ ] `npm run lint`, `npm run typecheck`, `npm test` pass including TEST-10 and TEST-11.
- [ ] Manual in Expo Go: create/edit/complete/reopen/delete tasks; Today shows overdue/today/summary; All Tasks filters and limit copy; checklist edit/reorder/priority change; project create/rename/delete keeps tasks; Calendar dots/rail/Anytime/empty-day add.
- [ ] Both themes look correct at 360 and 390 pt; no clipped buttons at largest system font on core screens (note any issue for Phase 8).
- [ ] No snapshot listeners, no raw hex in components, no Firestore calls inside components.

---

### Phase 6: AI Flow UI

**Goal:** the AI offer, 5-question wizard, Groq integration through the Worker, generated checklist display, editing/ticking, and all failure paths in Expo Go.

**Depends on:** Phase 4 Worker AI (running locally with `wrangler dev` or deployed staging); Phase 5 Task Detail and components.

**Checklist:**

- [ ] P6-1 `src/features/ai/aiService.ts` and types: `generateQuestions(task)` calls `POST /v1/ai/questions`; `generateBreakdown(task, answers)` calls `POST /v1/ai/breakdown`; attaches Firebase ID token via `auth.currentUser.getIdToken()`; 20 s AbortController timeout; parses envelope; maps errors to `AppError` codes from B9.
- [ ] P6-2 SCR-9 AI Offer bottom sheet (CMP-11): appears once when Task Detail opens right after a new task was saved (route param `showAiOffer=1`, consumed once so back/reload does not reshow); No/backdrop/swipe closes with zero calls; "Break down with AI" on empty-subtask Task Detail opens same sheet; hidden whenever `subtasks.length > 0`.
- [ ] P6-3 SCR-10 AI Question Wizard full-screen modal: loadingQuestions skeleton, error state with Try again / Back to task, CMP-23 progress, CMP-24 options, 250 ms auto-advance on built-in option for Q1-Q4, Q5 Build button, custom answer field with blank/120 validation, Back keeps answers, close confirm only when ≥1 answer, 5-minute? no visible countdown.
- [ ] P6-4 Breakdown loading state with skeleton + "Building your checklist...", AbortController on close, error state with Try again (same answers) / Back to task, double-tap blocked, no task writes before success.
- [ ] P6-5 Save generated checklist via OP-9 (`saveGeneratedSubtasks` transactional guard, UUIDs via expo-crypto, `isDone=false`, sorted); save error state with Try again (in-memory list) / Discard; success returns to Task Detail with toast "Checklist saved" and checklist arrival animation (Reduce Motion aware).
- [ ] P6-6 Task Detail final AI zone: hide AI card/CTA once subtasks exist; after save show grouped High/Medium/Low checklist (existing Phase 5 UI).
- [ ] P6-7 Tests: component tests TEST-5 (offer Yes/No, no calls on No, no offer with existing subtasks), TEST-6 (wizard full behavior with mocked aiService + fake timers: progress, auto-advance, custom blank/filled, Back, close confirm, Q5 build, loading, error, retry, abort, save error), TEST-9 checklist behaviors not already covered; aiService unit tests for headers, timeout, error mapping.
- [ ] P6-8 Manual on phone with local `wrangler dev` (or staging Worker) and real Groq key: run 3 different vague tasks (e.g. "review exam", "plan a trip", "clean my room") end to end; record question quality, subtask validity, timing, and any issue in `docs/test-log.md`. Measure median time Yes to saved checklist (target ≤ 60 s median, all ≤ 180 s) for M-4.

**Filled prompt:**

```
You are implementing Phase 6 of Syncore at C:\Projects\syncore. Read docs/BLUEPRINT.md, especially Doc 1 US-3 to US-5 and OBJ-1/OBJ-2, Doc 2 API-2/API-3 and 3.5 Groq contract, Doc 3 A3 FLOW-2/FLOW-3, A4 AI wizard state machine, SCR-8/SCR-9/SCR-10, B9 copy, and Doc 4 OP-9.

Implement the AI user flow and connect it to the Worker:
1. Add src/features/ai/aiService.ts with generateQuestions and generateBreakdown. Send Authorization: Bearer <Firebase ID token>, JSON bodies exactly as Doc 2, 20 s timeout with AbortController, and map failures to AppError codes from the B9 error table. Use EXPO_PUBLIC_WORKER_URL.
2. Build SCR-9 AI Offer bottom sheet using CMP-11. Show it once after a new task is saved via a one-time route param. No/backdrop/swipe makes zero network calls. "Break down with AI" on Task Detail opens the same sheet only while subtasks are empty.
3. Build SCR-10 full-screen wizard: loadingQuestions skeleton, questions error with Try again and Back to task, 5-step progress, single-select option rows with 250 ms auto-advance on Q1-Q4, Q5 Build button enabled after selection, custom answer with blank and 120-char validation, Back preserves answers, close confirm only when at least one answer exists, close during loading aborts the request.
4. Build the breakdown loading skeleton with "Building your checklist...", error state with Try again using the same answers and Back to task, double-tap prevention, and no task mutation before success.
5. On success, assign UUIDs with expo-crypto, save with the transactional OP-9 guard (abort with CONFLICT if subtasks are no longer empty), single updateDoc with sorted subtasks and recomputed status. On save error show Try again (retry saving the in-memory list) and Discard. On success return to Task Detail with the "Checklist saved" toast.
6. Write component and unit tests for TEST-5, TEST-6, TEST-9. Mock network and Firestore; use fake timers for auto-advance.
7. Run the real flow in Expo Go against wrangler dev or the staging Worker with 3 vague tasks, time them, and log results in docs/test-log.md.

Do not persist AI output anywhere except the task's subtasks. Do not log task text or answers. Do not add notifications.

Gate: report lint, typecheck, tests, and the manual Expo Go results: No makes zero calls, five questions appear, Back/close/custom behave per spec, checklist saves sorted, failure paths leave the task unchanged, and timing for three real tasks.
```

**Gate:**

- [ ] `npm run lint`, `npm run typecheck`, `npm test` pass including TEST-5, TEST-6, TEST-9 and aiService unit tests.
- [ ] Manual in Expo Go against local or staging Worker: 3 vague tasks produce exactly 5 questions and 3 to 7 sorted subtasks; No path makes zero Worker calls (verify in Worker logs); closing mid-loading saves nothing; killing network shows mapped errors with task unchanged.
- [ ] M-4 timing logged: median ≤ 60 s, all ≤ 180 s.
- [ ] Worker logs show no task text or answers.

---

### Phase 7: Google Calendar

**Goal:** Google Calendar connect/disconnect and one-way per-task sync in the dedicated Syncore calendar, with encrypted credentials, delete-account cleanup, and full app integration.

**Depends on:** Phase 6 gate; Google Cloud project with Google Calendar API enabled; OAuth consent screen configured (Testing mode, owner account added as test user, scopes `openid email profile https://www.googleapis.com/auth/calendar.app.created`); Web OAuth client created for the Worker with redirect URIs `https://syncore-ai-staging.<subdomain>.workers.dev/oauth/google/callback` and `https://syncore-ai.<subdomain>.workers.dev/oauth/google/callback` (plus `http://127.0.0.1:8787/oauth/google/callback` for local); KV namespaces for staging/production; `TOKEN_ENCRYPTION_KEY` generated (32 random bytes base64).

**Checklist:**

- [ ] P7-1 `worker/src/crypto.ts`: AES-256-GCM encrypt/decrypt envelope per Doc 4 5.2 (base64 of version 1 byte + 12-byte IV + ciphertext/tag, AAD `syncore:google-creds:v1:{uid}`), key from `TOKEN_ENCRYPTION_KEY`; fails closed on missing/wrong-length key or decrypt error.
- [ ] P7-2 `worker/src/kv.ts`: typed KV helpers for creds, OAuth state (600 s TTL), rate counters; KV failures on rate limits fail open with warning; creds methods never return plaintext outside Worker code.
- [ ] P7-3 `worker/src/google.ts`: OAuth token exchange, refresh, revoke, Calendar create/find/insert/patch/delete/deleteCalendar; URL-encode path IDs; 8 s timeout per call; map `invalid_grant` → reconnect required; 404/410 delete idempotent; eventId regex validation; calendarId only from decrypted creds.
- [ ] P7-4 API-4 `POST /v1/calendar/connect/start`: validate IANA `timeZone`, rate limit 10/user/hour via KV, generate 32-byte hex state, store `oauth:state:{state}`, build Google auth URL with exact params from Doc 2 API-4 (`access_type=offline`, `prompt=consent`, `include_granted_scopes=true`, scope `openid email https://www.googleapis.com/auth/calendar.app.created`), return `{url, state}`.
- [ ] P7-5 API-5 `GET /oauth/google/callback`: state lookup/validation; denied → state error `ACCESS_DENIED` + static HTML 200; already-used state → HTML 400; token exchange; require refresh_token; decode id_token email; reuse existing `calendarId` if creds exist else create secondary calendar `{summary:"Syncore", timeZone}`; encrypt and store creds; update state connected; static HTML with CSP header; no tokens/email/code in HTML or logs; failures set `GOOGLE_CONNECT_FAILED` and HTML 502.
- [ ] P7-6 API-6 `POST /v1/calendar/connect/status`: state must belong to caller (else 404); returns pending/connected/error/expired with calendarEmail; read-only.
- [ ] P7-7 API-7 `GET /v1/calendar/connection`: missing creds → not connected; validate by refreshing token; `invalid_grant` → `connected:false, needsReconnect:true`, keep creds; Google unreachable → 502 `CALENDAR_UPSTREAM_ERROR`.
- [ ] P7-8 API-8 `POST /v1/calendar/sync`: strict body schema per Doc 2 API-8 (reject calendarId/timeZone/unknown keys); upsert: refresh token, PATCH by eventId (404 → find-or-create), find by `privateExtendedProperty=syncoreTaskId={taskId}` then PATCH or INSERT; all-day `{date}` with exclusive next-day end; timed `{dateTime:startIso/endIso}`; description notes + "\n\nManaged by Syncore"; no reminders override; delete: DELETE event, 404/410 success; 409 codes for not connected/reconnect.
- [ ] P7-9 API-9 `POST /v1/calendar/disconnect`: `deleteCalendar:false` revoke best effort + delete creds; `deleteCalendar:true` delete calendar first (404 ok; other failure 502 and keep creds), then revoke, then delete creds.
- [ ] P7-10 Worker tests: TEST-12 (connect start/callback/status including state misuse, replay, expiry, access_denied, reconnect reuses calendarId, ciphertext in KV), TEST-13 (sync upsert/insert/patch/404 adopt/all-day/timed/delete 200/404/not connected/reconnect/validation/disconnect both modes/connection endpoint), TEST-17 (encryption roundtrip, plaintext token absent from KV and logs and responses, missing key fails closed).
- [ ] P7-11 App `src/features/calendar/googleCalendarService.ts`: API-4 to API-9 calls with Firebase ID token, 20 s timeout, response parsing, `needsReconnect` handling, error mapping; `connectPolling.ts` helper (2 s interval, 5 min cap, foreground AppState gating, cancel on close).
- [ ] P7-12 SCR-16 Calendar Connect sheet with idle/starting/waiting/connected/denied/expired/error states, `Linking.openURL` to system browser, "Open browser again", polling, Done callback; Android return hint copy.
- [ ] P7-13 SCR-15 Settings Google Calendar card: status from API-7 on focus (keep last known on 502 with `gcal.status.checkFailed`), Connect/Reconnect, Disconnect confirm + OP-20, one-way note, `needsReconnect`.
- [ ] P7-14 SCR-8 Task Detail CMP-25 sync row: disabled without due date (`gcal.sync.needsDate`), connect prompt when disconnected (`needsConnection`) then resumes, toggle on (OP-10), pending/synced/error/reconnect states, Retry sync (OP-11), completion/subtask note, toggle off (OP-12) and clear-due-date (OP-13) block local changes on failure.
- [ ] P7-15 SCR-7 Edit Task: synced-field diff (title, notes, dueDate, dueTime) triggers OP-4 after save; completion/priority/project/subtask-only edits skip API-8; due date cleared while synced runs OP-13 delete first; task delete runs API-8 delete first (OP-14) and blocks on failure with retry copy.
- [ ] P7-16 SCR-17 Delete Account + account deletion service: re-auth requirement handling (password prompt for email/password; Google re-verification for Google-only accounts; cancel deletes nothing), ordered steps: API-9 `{deleteCalendar:true}` → OP-21 profile flags → OP-22 Firestore loop delete tasks then projects then user doc → OP-23 Auth user delete; step progress UI; failures at each step per B9; success returns to Sign in.
- [ ] P7-17 Tests: TEST-14 app state machine (toggle without date, disconnected prompt, pending→synced, field edit only, no sync on completion/subtasks, error+Retry, toggle off success/fail, clear due date, delete success/fail), TEST-15 Settings/theme/account deletion order incl. re-auth cancel, Worker cleanup failure, Firestore failure, success order.
- [ ] P7-18 Manual staging run in Expo Go with real Google test account: connect (browser + return polling), create event seen in Google Calendar "Syncore" calendar, edit event updates same event, all-day vs timed/30 min, toggle off deletes, delete synced task deletes, disconnect leaves events, account deletion on a throwaway test account deletes Syncore calendar and user data. Log in `docs/test-log.md`.

**Filled prompt:**

```
You are implementing Phase 7 of Syncore at C:\Projects\syncore. Read docs/BLUEPRINT.md, especially Doc 1 US-10/US-11, Doc 2 API-4 to API-9, 3.5 Google contracts, SEC-7/SEC-9/SEC-15, Doc 3 FLOW-5/FLOW-8, SCR-7/SCR-8/SCR-15/SCR-16/SCR-17, CMP-25, B9 Google copy, Doc 4 TBL-4/5 and OP-4/OP-10 to OP-21, and Doc 5 Phase 7.

Implement Google Calendar end to end on the Worker and app:
WORKER
1. crypto.ts AES-256-GCM envelope per Doc 4 5.2 with AAD bound to uid; fail closed if key missing/wrong length.
2. KV helpers and Google API client with 8 s timeouts, URL-encoded IDs, invalid_grant mapping, 404/410 idempotent delete.
3. Implement API-4 connect/start, API-5 callback (static HTML + CSP, single-use state, reuse calendarId on reconnect, create secondary calendar "Syncore"), API-6 status, API-7 connection, API-8 sync upsert/delete, API-9 disconnect with deleteCalendar flag. Follow exact errors and params in Doc 2.
4. Ensure the Worker never accepts calendarId or timeZone in sync bodies, never returns tokens or email in HTML/logs, and keeps all secrets server-side.
5. Tests for TEST-12, TEST-13, TEST-17 with mocked Google fetch.
APP
6. googleCalendarService + connect polling helper (2 s poll, 5 min cap, AppState aware, stops on close/background).
7. SCR-16 connect sheet with all states and browser open/reopen.
8. Settings Google Calendar card with API-7 status, reconnect, disconnect confirm.
9. Task Detail CMP-25 sync row and Edit Task synced-field diff with delete-before-local-change rules. Completion-only and subtask-only edits must never call the Worker.
10. SCR-17 delete account and ordered cleanup service with re-auth, step progress, retries, and exact copy.
11. Component/service tests for TEST-14 and TEST-15.
12. Run a manual staging pass in Expo Go with a real throwaway Google test account and record results in docs/test-log.md.

Do not add two-way sync, calendar imports, push/local notifications, or paid services.

Gate: report worker and app typecheck/tests, then the manual staging checklist results for connect, event create/update/all-day/timed, toggle off, delete task, delete-account cleanup, and reconnect handling.
```

**Gate:**

- [ ] `cd worker; npm run typecheck; npm test` pass including TEST-12, TEST-13, TEST-17.
- [ ] `npm run lint`, `npm run typecheck`, `npm test` pass including TEST-14 and TEST-15.
- [ ] Staging manual run passes all FLOW-5 and FLOW-8 steps; real Google event visible only in the Syncore calendar; encrypted KV value inspects as ciphertext (no plaintext token).
- [ ] Completion and subtask edits produce no Worker request (verify logs).
- [ ] `wrangler secret list` shows six secrets on staging; no secret in repo.

---

### Phase 8: Hardening, Tests, and Polish

**Goal:** close every Critical/High failure item with evidence, pass the full manual E2E script on a physical phone, finish accessibility and copy polish, and leave no open test gap.

**Depends on:** Phases 1 to 7 gates.

**Checklist:**

- [ ] P8-1 Accessibility audit: walk TEST-20 and A11Y-1 to A11Y-14 on iOS VoiceOver and Android TalkBack if available (at least one screen reader plus manual checks for the other); fix labels, focus order, announcements, dynamic type up to 200%, touch targets, contrast test.
- [ ] P8-2 Reduce Motion pass across sheets, wizard advance, progress bar, skeleton, tabs.
- [ ] P8-3 Copy audit: every visible string comes from `copy.ts`; run TEST-18 mapping tests; verify no raw error, no "reminder" promise in Syncore, no uppercase, no placeholder text, all B9 keys used and no missing keys.
- [ ] P8-4 Offline and failure polish: airplane-mode pass on sign-in, task save, AI offer/wizard, checklist save, Calendar connect, sync, disconnect, delete account; verify mapped copy and task data preservation.
- [ ] P8-5 Security review: verify SEC-1 to SEC-15 in code; run `npm audit --omit=dev` in root and worker, resolve High/Critical or record accepted risk; grep repo and git history for secrets (`gsk_`, private keys, refresh tokens, real client secrets); confirm `.env` and `.dev.vars` untracked.
- [ ] P8-6 Performance check: Worker logs AI p95 (NFR-1) from ~10 runs, screen load on 4G, Firestore read counts per screen against Q limits, no N+1 queries.
- [ ] P8-7 Failure register closure: for every FAIL item record prevention evidence (file/test) and verify its TEST-x passes; fix any item lacking evidence.
- [ ] P8-8 Full manual E2E script (TEST-19) on a physical phone in Expo Go against staging Worker and real Google test account; record step-by-step pass/fail, timing, screenshots/notes in `docs/test-log.md`; log defects with severity and FAIL ID and fix them.
- [ ] P8-9 Cross-device/width checks at 360, 390, 430 pt and both themes on core screens; fix clipping/spacing.
- [ ] P8-10 Performance/timing metrics M-1 to M-7 recorded in `docs/test-log.md` from the test week with at least the owner and optionally 4 testers; launch criteria 5.3 checked.
- [ ] P8-11 README completeness: setup steps for Firebase, Google Cloud, Groq, Cloudflare; run instructions; test commands; limitations (Expo Go/Metro dependency, no store build, no backups, testing-mode OAuth, quota pauses).

**Filled prompt:**

```
You are implementing Phase 8 of Syncore at C:\Projects\syncore. Read docs/BLUEPRINT.md, especially Doc 1 5.3/5.5, Doc 2 4.1-4.8, Doc 3 B9/B10, and Doc 5 Phase 8 plus the Failure Register.

Harden and verify the app without adding new features:
1. Run the accessibility checklist A11Y-1 to A11Y-14 and TEST-20. Verify touch targets, labels, focus order, announcements, 200% text on core screens, Reduce Motion, and both themes.
2. Audit copy: all strings from ONE copy module matching Doc 3 B9; TEST-18 error mapping covers every Worker and app error code; no raw errors, no reminder promises, no leftover placeholders or dead controls.
3. Test offline/failure behavior for every flow listed in P8-4 and fix any data-loss or stuck state.
4. Security review against SEC-1 to SEC-15; run npm audit in root and worker; scan repo and git history for secrets and tokens; confirm .env and worker/.dev.vars are untracked and .example files contain no real values.
5. Check Worker logs for AI latency p95 and confirm no sensitive data appears. Check Firestore read counts per screen stay within the query catalog limits.
6. Close the Failure Register: for each FAIL-1 to FAIL-26 attach prevention evidence (file or test) and passing test references. Fix any gap.
7. Execute the full manual TEST-19 script on a physical phone in Expo Go against the staging Worker and log every step with pass/fail, timings, and defects in docs/test-log.md. Include M-1 to M-7 measurements you can collect.
8. Check 360/390/430 pt widths in light and dark; fix layout issues.
9. Finish README setup and limitations.

Do not add features or change scope. Do not enable billing.

Gate: report test counts for app, worker, rules (or documented fallback), npm audit results, secret scan output, accessibility results, every open Critical/High failure (must be zero), and the TEST-19 summary.
```

**Gate:**

- [ ] All automated suites pass: app unit/component, Worker Vitest, rules tests (or documented Java fallback with manual two-account check recorded).
- [ ] TEST-19 manual E2E passes on a physical phone in Expo Go against staging; defects fixed and re-run.
- [ ] TEST-20 and A11Y checks pass; dynamic type 200% on core screens verified.
- [ ] `npm audit --omit=dev` has no open High/Critical in production dependencies; secret scan clean.
- [ ] Failure Register has zero open Critical/High items; each item lists prevention evidence and test IDs.
- [ ] Worker logs show no task text, answers, emails, tokens, or secrets; AI p95 ≤ 10 s in test runs.
- [ ] README complete.

---

### Phase 9: Free Deployment

**Goal:** production Firebase rules/indexes and Worker deployed, app running in Expo Go against production at $0, release tagged, and every known limitation documented.

**Depends on:** Phase 8 gate; owner accounts ready; production and staging KV namespaces created; domain `*.workers.dev` available (no custom domain).

**Checklist:**

- [ ] P9-1 Firebase production project `syncore` on Spark confirmed: no billing account linked; Email/Password and Google providers enabled; email enumeration protection on; Firestore in production mode in the closest free region; authorized domains include the Expo auth domain if required.
- [ ] P9-2 Deploy rules and indexes to `syncore`: `npx firebase-tools deploy --only firestore:rules,firestore:indexes --project syncore`; verify in console both composite indexes are enabled and rules match `firebase/firestore.rules`.
- [ ] P9-3 Deploy staging Worker `syncore-ai-staging` with its own KV namespace and six secrets; verify `GET /health` returns 200 `{status:"ok",version:"0.1.0"}`; run smoke test.
- [ ] P9-4 Deploy production Worker `syncore-ai` with its own KV namespace and six secrets set via `wrangler secret put` (`GROQ_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `TOKEN_ENCRYPTION_KEY`, `FIREBASE_PROJECT_ID`); set `GROQ_MODEL` var verified in Phase 1/4; verify `/health`.
- [ ] P9-5 Google Cloud: Calendar API enabled; OAuth consent screen Testing with scopes `openid email profile` and `calendar.app.created`, owner account added as test user; Worker OAuth client has production and staging callback redirect URIs; Expo Go sign-in redirect URI present; Google client secret stored only in Worker secrets.
- [ ] P9-6 App `.env` set to production Worker URL and production Firebase config; restart Metro with cache clear (`npx expo start -c`); open in Expo Go.
- [ ] P9-7 Production smoke test on a fresh throwaway account: register, Google sign-in, create task, decline AI, create task with 5-question breakdown, edit/tick checklist, projects, calendar, connect Google Calendar, sync create/update/delete/disconnect, delete account (confirm Google calendar removed and Firestore/Auth data gone). Record pass/fail in `docs/test-log.md`. Verify production Worker logs contain no sensitive data.
- [ ] P9-8 $0 audit: Firebase plan shows Spark (no billing), Cloudflare Workers Free + KV free usage, Groq free tier usage, Google Cloud billing disabled or no paid SKUs (Calendar API free), no store fees, no custom domain; record screenshots/notes in test log.
- [ ] P9-9 Rollback rehearsal on staging: `npx wrangler deployments list`, then `npx wrangler rollback <id>`, confirm `/health` version; redeploy current version. Document commands in README.
- [ ] P9-10 Tag release `v0.1.0`; write release notes with known limitations (Expo Go needs Metro on PC, no store install or home-screen icon, no managed Firestore backups, OAuth Testing-mode user cap, free-tier quota pauses, optional Android APK later).
- [ ] P9-11 README final: exact console paths, commands, environment variable tables, run/test/deploy steps, rollback, troubleshooting, $0 rules, owner dog asset replacement instructions. Confirm a fresh terminal can follow README start steps.
- [ ] P9-12 Schedule weekly owner review of DEP-4 free-tier usage (calendar reminder or personal routine; no paid monitoring).

**Filled prompt:**

```
You are implementing Phase 9 of Syncore at C:\Projects\syncore. Read docs/BLUEPRINT.md, especially G.2, Doc 2 sections 5 and 6, Doc 4 9.2, and Doc 5 Phase 9.

Prepare and verify the $0 deployment. Do not enable billing anywhere and do not buy a domain, build service, or store listing.
1. Verify Firebase project syncore is on Spark with Email/Password and Google providers, email enumeration protection, and production-mode Firestore. Deploy rules and indexes and confirm both composite indexes are enabled.
2. Verify Cloudflare production Worker syncore-ai and staging Worker syncore-ai-staging each have their own KV namespace, vars, and six secrets. Deploy both with Wrangler. Confirm GET /health returns 200 with version 0.1.0.
3. Verify Google Cloud OAuth consent screen is in Testing with the owner as test user and both scopes, Calendar API enabled, Worker OAuth client redirect URIs for production and staging, and Expo Go sign-in redirect configured.
4. Point the app .env at the production Worker, restart Metro with cache clear, and run the production smoke test on a fresh throwaway account covering the full TEST-19 core path including Google Calendar connect/sync/disconnect and account deletion. Record results in docs/test-log.md.
5. Confirm $0: no billing on Firebase or Google Cloud, free plans on Cloudflare Workers/KV and Groq, no paid dependencies, no custom domain, no store fees. Record evidence in docs/test-log.md.
6. Rehearse Worker rollback on staging and document the commands.
7. Tag v0.1.0 with release notes and known limitations, finalize README with exact setup/run/test/deploy/troubleshooting steps, and confirm a fresh terminal can run the app in Expo Go.

Report every verification command output, the production smoke test summary, the $0 audit evidence, and any remaining known limitation. Do not claim success without command output.
```

**Gate:**

- [ ] Production and staging `/health` return 200; Firebase rules/indexes deployed; OAuth redirect URIs verified.
- [ ] Production smoke test on a throwaway account passes; test data cleaned up by account deletion.
- [ ] $0 audit evidence recorded; no billing enabled anywhere; no paid dependency or custom domain.
- [ ] Rollback rehearsal logged; README final and followed from a fresh terminal; git tag `v0.1.0`; release notes include limitations.
- [ ] Expo Go app works against production (with Metro running on the PC as documented).

---

### 2.10 Master Prompt Template for Future Tasks

Use this when adding a task that is not in Phases 1 to 9. Fill every bracket; never leave a bracket empty.

```
You are working on Syncore at C:\Projects\syncore. Read docs/BLUEPRINT.md first, especially [relevant doc sections and IDs].

Task: [one-sentence goal].
Related IDs: [US-x, FR-x, NFR-x, SCR-x, CMP-x, API-x, TBL-x, Q-x, OP-x, TEST-x, FAIL-x].

Constraints:
- $0 only: no billing, no paid plans/dependencies/domains/builds, no Cloud Functions.
- Expo Go compatible: no native-only modules; iOS and Android portrait phones.
- Online-first, no notifications, no search, no two-way Calendar sync.
- Use Dog Coat tokens and existing components; copy comes from src/lib/copy.ts.
- Follow existing structure, naming, and error handling; do not refactor unrelated code.

Scope:
1. [File/behavior change 1]
2. [File/behavior change 2]
3. [Tests to add or update, naming TEST IDs]
4. [Docs or README update]

Out of scope: [explicit exclusions].

Gate: run [exact commands] and report full pass/fail output plus [manual Expo Go checks]. Do not claim completion without command output. If anything is unverified or skipped, state it and the risk.
```

### 2.11 Adding a Feature After v1

1. Add or update the requirement in Doc 1 with a new US/FR ID; update the traceability matrix.
2. Decide whether Doc 2/3/4 change (API, table, query, screen, copy); update those docs in the same change.
3. Check the free-tier budget in Doc 4 Section 12; reject listeners, polling, or background work that breaks the 1,000-user read budget.
4. Add the failure review items to the register if the feature introduces new Critical/High risk.
5. Write the phase prompt with the master template and a gate that names exact tests.
6. Log the feature in the Feature Log (Section 7.2) with its IDs and status.

---

## 3. Failure Register

Severity scale: Critical = data breach/loss, secret leak, billing breach, or complete feature failure; High = core flow broken, data inconsistent, or user-facing outage with no safe recovery; Medium = degraded experience with a workaround or cosmetic data issue; Low = minor. Every Critical/High item requires prevention in code/config and at least one passing TEST ID before release; zero Critical/High may remain open.

| ID | Failure | Severity | Prevention | Detection / Tests | Phase |
|---|---|---|---|---|---|
| FAIL-1 | AI returns wrong counts (not 5 questions), 3 to 7 subtasks violation, bad priority/estimate, or non-JSON | High | Strict Zod schema in Worker, JSON object mode, low temperature, one retry, stable sort, task unchanged on failure | TEST-7, TEST-8 | 4 |
| FAIL-2 | Checklist saved unsorted, cross-group reorder allowed, or partial checklist saved | High | Pure `taskRules` ordering invariant INV-1, Worker stable sort, single `updateDoc`, transactional OP-9, optimistic revert | TEST-3, TEST-8, TEST-9 | 2, 4, 6 |
| FAIL-3 | Wizard auto-advance fires without selection, double-advance, or Next/Build double submit | Medium | Explicit wizard state machine, 250 ms timer canceled on change/unmount, disabled pending states, single in-flight request guard | TEST-6 | 6 |
| FAIL-4 | Closing wizard during loading still saves partial data or leaves stuck spinner | High | AbortController on close, no writes before success, route state reset on unmount, save only via OP-9 | TEST-6 | 6 |
| FAIL-5 | AI offer appears when unwanted, "No" still calls AI, or offer shows for tasks with subtasks | High | Offer condition `subtasks.length == 0`, one-time route param, No/backdrop/swipe only closes, `aiService` mocked call count asserted | TEST-5, TEST-9 | 6 |
| FAIL-6 | Cross-user data access through Firestore rules gap | Critical | Owner-only rules on `users/{uid}` and subcollections, nested and root default deny, no collection group queries, rules tests | TEST-4 | 2 |
| FAIL-7 | Worker accepts missing/expired/wrong-project Firebase token or trusts uid from client | Critical | `jose` RS256 JWKS verification, iss/aud/exp/iat/sub checks, uid from `sub` only, 401 before any upstream call | TEST-7, TEST-16 | 4 |
| FAIL-8 | KV rate-limit failure blocks all AI, or KV fail-open allows runaway usage | Medium | Fail-open on KV errors with warning log; Groq free-tier limits as hard guard; AI cap 20/user/day; upstream 429 mapped | TEST-16 | 4 |
| FAIL-9 | Groq key, Google secret, refresh token, or ID token leaks to app, logs, responses, or repo | Critical | Worker-only secrets, no tokens in responses/HTML/logs, structured log allowlist, `.gitignore`, secret scan, token encryption | TEST-7, TEST-12, TEST-17 | 4, 7, 8 |
| FAIL-10 | Google refresh token stored in KV as plaintext | Critical | AES-256-GCM envelope with random IV and uid-bound AAD; key only in Worker secret; tests inspect raw KV value | TEST-12, TEST-17 | 7 |
| FAIL-11 | OAuth client secret or `TOKEN_ENCRYPTION_KEY` committed or missing in deploy | Critical | `.env.example`/`.dev.vars.example` names only, `.gitignore`, `wrangler secret put`, fail closed on missing/wrong key, secret scan | TEST-17 | 1, 7, 8 |
| FAIL-12 | Google OAuth state forged, replayed, expired-but-accepted, or polled by another user | High | 32-byte random state, 600 s KV TTL, single-use `pending` transition, uid match on status (404 on mismatch), no open redirect | TEST-12 | 7 |
| FAIL-13 | Retry creates duplicate Google Calendar events | High | Deterministic `extendedProperties.private.syncoreTaskId`, find-or-create lookup before insert, stored `eventId` patched first, 404 adopts by lookup | TEST-13 | 7 |
| FAIL-14 | Task deleted or sync turned off locally while Google event remains orphaned after Worker failure | High | API-8 delete called before any local change; failure keeps task/flags and shows retry copy; 404/410 idempotent success | TEST-13, TEST-14 | 7 |
| FAIL-15 | Revoked/expired Google token leaves app showing connected and sync failing without guidance | High | API-7 refresh check returns `needsReconnect`, credentials kept for calendar reuse, 409 `CALENDAR_RECONNECT_REQUIRED` mapped to Reconnect UI | TEST-13, TEST-14 | 7 |
| FAIL-16 | Account deletion deletes Auth user before cleanup, or bypasses recent-login requirement | Critical | Mandatory order Worker cleanup → Firestore batches → Auth delete; re-auth handled before step 1; cancel deletes nothing; failure stops with retry | TEST-15 | 7 |
| FAIL-17 | Any action creates a bill or requires a paid plan | Critical | Spark only, no Cloud Functions, Workers Free, Groq free key, no paid deps/domain/builds; no billing API; 20/day AI cap; weekly usage review | TEST-16 + Phase 9 $0 audit | 1, 4, 7, 9 |
| FAIL-18 | Wizard stuck: Back loses answers, custom blank advances, question count/options off | Medium | Answers kept in wizard state keyed by question id, Next enabled only for non-blank custom, Worker normalization guarantees 5 questions and 2 to 4 options | TEST-6, TEST-7 | 4, 6 |
| FAIL-19 | Calendar sync state machine bugs: completion/subtask edits call Google, toggle allowed without due date, pending stuck | Medium | Field-diff whitelist for synced fields, toggle disabled without `dueDate`/connection, pending reset on error, pure helpers and state tests | TEST-14 | 7 |
| FAIL-20 | Date/time bug: Today or Calendar off by one, month/year rollover wrong, all-day Google event on wrong day | High | Local `YYYY-MM-DD` strings, pure `dates.ts` helpers, exclusive next-day all-day end, boundary unit tests, device-locale formatting only | TEST-3, TEST-11, TEST-13 | 2, 5, 7 |
| FAIL-21 | Project delete loses tasks or leaves partially unassigned state after failure | High | Batched `projectId=null` update then project delete, idempotent re-query loop, confirmation copy, tests for batch and partial failure retry | TEST-10 | 2, 5 |
| FAIL-22 | AI or Calendar failure discards task edits, corrupts data, or hangs indefinitely | High | Task saved before AI/Calendar; failures leave task unchanged or saved with error state; 20 s client AbortController; 8 s upstream timeouts; retries idempotent | TEST-6, TEST-13, TEST-14, TEST-18 | 4, 6, 7 |
| FAIL-23 | Event written to wrong Google calendar or Worker over-requests Google scopes | Critical | `calendarId` only from encrypted KV creds (never request), strict Zod rejects `calendarId`/`timeZone`, scope restricted to `calendar.app.created`, eventId regex, URL-encoding | TEST-12, TEST-13 | 7 |
| FAIL-24 | Raw technical errors shown to user, or copy promises reminders in Syncore / wrong recovery action | Medium | Single copy module + error mapping table, CP-1 to CP-5 rules, no raw error propagation, TEST-18 enumerates every code | TEST-18 | 4, 6, 7, 8 |
| FAIL-25 | App cannot run in Expo Go (native module added, SDK mismatch, Google sign-in or OAuth deep link fails) | High | Expo Go-compatible libraries only, SDK pinned, `expo-doctor` in gate, AuthSession spike in Phase 3, browser + polling for Calendar (no deep-link return), submit-time verification in Expo Go | TEST-2, TEST-19 | 1, 3, 7, 8 |
| FAIL-26 | Firestore queries fail with `FAILED_PRECONDITION` because composite index is missing or still building | High | IDX-1 and IDX-2 committed in `firestore.indexes.json`, deployed and verified before UI queries in Phase 2, re-verified in Phase 9, queries match catalog exactly | TEST-4, TEST-10, TEST-11 | 2, 9 |

**Critical and High items (must be shown to the user before build starts):**

- Critical (8): FAIL-6 cross-user Firestore access; FAIL-7 Worker auth bypass; FAIL-9 secret/token leakage; FAIL-10 plaintext Google refresh token; FAIL-11 committed/missing OAuth or encryption secrets; FAIL-16 account deletion order/re-auth; FAIL-17 any billing breach; FAIL-23 wrong Google calendar or excessive Google scope.
- High (13): FAIL-1 invalid AI output; FAIL-2 checklist unsorted/partial; FAIL-4 partial save on wizard close; FAIL-5 unwanted AI call/offer; FAIL-12 OAuth state forgery/replay; FAIL-13 duplicate Google events; FAIL-14 orphaned Google events; FAIL-15 stale connected state; FAIL-20 date/timezone boundary bugs; FAIL-21 project delete data loss; FAIL-22 data loss or hang on AI/Calendar failure; FAIL-25 Expo Go incompatibility; FAIL-26 missing Firestore index.
- Each item above has named prevention plus at least one TEST ID; release gate requires all passing and zero open Critical/High.

**Failure review rules:** (1) every new feature, API, query, or secret gets a fresh failure row before code is written; (2) no Critical/High row may be closed without a named prevention file/test and passing evidence; (3) Medium rows are reviewed in Phase 8 and either fixed or accepted with a reason; (4) the register is reviewed again in Phase 9 after production smoke testing; (5) waivers are not allowed for Critical items.

**Failure review prompt (run at Phase 8 and again at Phase 9):**

```
Review C:\Projects\syncore against docs/BLUEPRINT.md Doc 5 Failure Register. For each FAIL-1 to FAIL-26:
1. State whether the failure is possible in the current code.
2. Name the file or config that prevents it and the test that detects it.
3. Give evidence: test name and pass/fail, or a manual test-log line.
4. For any gap, assign severity, describe the smallest fix, and name the test to add.
Also look for new failure modes introduced since the blueprint: leaked secrets, billing risk, lost task data, duplicate Google events, wrong-calendar writes, cross-user access, and Expo Go incompatibilities.
Do not mark any Critical or High item closed without passing evidence. Report a final count of open items by severity.
```

## 4. Accepted Limitations (not failure items)

| Limitation | Why accepted | User-visible handling |
|---|---|---|
| App runs only in Expo Go while Metro runs on the owner's PC during v1 | $0: Apple Developer $99/year and Google Play $25 are excluded; Expo Go has no standalone iOS binary | README start steps; app shows version in Settings; optional local Android APK later |
| No app icon on the phone home screen in Expo Go | Expo Go shows its own icon | Icon prepared in assets and shown on auth hero/splash/About |
| No managed Firestore backups or exports | Spark plan excludes backups/exports; enabling requires billing | Stated in README and release notes; small personal dataset; manual console correction possible |
| Google OAuth consent screen in Testing mode | Public verification not in v1; Testing allows owner test accounts | Owner adds test users in Google Cloud console; README documents; public launch needs verification |
| Free-tier quotas can pause features | $0 hard rule; no billing fallback | Mapped quota/busy messages; never prompts for payment; weekly usage review |
| 100-task display cap, 20-project count preview, 300-task month cap | Keep Firestore reads inside free tier and avoid pagination in v1 | Captions and limit banners from B9 |
| No offline writes, search, recurring tasks, two-way sync, notifications, or sharing | Out of scope in v1 | Not shown in UI; no dead controls |
| Clearing KV credentials or changing encryption key requires reconnect | Encrypted creds are not backed up outside KV | Settings shows reconnect; reconnect reuses `calendarId` when creds still exist; otherwise creates a fresh Syncore calendar |

## 5. Progress Tracker

Update this table as phases complete. Gate evidence must name the command output, test counts, and manual test-log entries. Status values: `Not started`, `In progress`, `Blocked`, `Done`.

| Phase | Name | Status | Gate evidence | Blockers / notes | Last updated |
|---|---|---|---|---|---|
| 1 | Foundation | In progress | Passing: lint, typecheck, format:check, jest 3/3, expo-doctor 20/20, worker typecheck + vitest 1/1, `wrangler dev` `GET /health` 200. Pending: real dog illustration, Expo Go phone smoke check | Temporary placeholder icons in `assets/` until `assets/source/dog-icon.png` is supplied; commit `fb7f1f9` | 2026-12-21 |
| 2 | Firebase and Data | Done | Rules emulator TEST-4 6/6 pass (JDK 25, port 8085); rules + IDX-1/IDX-2 deployed to `syncore-2bbac`; Q-1a..Q-7 + OP-9 transaction added with unit tests | firebase-tools needs Java 21+; portable Temurin 25 used. Commits `295f195`, `5be3d07` | 2026-12-22 |
| 3 | Authentication | In progress | Automated: jest auth suites pass; Google sign-in degrades with "isn't set up yet" until owner creates OAuth client. Pending: manual TEST-1 on phone | Google OAuth client needs owner (end list). Commit `5833d17` | 2026-12-22 |
| 4 | Worker AI | Done | Worker vitest 4 files / 54 tests (TEST-7, TEST-8, TEST-16, log redaction); deployed `syncore-ai` (version `4578769c`); live smoke: no token 401, questions 200 (5) in 1.7 s, breakdown 200 sorted in 0.8 s | Groq `openai/gpt-oss-20b` with `reasoning_effort: low`. Commit `102aac9` | 2026-12-22 |
| 5 | Task Core UI | In progress | jest 12 suites / 102 tests (TEST-10, TEST-11 component); lint, typecheck, format:check, expo-doctor 20/20 pass. Pending: Gate 1 phone check | Commits `418e28c`, `5017f6f`, `b7e3cc2` | 2026-12-22 |
| 6 | AI Flow UI | In progress | jest TEST-5 (offer), TEST-6 (wizard), aiService unit tests pass; live API-2 200 with 5 questions in 0.9 s. Pending: 3 real phone runs with timing (M-4) | Commit `ff9258a`; decisions G-27, G-31 | 2026-12-22 |
| 7 | Google Calendar | In progress | Worker vitest TEST-12/13/17 (100 total) pass; deployed `5cf739ed`; live: calendar routes 401 without token, callback 400 with CSP, API-7 200, API-4 503 until OAuth client. App jest TEST-14/15 pass. Pending: owner OAuth client + live Google run | Commits `1bec2e6`, `9938b20`, `e330942`; decisions G-19 to G-26, G-28 | 2026-12-22 |
| 8 | Hardening, Tests, Polish | In progress | TEST-18 covers every Worker code; secret scan clean (tree + history); `.env`/`.dev.vars` untracked; worker audit 0; root audit accepted (G-29); failure register evidence in `docs/release-checklist.md`. Pending: TEST-19/TEST-20 phone checks, 200% text, widths | Commit `845a3e8` | 2026-12-22 |
| 9 | Free Deployment | In progress | Rules/indexes deployed to `syncore-2bbac`; Worker `syncore-ai` `/health` 200. Pending: owner console $0 audit, production smoke on phone, tag `v0.1.0` | One Worker (G-2, G-30); see `docs/release-checklist.md` | 2026-12-22 |

**Release readiness checklist (final):**

- [ ] All nine phase gates `Done` with evidence in the table.
- [ ] Failure Register: 0 open Critical/High; all TEST-1 to TEST-20 evidence recorded.
- [ ] $0 confirmed; no billing enabled; no secret tracked.
- [ ] Known limitations documented in README and release notes.

---

## 6. Risks and Contingencies

Technical risks and mitigations are listed in Doc 1 5.5 and Doc 2 6.2. Project-level contingencies:

| Risk | Early signal | Contingency | Decision owner |
|---|---|---|---|
| Expo Go Google sign-in hook fails on the pinned SDK | Phase 3 phone spike fails or consent returns without ID token | Switch to Worker-hosted Google sign-in bridge with polling (same pattern as Calendar connect), record ADR change, keep $0 and Expo Go; if neither works, Expo Go delivery is blocked and the owner must choose between a free Android-only local APK or a paid Apple account | Owner |
| Google OAuth Testing mode blocks a needed test account or scope | Phase 7 consent page shows "access blocked" or scope missing | Verify Calendar API enabled, exact scope on consent screen, test user added, redirect URI exact; use owner account only in v1; public launch waits for verification | Owner |
| Groq free-tier limits or model unavailable | Phase 1 model check fails or Phase 6 tests hit 429 | Change `GROQ_MODEL` env to another verified free-tier model and redeploy; lower `AI_DAILY_LIMIT`; show `AI_BUSY` copy; never enable billing | Builder |
| Firestore free quota hit during development or test week | Console usage above 70% daily reads/writes | Slow down manual tests, use staging test account sparingly, review QN-5, rely on daily reset; never enable billing | Builder |
| Owner setup friction in Firebase/Google/Cloudflare consoles | Phase 2/3/7 blocked by missing config | Follow README console paths step by step with verification commands; record any unclear step and fix README in same session | Builder |
| Time overrun | More than 2 sessions on one phase | Cut only optional polish, never validation, security, tests, or $0 rules; split phase into smaller checklist runs; update Progress Tracker notes | Owner |
| Lost local machine or repo | Repo only on one disk | Push repo (without secrets) to a free private GitHub repository; keep `.env` and `.dev.vars` in a password manager; Google Calendar and Firebase data remain in cloud accounts | Owner |

## 7. Adding a Feature After v1

### 7.1 Steps

Follow the six steps in Section 2.11. No feature is added without a Doc 1 requirement ID, updated traceability rows, a free-tier check, a failure review, and a phase prompt with a measurable gate.

### 7.2 Feature Log

| ID | Feature | Requested by / trigger | Requirement IDs | Status |
|---|---|---|---|---|
| F-001 | Syncore v1 initial build (all Docs 1-4 scope) | Initial blueprint approval 2026-12-21 | US-1 to US-12, FR-1 to FR-20, NFR-1 to NFR-10 | Planned: Phases 1 to 9, not started |
| F-002 | Optional free local Android APK build | Post-v1 option noted in A2 | None yet; would need new US/FR IDs | Idea only, not approved, excluded from v1 |
| F-003 | Any other feature | None requested | None assigned | No other features approved for v1 |

### 7.3 Feature Prompt

Use the Section 2.10 Master Prompt Template. Replace:
- `[one-sentence goal]` with the feature goal;
- `[relevant doc sections and IDs]` with the new requirement IDs plus affected screens, tables, queries, APIs, and tests;
- `[explicit exclusions]` with anything the feature must not change (default: no billing, no native modules, no notifications, no two-way Calendar sync, no search unless requested).

---

# APPENDIX

## Revision History

| Version | Date | Author | Change |
|---|---|---|---|
| 0.1 | 2026-12-21 | Project owner with AI assistance | Initial approved blueprint: Global Header, PRD, TRD, App Flow and Design Brief, Backend Schema, and 9-phase Implementation Plan for Syncore v1 at $0 in Expo Go |

## ID Index

| Prefix | Meaning | IDs used in this blueprint | Defined in |
|---|---|---|---|
| A | Assumption / constraint | A1 to A14 | Global Header G.2 |
| OBJ | Product objective | OBJ-1 to OBJ-4 | Doc 1 2.2 |
| US | User story | US-1 to US-12 | Doc 1 3.1 |
| FR | Functional requirement | FR-1 to FR-20 | Doc 1 3.2 |
| NFR | Non-functional requirement | NFR-1 to NFR-10 | Doc 1 3.3 |
| M | Success metric | M-1 to M-8 | Doc 1 5.2 |
| TR | Technical goal | TR-1 to TR-8 | Doc 2 1.2 |
| ADR | Architecture decision record | ADR-1 to ADR-10 | Doc 2 2.8 |
| TBL | Table / KV record | TBL-1, TBL-2, TBL-2a, TBL-3, TBL-4, TBL-4a to TBL-4d | Doc 2 3.1, Doc 4 2 and 5 |
| API | Worker endpoint | API-1 to API-9 | Doc 2 3.3 |
| SEC | Security control | SEC-1 to SEC-15 | Doc 2 4.1 and 4.2 |
| TEST | Test case | TEST-1 to TEST-20 | Doc 2 4.6 |
| DEP | Monitoring / deployment control | DEP-1 to DEP-4 | Doc 2 5.7 |
| SCR | Screen | SCR-1 to SCR-17 | Doc 3 Part A A5 |
| FLOW | User flow | FLOW-1 to FLOW-8 | Doc 3 Part A A2 and A3 |
| N | Navigation rule | N-1 to N-8 | Doc 3 Part A A1 |
| CMP | Component | CMP-1 to CMP-27 | Doc 3 Part B B6 |
| C | Color rule | C-1 to C-7 | Doc 3 Part B B2 |
| T | Typography rule | T-1 to T-5 | Doc 3 Part B B3 |
| L | Layout rule | L-1 to L-6 | Doc 3 Part B B4 |
| M (motion) | Motion rule | M-1 to M-4 | Doc 3 Part B B7 |
| BN | Mobile navigation rule | BN-1 to BN-7 | Doc 3 Part B B12 |
| CP | Copy rule | CP-1 to CP-5 | Doc 3 Part B B9 |
| A11Y | Accessibility requirement | A11Y-1 to A11Y-14 | Doc 3 Part B B10 |
| INV | Data invariant | INV-1 to INV-7 | Doc 4 2.5, 2.6, 2.9 |
| Q | Critical query | Q-1a, Q-1b, Q-2 to Q-7 (plus sub-shapes Q-3a/Q-3b described in the catalog) | Doc 4 4 |
| QN | Query note | QN-1 to QN-9 | Doc 4 4 |
| IDX | Firestore index | IDX-1, IDX-2 | Doc 4 3.1 |
| OP | Write operation | OP-1 to OP-24 | Doc 4 7.1 |
| V | Data volume rule | V-1 to V-3 | Doc 4 12 |
| P | Phase checklist item | P1-1 to P9-12 | Doc 5 Section 2 |
| FAIL | Failure register item | FAIL-1 to FAIL-26 | Doc 5 Section 3 |
| F | Post-v1 feature log item | F-001 to F-003 | Doc 5 Section 7.2 |

## Links

| Item | Location |
|---|---|
| Repository root | `C:\Projects\syncore` |
| Canonical blueprint | `C:\Projects\syncore\docs\BLUEPRINT.md` |
| Template source (read-only) | `C:\Users\chris\Downloads\BLUEPRINT.md` |
| Dog illustration source (owner-supplied) | `C:\Projects\syncore\assets\source\dog-icon.png` (to be placed before Phase 1 asset step) |
| Test log (created in Phase 3, expanded in Phase 8) | `C:\Projects\syncore\docs\test-log.md` |
| Firebase console | `https://console.firebase.google.com` (project `syncore`) |
| Cloudflare dashboard | `https://dash.cloudflare.com` (Workers `syncore-ai`, `syncore-ai-staging`, KV namespaces) |
| Groq console | `https://console.groq.com` (free API key, usage and model list) |
| Google Cloud console | `https://console.cloud.google.com` (OAuth consent screen, OAuth clients, Calendar API) |
| Expo Go | App Store / Google Play free app; no project URL |

---

*End of blueprint.*
