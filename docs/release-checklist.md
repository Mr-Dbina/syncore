# Syncore v0.1.0 release checklist

Last updated: 2026-12-22. Tick each box when done. Do not enable billing anywhere.

## 1. Owner setup (browser or Google account only)

- [ ] Google OAuth client created and both redirect URIs added (README, Owner setup step 3).
- [ ] Secrets set, then listed (names only, never values):
  ```powershell
  cd C:\Projects\syncore\worker
  npx wrangler secret put GOOGLE_AUTH_CLIENT_ID
  npx wrangler secret put GOOGLE_AUTH_CLIENT_SECRET
  npx wrangler secret list
  ```
  Expected list: `FIREBASE_PROJECT_ID`, `GOOGLE_AUTH_CLIENT_ID`, `GOOGLE_AUTH_CLIENT_SECRET`, `GOOGLE_AUTH_REDIRECT_URI`, `GOOGLE_REDIRECT_URI`, `GROQ_API_KEY`, `TOKEN_ENCRYPTION_KEY`.
- [ ] Dog illustration saved to `assets/source/dog-icon.png` (square PNG, 1024 px or larger). Then ask for the icon set to be regenerated.

## 2. Phone gates (`docs/test-log.md`)

- [ ] Start Metro: `npx expo start -c --lan`, open in Expo Go.
- [ ] Gate 1 (task core UI), 14 checks.
- [ ] Gate 2 (AI breakdown), 14 checks, with three timings (target median 60 s or less).
- [ ] Gate 3 (Google Calendar and account deletion), 14 checks. (OAuth) steps after section 1.
- [ ] Gate 4 (accessibility, layout, offline), 12 checks.
- [ ] TEST-1 and TEST-2 auth checks.

## 3. $0 audit (record the result in `docs/test-log.md`)

- [ ] Firebase console > `syncore-2bbac` > Usage and billing: plan shows **Spark**, no billing account.
- [ ] Google Cloud console > Billing: the OAuth project has **no linked billing account**.
- [ ] Cloudflare dashboard > Workers & Pages > Plans: **Workers Free**; KV usage inside free limits.
- [ ] Groq console: free tier key, no payment method required.
- [ ] No custom domain, no store listing, no paid dependency.

## 4. Production smoke (fresh throwaway account, on the phone)

Register > Google sign-in (OAuth) > create a task and decline AI > create a task and finish the 5-question breakdown > tick and edit the checklist > projects > calendar > connect Google Calendar (OAuth) > sync create, update, delete > disconnect > delete account. Confirm the "Syncore" Google calendar is gone and sign-in fails afterwards.

## 5. Release

- [ ] Every box above ticked; tracker in `docs/BLUEPRINT.md` Section 5 updated to Done with evidence.
- [ ] Tag locally (no push): `git tag -a v0.1.0 -m "Syncore v0.1.0"`.
- [ ] Weekly free-tier review on your calendar (Firebase usage, Cloudflare Workers/KV, Groq).

Rollback the Worker if a deploy misbehaves:

```powershell
cd C:\Projects\syncore\worker
npx wrangler deployments list
npx wrangler rollback <version-id>
curl https://syncore-ai.YOUR-SUBDOMAIN.workers.dev/health
```

Release notes (known limitations): Expo Go needs Metro on the PC; no store install or home-screen icon; no Firestore backups on Spark; OAuth Testing mode (test users only, Calendar reconnect about weekly); free-tier quotas can pause AI or Calendar; one Worker for test and production.

## 6. Failure register evidence (Doc 5 Section 3)

Status: "Closed (auto)" means prevention is in code and an automated test passes. "Phone" means the automated part passes and a phone gate confirms the rest.

| ID | Sev | Prevention | Evidence | Status |
|---|---|---|---|---|
| FAIL-1 | High | `worker/src/schema.ts` Zod + one retry | `worker/test/ai.test.ts` (TEST-7/8) | Closed (auto) |
| FAIL-2 | High | `taskRules.ts` INV-1, OP-9 transaction | `taskRules.test.ts`, `aiFlow.test.tsx` save once | Closed (auto) |
| FAIL-3 | Med | Wizard 250 ms timer, options disabled while advancing, build guard | `aiFlow.test.tsx` auto-advance, double Build | Closed (auto) |
| FAIL-4 | High | AbortController on close, save only after success | `aiFlow.test.tsx` close while building | Closed (auto) |
| FAIL-5 | High | One-time `showAiOffer` param, hidden with subtasks | `aiFlow.test.tsx` TEST-5 | Closed (auto) |
| FAIL-6 | Crit | `firebase/firestore.rules` owner-only | rules TEST-4 6/6 | Closed (auto) |
| FAIL-7 | Crit | `worker/src/auth.ts` jose RS256 | `auth.test.ts`; 401 on every calendar route | Closed (auto) |
| FAIL-8 | Med | KV fail-open with warning | `ai.test.ts` KV failure cases | Closed (auto) |
| FAIL-9 | Crit | Worker-only secrets, log allowlist | `calendar.test.ts` no tokens in HTML/logs; secret scan clean | Closed (auto) |
| FAIL-10 | Crit | `worker/src/crypto.ts` AES-256-GCM, uid AAD | `calendar.test.ts` TEST-17 raw KV check | Closed (auto) |
| FAIL-11 | Crit | Fail closed on missing/short key; `.gitignore` | TEST-17 key cases; `git ls-files` check | Closed (auto) |
| FAIL-12 | High | 64-hex single-use state, 600 s TTL, uid match | TEST-12 replay, unknown, other-user 404 | Closed (auto) |
| FAIL-13 | High | `syncoreTaskId` find-or-create; delete by lookup | TEST-13 adopt existing event | Closed (auto) |
| FAIL-14 | High | Delete-first in `calendarSyncService.ts` | `calendarSync.test.ts` failed removal keeps task | Closed (auto) |
| FAIL-15 | High | API-7 `needsReconnect`; Reconnect UI | TEST-13 invalid_grant; `syncCard.test.tsx` Reconnect | Closed (auto); phone Gate 3 |
| FAIL-16 | Crit | Re-auth first; ordered steps | `deleteAccount.test.tsx` order, cancel, stops | Closed (auto); phone Gate 3 |
| FAIL-17 | Crit | Spark/Free plans only, 20/day AI cap | `ai.test.ts` limit; Section 3 audit | Phone/console |
| FAIL-18 | Med | Answers kept per question; custom needs text | `aiFlow.test.tsx` Back, custom blank | Closed (auto) |
| FAIL-19 | Med | Field-diff whitelist; toggle disabled without date | `calendarSync.test.ts`, `syncCard.test.tsx` | Closed (auto) |
| FAIL-20 | High | Local date strings, exclusive all-day end | `dates.test.ts`; TEST-13 all-day end | Closed (auto) |
| FAIL-21 | High | Batched unassign then delete | `projectService.test.ts` | Closed (auto) |
| FAIL-22 | High | 20 s client / 8 s upstream timeouts; edits saved before sync | `aiService.test.ts` timeout; `calendarSync.test.ts` | Closed (auto) |
| FAIL-23 | Crit | `calendarId` only from creds; strict schema; scope | TEST-13 rejects `calendarId`/`timeZone`; TEST-12 scope | Closed (auto) |
| FAIL-24 | Med | Single copy module; mapped errors | `errors.test.ts` TEST-18 | Closed (auto) |
| FAIL-25 | High | Expo Go-only deps; `expo-doctor` | expo-doctor 20/20; phone Gates 1 to 4 | Phone |
| FAIL-26 | High | IDX-1/IDX-2 deployed | Phase 2 deploy log; phone Gate 1 | Phone |

Open Critical/High after automated checks: none without prevention. FAIL-17, FAIL-25, FAIL-26 close when the console audit and phone gates pass.
