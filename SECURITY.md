# Arc 365: security audit and setup guide

_Audit date: 2026-11-29. Scope: every file in the repo and all 54 commits on every branch._

## What this app is (this decides which checks apply)

Arc 365 is a **static single-page PWA** served by GitHub Pages: `index.html`, `app.js`, `sw.js`, icons. Before this change it had **no backend, no database, no API keys, no accounts, no passwords and no paid services**. Every piece of data lived in the browser's `localStorage` on one device.

This change adds **optional Google sign-in with cloud sync**, built on Supabase (Postgres + Auth). The browser talks to Supabase directly with the public anon key. **Postgres row-level security (RLS) is the server-side enforcement layer.** There's no custom API server, so checks that talk about "endpoints" map onto RLS policies, grants, constraints and triggers in `supabase/migrations/001_user_state.sql`.

Legend: ✅ done/verified · ⚠️ needs an action from you · ➖ not applicable to this app (yet)

---

## 1. Secrets in code or in git history ✅

| Check | Result |
|---|---|
| API keys, tokens, passwords in current files | **None found** |
| Same, across all 54 commits on all branches (`git log --all -p`, searched for `api_key`, `secret`, `token`, `password`, `bearer`, `sk-`, `AIza`, `ghp_`, `xox`, `service_role`, `-----BEGIN`) | **None found** |
| `.env` or credential files ever committed | **Never.** The only files ever tracked are `index.html`, `sw.js`, `manifest.json`, `.nojekyll`, `_nojekyll` and the icons |
| Third-party APIs called with a secret from the frontend | **None.** The only external hosts are Google Fonts and, now, your own Supabase project |

**Fix:** added a `.gitignore` that blocks `.env*`, key and certificate files, service-account JSON and Supabase CLI temp folders.

**Nothing to rotate.** No secret has ever been in this repo.

The **one** real secret this setup creates is the **Google OAuth client secret**. It goes into the Supabase dashboard (server side) and never into this repo (see setup step 3).

## 2. Database key used by the frontend ✅

- `config.js` holds `supabaseUrl` and `supabaseAnonKey` only. The anon/publishable key is **meant** to be public, and on its own it can only do what RLS allows for the signed-in user.
- The **service_role / secret key is not used anywhere** and must never be. Nothing in this app needs it. If you ever need admin actions, such as fully deleting an auth user, do them in a Supabase Edge Function that reads the key from `Deno.env`.
- `config.js` ships empty, so the live app runs exactly as before (offline, local only) until you fill it in.

## 3. Row-level security ✅ (tested)

There is **one table**: `public.user_state`, holding one row per user with their app data as JSON.

| Table | RLS | Policy (all `TO authenticated`) |
|---|---|---|
| `public.user_state` | enabled **and forced** | SELECT: `auth.uid() = user_id` · INSERT: check `auth.uid() = user_id` · UPDATE: using and check `auth.uid() = user_id` · DELETE: `auth.uid() = user_id` |

- No `USING (true)` policies and no policies for `anon`. Signed-out requests get `permission denied`.
- **Tables I was unsure about:** none in your schema. `auth.*` and `storage.*` belong to Supabase and are already protected. If you add tables later, run verification query 3 at the bottom of the migration (it lists any `public` table without RLS).

**Verified** against a real Postgres 16 with a mock of Supabase's `auth.uid()`, using two users, Alice and Bob:

| Attack | Result |
|---|---|
| Alice inserts a row as Bob | ❌ RLS violation |
| Bob reads all rows | sees only his own |
| Bob updates or deletes Alice's row by id | 0 rows affected |
| Bob changes his `user_id` to Alice's | trigger pins it back to Bob |
| Signed-out (anon) read | ❌ permission denied |

Alice's row was unchanged after every attempt.

## 4. Authentication and authorization enforced on the server ✅

- **Ownership comes from the server, not the client.** It's `auth.uid()`, taken from the JWT that Supabase verifies on every request. The client never gets to say who it is. The app does send `user_id` in its upsert, but RLS rejects any value other than the caller's own id (attack T1 above).
- **Broken access control:** the only "read or update a record by id" paths are select, upsert and delete on `user_state` by `user_id`. Each one is gated by the owner policy. There's no other endpoint.

## 5. Mass assignment ✅ (tested)

- Column-level grants: clients can write **only** `data` and `client_version`, plus `user_id`, which is pinned as described above.
- `created_at` and `updated_at` are **server-set by a trigger**. Trying to write them directly returns `permission denied` (tested).
- The table has no `role`, `is_admin` or `status` columns for anyone to elevate. Inside the JSON, `sanitizeState()` in `app.js` drops every unknown key. A tampered backup containing `isAdmin`, `role` or `__proto__` was imported in testing, and all three were discarded.

## 6. Input validation and sanitization ✅

**On the server (Postgres):**
- `data` must be a JSON object, at most ~1.5 MB.
- `client_version` must match a version-number pattern.
- Writes are rate-limited (see section 11).

**On the client:** `sanitizeState()` runs on **everything** before the app uses it: localStorage, imported backup files and the cloud copy.

| Input | Rule |
|---|---|
| ids | `[A-Za-z0-9_-]{1,64}` |
| date keys | `YYYY-MM-DD` |
| categories and priorities | whitelist only |
| numbers | coerced to integers and clamped (e.g. quest minutes 1–600, XP 1–1000) |
| strings | control characters stripped, length-capped (task title 120, set-list name 40, quest name 60, sleep notes 500) |
| array sizes | capped |
| backup import | rejected unless `.json` and at most 2 MB |

The UI form fields also have `maxlength` and min/max limits.

## 7. Cross-site scripting (XSS) ✅ (tested)

| Spot | Problem | Fix |
|---|---|---|
| Task card (`renderTasks`) | `${task.title}` injected as raw HTML, so a title like `<img onerror=…>` ran script | `escapeHtml()` on the title. Priority is whitelisted before it's used in a class name. XP is coerced to a number |
| Task buttons | `onclick="toggleTask('${task.id}')"`: an id from an imported file could break out of the quote | Replaced with `data-action` and `data-id` (escaped) plus one delegated listener |
| Quest check button | `onclick="handleQuestCheckClick('${q.id}')"` | Same delegation |
| Set lists, quest names | already escaped in the previous change | — |
| Whole page | inline `<script>` and `onclick` attributes forced a weak CSP | Script moved to `app.js` and all 6 inline handlers removed, so the **CSP now forbids inline script** (`script-src 'self'`). Even if text did get through unescaped, the browser would refuse to run it |

**Tested:** task titles, set-list names and quest names containing `<img onerror>`, `<svg onload>` and `<iframe src=javascript:>`, typed in and imported. None ran, and there were zero CSP violations during normal use.

## 8. Sensitive data at rest ⚠️ (review)

| Data | Where it lives | Status |
|---|---|---|
| Email, Google profile | Supabase `auth.users`, managed by Supabase | Encrypted at rest by Supabase. Never stored in the app's own table |
| Progress JSON (XP, quests, tasks) | `user_state.data` | Encrypted at rest by Supabase's storage encryption. Low sensitivity |
| **Sleep notes** (free text, may be personal) | inside `user_state.data`, and on the device | **Recommend review.** Only the owner can read them (RLS), but they aren't field-encrypted. True end-to-end encryption would need a passphrase the user types. A key stored in the browser would add nothing over RLS |
| Session tokens | browser `localStorage` (see section 9) | — |
| On-device data | `localStorage`, plain text | Anyone holding the unlocked phone can read it. That's normal for PWAs. Sign-out keeps local data, by design |

The **service worker** (`sw.js`) was written to cache *every* GET request. With sync on, that would have put Supabase API responses (your account data) into Cache Storage. **Fixed:** it now caches only the app's own files and Google Fonts, and never anything carrying an OAuth `?code=`. (At the time of the audit `sw.js` was never registered, so this was a latent risk. It's now registered, and offline mode is on with the safe caching rules.)

## 9. Session tokens and cookies ⚠️ (limited by hosting)

- **Not moved to httpOnly cookies.** httpOnly cookies have to be set by a server on your own domain, and GitHub Pages is static-only, so this isn't possible on the current hosting. supabase-js keeps the session in `localStorage`.
- **What I did instead:**
  - OAuth **PKCE** flow
  - short-lived access JWT (1 h by default) with auto-refresh
  - strict CSP (`script-src 'self'`, no third-party scripts), which shrinks the XSS risk that would expose tokens
  - the one-time `?code=` is removed from the URL after sign-in
  - tokens and emails are redacted from logs
- **Session expiry:** in Supabase → Authentication → Sessions, keep *Refresh token rotation* and *reuse detection* on. Time-boxed and inactivity timeouts are available on paid plans; 30 days of inactivity is a sensible value.
- **To get httpOnly cookies later:** move hosting to a platform with server functions (Cloudflare Pages, Netlify or Vercel) and use `@supabase/ssr`.

## 10. Passwords ✅ (you're covered)

The app **stores no passwords.** Sign-in is Google OAuth through Supabase Auth, so Google and Supabase handle credentials. **Recommendation:** in Supabase → Authentication → Providers, **turn off "Email"** so Google is the only way in. Then no password ever exists in your system.

## 11. Rate limiting ✅ / ⚠️

- **Database writes:** a trigger allows at most one write per user every 2 seconds, enforced in Postgres and tested. The app batches changes and pushes every ~4 s, so normal use never hits it.
- **Login and signup:** Supabase Auth has built-in, server-side rate limits. Review them in Authentication → Rate Limits. There's no password-reset flow because there are no passwords.
- **Paid services (AI, email):** ➖ none are used. If you add one later, call it from a Supabase Edge Function that checks `auth.uid()`, counts calls per user in a table, and refuses past a daily limit. Never call it from the browser.

## 12. Billing caps and alerts ⚠️

| Service | Cost today | What to set |
|---|---|---|
| GitHub Pages | free | nothing |
| Supabase | Free plan has hard usage limits, so it pauses instead of billing you | If you upgrade to Pro, keep **Spend Cap ON** (Organization → Billing). Usage alerts are emailed to the org owner |
| Google Cloud (OAuth client) | OAuth sign-in is free | If a billing account is attached: Billing → **Budgets & alerts** → a budget of e.g. $5 with alerts at 50/90/100% |

## 13. Bot protection ✅ / ➖

There's no signup form. Accounts are created only through Google sign-in, and Google applies its own bot and abuse checks. If you ever turn on email signup, enable **Authentication → Bot and Abuse Protection → CAPTCHA** (Cloudflare Turnstile or hCaptcha). Supabase then verifies the token on its server before creating the user.

## 14. SQL / query injection ✅

There are no hand-built queries. The client uses supabase-js (PostgREST), which sends parameters separately from SQL. The trigger function has no dynamic SQL and pins `search_path = ''`. **Queries changed: none needed.**

## 15. File uploads ✅

The only upload is **Restore Backup**, a JSON file read in the browser and never sent to a server or executed.
- It must be `.json` and at most 2 MB.
- It's parsed with `JSON.parse`, never evaluated.
- It's then run through `sanitizeState()`.
- A backup of the current data is saved before overwriting.

## 16. Data exposure in API responses ✅

- Reads select only `data` and `updated_at`. Writes return only `updated_at`.
- Other users' rows are unreachable (RLS).
- `created_at` isn't even readable by clients (column grants).
- No password hashes or tokens exist in any table.

## 17. HTTPS ⚠️ (one setting to confirm)

GitHub Pages serves `*.github.io` over HTTPS. To make sure HTTP redirects:

1. Go to repo **Settings → Pages**.
2. Tick **Enforce HTTPS**.

The CSP also sets `upgrade-insecure-requests`. I couldn't reach the live site from my sandbox to confirm, so check it from your terminal:

```bash
curl -sI http://vicky2stickyy.github.io/summergrind/ | head -3
```

Expect a `301` to the `https://` URL.

## 18. Security headers ✅ / ⚠️

GitHub Pages doesn't let you set response headers, so:

| Header | Status | What it does |
|---|---|---|
| Content-Security-Policy | ✅ via `<meta>` in `index.html` | Whitelists where scripts, styles, fonts and network calls may come from. Blocks inline and third-party scripts, plugins and `<base>` hijacking |
| Referrer-Policy | ✅ via `<meta>` | Other sites only see your origin, never full URLs |
| X-Frame-Options / `frame-ancestors` | ⚠️ can't be set → **JS frame-buster added** in `app.js` | Prevents clickjacking (your app embedded invisibly in another site) |
| Strict-Transport-Security | ⚠️ can't be set by you | Tells browsers "HTTPS only, always". GitHub handles HSTS for `github.io` |
| X-Content-Type-Options | ⚠️ set by GitHub's servers, not by you | Stops browsers guessing file types |

If you move to Cloudflare Pages or Netlify, add a `_headers` file with all five set as real headers.

## 19. Debug mode, source maps, exposed `.git` ✅

- No debug flags or source maps exist; there's no build step.
- GitHub Pages never serves the `.git` folder.
- No `.env` exists to leak.

To check from your machine:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://vicky2stickyy.github.io/summergrind/.git/config
```

Expect `404`.

## 20. Error handling ✅

- Sync and sign-in failures show short, friendly messages such as "Couldn't sync — will retry".
- Details go to the console through `logClientError()`, which **redacts JWTs, emails and OAuth codes**.
- Global `error` and `unhandledrejection` handlers catch everything else.
- Database errors from RLS and constraints are generic, and Supabase doesn't return stack traces.

## 21. Dependencies ✅

| Dependency | Version | Status |
|---|---|---|
| `@supabase/supabase-js` | 2.119.0, vendored in `vendor/` (served from your own origin, so no CDN script is needed) | `npm audit`: **0 vulnerabilities** |
| Google Fonts | CSS + fonts | no code |

To update: replace the vendored file with a newer `dist/umd/supabase.js`, then change the version in `index.html` and `sw.js`.

## 22. Logging and monitoring ✅ / ⚠️

- **Client:** redacted warnings in the browser console.
- **Server:** Supabase → **Logs** (Auth, API/PostgREST, Postgres). Failed sign-ins, `rate_limited` errors and RLS violations show up there. That's where to look for suspicious activity.
- **Optional:** add an error tracker such as Sentry later. It would need a CSP `connect-src` entry, and you should keep `redact()` in front of it.

## 23. Backups ⚠️

- **Each user** can export their own JSON backup in Settings → Export.
- **Database:**
  - Supabase **Pro** includes daily backups (point-in-time recovery is an add-on). The Free plan doesn't give you restorable backups, so confirm on Supabase's current pricing page.
  - Test a restore once: Database → Backups → restore to a **new** project, then sign in against it.
- **Don't** run `pg_dump` from GitHub Actions on this public repo. Workflow artifacts would be downloadable by others.

## 24. Two-factor authentication checklist ⚠️

Turn on 2FA (an authenticator app or passkey, not SMS) for:

- [ ] **Email account** behind everything below. Do this first; it resets all the others
- [ ] **GitHub** (code + hosting): Settings → Password and authentication
- [ ] **Supabase** (database + auth): Account → Security → MFA
- [ ] **Google Cloud / Google account** that owns the OAuth client
- [ ] **Domain registrar**, if you buy a custom domain. Also turn on registrar lock
- [ ] **Apple / Google Play developer accounts**, if you publish to app stores

## 25. Reminders (push notifications) ✅

**How it works:**
- Every minute, `pg_cron` calls the `notify` Edge Function (`supabase/functions/notify/index.ts`).
- The function reads each opted-in user's reminder settings and progress, using the service-role key. That key is provided automatically on Supabase's servers and never reaches the app.
- It decides what's due in that user's own time zone, and signs and encrypts each push itself (VAPID + aes128gcm, using Web Crypto).

**Secrets.** These are stored only in Supabase → Edge Functions → Secrets, never in the repo:

| Secret | What it's for |
|---|---|
| `VAPID_PRIVATE_KEY` | signs every push |
| `CRON_SECRET` | the function returns 401 to any caller without it. The cron job reads it from Supabase Vault, so it's encrypted at rest and not written in the job's text |

`VAPID_PUBLIC_KEY` is public by design and also sits in `config.js`.

**Tables** (`supabase/migrations/002_notifications.sql`). RLS is enabled and forced on all four:

| Table | Policy |
|---|---|
| `push_subscriptions` | owner select / insert / delete. Clients can't read the device keys back (column grants). `https` endpoints only. At most 5 devices per user |
| `notification_prefs` | owner select / insert / update / delete. The time zone format is validated |
| `scheduled_pushes` | owner select / insert / delete. Only `timer` and `test` kinds, at most 12 h ahead. Clients can't set `sent_at`. At most 10 pending per user. Tests are limited to 1 per 30 s |
| `notification_log` | **no client access** (no policies). The function uses it to send each daily reminder at most once per local day |

**Abuse limits:**
- At most 4 automatic reminders per day.
- Quiet hours are respected.
- User-written text (quest names, your name) is length-capped and stripped of control characters before it goes into a notification.
- The service worker only accepts known button actions and safe in-app routes.

**Verified:**
- The encryption decrypts with the reference `http_ece` library.
- The VAPID JWT verifies with `jose`.
- 20 scheduling tests pass: time zones, windows, quiet hours, conditions, and text caps.
- 17 database attack tests pass against Postgres 16.

**Rotating the keys:** generate a new VAPID pair, update the secret and `config.js`, then have devices turn Reminders off and on again.

---

# Setting up Google sign-in (about 15 minutes)

1. **Create a Supabase project:** go to supabase.com → New project. Use a strong database password and store it in a password manager, **not** in this repo.
2. **Create the table and security rules:** Dashboard → **SQL Editor** → paste all of `supabase/migrations/001_user_state.sql` → **Run**. Then run the three verification queries at the bottom.
3. **Google OAuth client:** open console.cloud.google.com.
   1. APIs & Services → **OAuth consent screen**: External; app name "Arc 365"; scopes `openid`, `email`, `profile`.
   2. **Credentials** → Create credentials → **OAuth client ID** → Web application.
   3. Authorized JavaScript origins: `https://vicky2stickyy.github.io`
   4. Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback` (Supabase shows this exact URL on the Google provider page).
   5. Copy the **Client ID** and **Client secret**.
4. **Enable Google in Supabase:** Authentication → Providers → Google → paste both values → Save. The client secret lives **only** here.
5. **Allowed redirects:** Authentication → URL Configuration.
   - Site URL: `https://vicky2stickyy.github.io/summergrind/`
   - Redirect URLs: add the same URL. Add `http://localhost:8000/` only if you test locally.
6. **Turn off Email sign-in** (recommended): Authentication → Providers → Email → disable.
7. **Fill in `config.js`:** Settings → API → copy the **Project URL** and the **anon / publishable** key. **Never** the `service_role` / secret key.
8. **Publish:** commit `config.js` and merge to `main`. Open the app → **SYS** tab → **Continue with Google**.
