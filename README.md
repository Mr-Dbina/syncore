# Syncore

Personal to-do app that uses AI to turn vague tasks into prioritized subtask checklists. Built with Expo (React Native + TypeScript), Firebase Auth + Cloud Firestore, a Cloudflare Worker AI proxy, Groq, and one-way Google Calendar sync.

Full product blueprint: [`docs/BLUEPRINT.md`](docs/BLUEPRINT.md).

## $0 rules

- Everything stays on free tiers: Firebase Spark, Cloudflare Workers Free + KV Free, Groq free tier, Google Calendar API.
- Never enable billing, buy a domain, publish a paid build, or add a paid dependency.
- No Cloud Functions (Blaze-only). No store publishing in v1.
- The app runs in **Expo Go** on iOS and Android. Metro must run on the PC while using the app.
- The app icon is prepared in `assets/` and shown in-app, but Expo Go does not install it on the phone home screen.

## Status

- Phases 1 to 8: code and automated checks complete (app 176 tests, Worker 100 tests, Firestore rules 6 tests). Worker deployed.
- Waiting on the owner: Google OAuth client and its two Worker secrets, and the phone test script in `docs/test-log.md`.
- Until the OAuth client exists, Google sign-in shows "Google sign-in isn't set up yet" and Calendar connect shows "Google Calendar isn't set up yet". Everything else works.
- App icons and the login hero are derived from the owner's artwork in `assets/source/`.
- Release checklist: [`docs/release-checklist.md`](docs/release-checklist.md).

## Prerequisites

- Node.js 22 LTS or newer, npm, Git
- Expo Go on a physical iOS or Android phone
- Cloudflare account and `npx wrangler login` (for later phases)
- Java 21+ (25 recommended) for Firestore emulator tests; current firebase-tools rejects older JDKs
- No global installs required beyond Node and Git

## Setup

```powershell
git clone <your-repo-url> C:\Projects\syncore
cd C:\Projects\syncore
npm install
Copy-Item .env.example .env        # fill public app identifiers
cd worker
npm install
Copy-Item .dev.vars.example .dev.vars   # fill server secrets; never commit
```

`.env` and `worker/.dev.vars` are gitignored. `.example` files list names only.

### App environment variables (`.env`)

| Variable | Source |
|---|---|
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Firebase Console > Project settings > Web app config |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | Same |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Same |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | Same |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Web OAuth client ID for native Google sign-in on Android builds. Must equal the Worker's `GOOGLE_AUTH_CLIENT_ID`. Empty means browser sign-in |
| `EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID` | Optional. Unused while Google sign-in runs through the Worker bridge |
| `EXPO_PUBLIC_WORKER_URL` | Worker base URL. Default: deployed `https://syncore-ai.<subdomain>.workers.dev`. For local Worker dev on a phone use the PC LAN IP, e.g. `http://192.168.1.20:8787` |

`src/lib/config.ts` fails fast with the name of the first missing variable.

### Worker variables and secrets (`worker/.dev.vars`)

Secrets: `GROQ_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `TOKEN_ENCRYPTION_KEY`, `FIREBASE_PROJECT_ID`.

Google sign-in bridge: `GOOGLE_AUTH_CLIENT_ID`, `GOOGLE_AUTH_CLIENT_SECRET`, `GOOGLE_AUTH_REDIRECT_URI`. Without them `POST /v1/auth/google/start` returns `503 GOOGLE_AUTH_NOT_CONFIGURED` and the app shows "Google sign-in isn't available right now".

Plain vars in `worker/wrangler.toml`: `GROQ_MODEL` (`openai/gpt-oss-20b`), `AI_DAILY_LIMIT` (`20`), `CONNECT_HOURLY_LIMIT` (`10`), KV binding `SYNCORE_KV`.

## Run

```powershell
# terminal 1: Worker (local)
cd worker
npm run dev          # http://127.0.0.1:8787/health

# terminal 2: app in Expo Go
cd C:\Projects\syncore
npx expo start       # scan QR code with Expo Go on the same network
```

If the phone cannot reach Metro on the LAN, run `npx expo start --tunnel`. When changing `.env`, restart Metro with `npx expo start -c`.

## Test and quality commands

```powershell
# app (repo root)
npm run lint
npm run typecheck
npm test
npm run format:check
npx expo-doctor
npm run test:rules:emulator   # Firestore rules tests (needs Java 21+, emulator on port 8085)
npm run seed                  # emulator-only seed; needs SEED_PASSWORD (8+ chars)

# worker
cd worker
npm run typecheck
npm test
```

## Project structure

```text
src/app/              Expo Router screens (tabs in (tabs)/, modal new-task)
src/components/       Shared components (TabBar, PlaceholderScreen)
src/theme/            Dog Coat tokens (light/dark), contrast helper, ThemeProvider
src/lib/              config.ts and future shared helpers
assets/               App icons, splash, dog mark (placeholders until dog art is added)
docs/BLUEPRINT.md     Approved product, design, backend, and build plan
worker/               Cloudflare Worker (Hono), currently GET /health only
```

## Owner setup (filled in as phases finish)

### 1. Dog illustration

Done. If the artwork changes, regenerate the derived files at the same sizes.

- `assets/source/dog-icon.png` (2048 x 2048, SHA-256 `45c890b2989a6ed378ae8945388656711f8419b1313e58bd9cbfd44a719839e8`): `icon.png` (1024), `adaptive-icon.png` (1024, artwork inside the center safe zone), `splash-icon.png` (1024, transparent), `dog-mark.png` (512, transparent), `favicon.png` (48).
- `assets/source/dog-illustration.png` (780 x 1688 login design, SHA-256 `f1839b049f7b6910eaebc43ef3d6638d8436668e5d3f815c99e04de1131febfb`): `login-hero.png` (632, transparent crop of the dog and card).

### 2. Firebase (Phase 2+)

Create project `syncore` on Spark, enable Email/Password and Google providers, add a Web app, copy config into `.env`. Enable Firestore in production mode. Deploy rules and indexes with Firebase CLI.

### 3. Google Cloud OAuth (Phase 3 and 7)

One Web OAuth client serves both Google sign-in and Google Calendar (gap-analysis G-19).

1. Open `https://console.cloud.google.com`, pick (or create) a project with **no billing account**.
2. APIs & Services > Library: enable **Google Calendar API**.
3. APIs & Services > OAuth consent screen: User type External, publishing status **Testing**, add your Google account under Test users. Scopes: `openid`, `email`, `profile`, `.../auth/calendar.app.created`.
4. APIs & Services > Credentials > Create credentials > OAuth client ID > **Web application**. Authorized redirect URIs:
   - `https://syncore-ai.YOUR-SUBDOMAIN.workers.dev/oauth/google-auth/callback` (sign-in)
   - `https://syncore-ai.YOUR-SUBDOMAIN.workers.dev/oauth/google/callback` (Calendar)

   Both are required, on the same client. They must match `GOOGLE_AUTH_REDIRECT_URI` and `GOOGLE_REDIRECT_URI` in the Worker exactly.
5. Copy the client ID and secret into the Worker, then confirm:

```powershell
cd worker
npx wrangler secret put GOOGLE_AUTH_CLIENT_ID
npx wrangler secret put GOOGLE_AUTH_CLIENT_SECRET
npx wrangler secret list
```

`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` are optional; set them only to use a separate client for Calendar. `GOOGLE_AUTH_REDIRECT_URI`, `GOOGLE_REDIRECT_URI`, and `TOKEN_ENCRYPTION_KEY` are already set.

**Native sign-in (Android builds).** The app shows Google's in-app account picker and asks for Calendar access in the same step. It needs one more credential in the same Google Cloud project: Create credentials > OAuth client ID > **Android**, package `com.nickhos.syncore`, plus the SHA-1 of the key that signs the build (`npx eas-cli credentials -p android`). Without it the app shows "Google sign-in isn't set up yet". The app sends the one-time code to `POST /v1/calendar/connect/native`, which stores the connection.

**Browser sign-in (Expo Go, or no Web client ID in the app) and Link Google Calendar.** The app calls the Worker, opens the returned Google URL in the system browser, and polls until Google finishes: every 1.5 s for up to 2 minutes for sign-in, every 2 s for up to 5 minutes for Calendar. Returning to the app polls at once. Google redirects to the Worker callback, which finishes the exchange, and the success page opens `syncore://` to return to the installed app. Expo Go does not own that scheme, so switch back to it by hand. Calendar refresh tokens are stored in KV encrypted with AES-256-GCM.

### 4. Groq (Phase 4)

Create a free API key at `https://console.groq.com`, confirm `GROQ_MODEL` is available on the free tier, and put the key in `worker/.dev.vars` or as a Worker secret.

### 5. Cloudflare (Phase 4 and 7)

Create KV namespaces, replace placeholder IDs in `wrangler.toml`, set secrets with `npx wrangler secret put <NAME>`. Never commit `.dev.vars`.

## Known limitations

- Requires Metro running on the PC; no standalone iOS build at $0 (Apple Developer Program costs $99/year) and no store publishing (Google Play costs $25).
- No home-screen icon in Expo Go; icon assets are prepared for a future build.
- No managed Firestore backups or exports on Spark; enabling them requires billing.
- Google OAuth consent screen stays in Testing mode; only added test users can connect Calendar. Google expires Testing-mode refresh tokens after 7 days, so Settings will show "Reconnect needed" about weekly.
- One Worker (`syncore-ai`) serves build, test, and production; there is no separate staging Worker (gap-analysis G-2). Roll back with `npx wrangler deployments list` then `npx wrangler rollback <version-id>`.
- `npm audit --omit=dev` reports high findings in Expo CLI build tooling (plist, minimatch); they run only on the PC, not in the app (gap-analysis G-29).
- Free-tier quotas can pause features; the app shows a mapped message and never asks for payment.
- v1 scope excludes offline edits, search, recurring tasks, two-way Calendar sync, in-app notifications, uploads, payments, sharing/teams, and an admin panel.
- Google Calendar is one-way only: Syncore writes to a dedicated "Syncore" calendar; edits made in Google Calendar do not flow back.

## Troubleshooting

- **Firestore rules tests fail to start:** the emulator needs Java 21+. Set `JAVA_HOME` to a JDK 25 folder for the run. If port 8085 is busy, change it in `firebase/firebase.json` and `firebase/__tests__/rules.test.ts`.
- **App cannot reach Metro or Worker:** confirm phone and PC are on the same network, or use `npx expo start --tunnel`; confirm `EXPO_PUBLIC_WORKER_URL` points to an address the phone can reach (use the PC LAN IP instead of `127.0.0.1` when testing on a physical phone).
- **Config error on app start:** read the error; it names the missing `EXPO_PUBLIC_*` variable.
- **`Error 400: redirect_uri_mismatch` from Google:** the callback URI for that flow is missing from the OAuth client. Add it exactly as listed in Owner setup step 3.
- **Worker `/health` fails:** run `npm test` and `npm run typecheck` in `worker/`; confirm `wrangler.toml` KV id is replaced for deployed runs.

## Sample data (development only)

In a development build, Settings shows **Developer tools** with **Load sample data** and **Clear sample data**. Load writes 3 projects and 11 tasks with fixed `sample-` IDs under the signed-in user only. Clear deletes exactly those IDs and never touches tasks you created.
