# Accounts: sign in, keep your progress

## Why

Today all progress lives in one browser or one phone. Lose the device, clear the browser, or move from the web app to the iOS app, and it's gone; the only way across is the copy/paste backup code. The data side only sees anonymous installs.

Goals:
- Players can keep playing as guests, exactly as today, with everything on the device.
- Signing in (email, or Google on the web) keeps progress with the account and brings it to any device.
- The data side can tell real players apart instead of counting installs.

Non-goals (for now): friends, leaderboards, online play, profile names or avatars, merging two progress copies field by field.

Anti-goals: the game must never wait on the network to play; a guest must never be nagged; one device must never silently overwrite another's progress.

## What the player sees

**First launch (new installs only):** a sign-in screen. "Continue with Google" (web only), or an email that gets a 6-digit code, or "Continue as guest". Existing players don't get this screen; they find it under Me › Account.

```
Shesh Besh Tour
Welcome
Sign in to keep your coins, unlocks, stats and mistakes
with your account, and pick up on any device.
[ G  Continue with Google ]
──────────── or ────────────
Email [ you@example.com ]
[ EMAIL ME A CODE ]
────────────────────────────
CONTINUE AS GUEST
Your progress stays on this device. You can sign in later from Me.
```

**Me › Account:** a guest sees "Playing as a guest… [Sign in]". A signed-in player sees their email, "Progress saved to your account just now" (or "Offline. Changes are kept here and saved when you reconnect."), and the Sign out and Delete account buttons.

**Which progress?** When both this device and the account have progress the first time they meet, or both changed since the last sync, the player picks one. The other is replaced; nothing is merged.

**Sign out:** the device saves to the account first, then starts over as a fresh guest. This matters on shared devices. If the save can't go out (offline), it asks before throwing the change away.

**Delete account:** asks to confirm, deletes the account and its cloud copy for good, and leaves the device's progress as a guest. The App Store requires this in-app.

## Approaches considered

| | How | Trade-off |
|---|---|---|
| **A. Whole-save sync on Supabase (chosen)** | One row per player holding the same JSON the device keeps (`sbt.profile.v1`). Compare-and-set on a revision number. | Simple, matches the backup file and code exactly, and works offline. Conflicts are resolved by picking a copy, not merging. |
| B. Normalised tables (games, mistakes, unlocks…) | Each part of the save in its own table. | Better for querying, but every save change becomes a migration. Overkill until we need server-side features. |
| C. Firebase / another auth vendor | | Supabase is already in the app (analytics), and has email codes, Google, and row-level security. |

Within A: the device stays the source of truth while playing. The cloud copy is a mirror that's pulled on launch and on return to the app, and pushed shortly after changes.

## Database

Migration: `supabase/migrations/20261205090000_bg_accounts.sql`. Every object is prefixed `bg_`, and it's safe to run twice. It was checked against a local Postgres with a stubbed `auth` schema: compare-and-set, row-level security across users, the analytics policies, and delete-account cascading.

```
auth.users (Supabase)            one per person (email, Google identity)
  │
  ├── bg_players                 the data side's view of a player
  │     user_id PK → auth.users (cascade)
  │     created_at, last_seen_at, app_version, platform (web|ios|android)
  │
  ├── bg_saves                   the cloud copy of the save
  │     user_id PK → auth.users (cascade)
  │     data jsonb (the whole profile, < 2 MB), schema_v, rev bigint, device, updated_at
  │
  └── bg_events.user_id          (new, nullable) usage events linked to the account
        → auth.users (on delete set null)
```

**Row-level security:**
- A signed-in player can read only their own `bg_saves` and `bg_players` rows.
- Writes to `bg_saves` go through `bg_put_save`. There are also insert and update policies limited to their own row.
- `bg_players` is written only by `bg_touch_player`.
- Anonymous events must have `user_id` null. Signed-in events may carry only their own id.

**Functions:**
- `bg_put_save(p_data, p_base_rev, p_device) → new rev | null`:
  - `p_base_rev = 0` creates the row (null if it already exists).
  - `-1` overwrites; it's used only after the player picked "This device".
  - Any other value writes only if the row is still at that rev. null means another device got there first.
- `bg_touch_player(p_version, p_platform)` upserts the player row on each sign-in or launch.
- `bg_delete_account()` deletes the auth user; rows cascade, and events keep their rows with `user_id` cleared.

Data-side queries (SQL editor, service role):

```sql
-- players with their email, newest first
select p.*, u.email from bg_players p join auth.users u on u.id = p.user_id order by p.created_at desc;
-- one player's events
select e.* from bg_events e join auth.users u on u.id = e.user_id where u.email = 'someone@example.com' order by e.client_ts desc;
-- real players vs installs this week
select count(distinct user_id) players, count(distinct device_id) installs from bg_events where client_ts > now() - interval '7 days';
```

## How data loads and saves

Code: `src/cloud/sync.ts` (pure, unit-tested with a fake cloud), `src/cloud/account.ts` (Supabase), and `src/ui/useCloud.ts` (wiring).

- **Launch:**
  - The profile loads from localStorage as before, and the game is playable at once.
  - If a session is stored (`sbt.auth`), supabase-js is loaded (lazily, about 61 kB gzip, so guests never download it) and the device pulls.
- **Pull** reads the cloud copy and decides (`decide()`):
  - **No cloud copy:** this device's progress is uploaded (rev 0).
  - **This device has synced with this account before:**
    - Same rev, nothing changed: nothing to do.
    - Same rev with local changes: push.
    - Cloud newer, no local changes: take the cloud copy.
    - Cloud newer and local changes: ask the player.
  - **First time this device meets this account:**
    - Identical copies: nothing to do.
    - This device untouched (no finished game, no game going, no lessons): take the cloud copy.
    - Cloud copy untouched: upload.
    - Otherwise: ask.
  - **Mid-game:** a cloud copy is never applied while a game screen is open; it's taken on the next pull.
- **Push:**
  - Every local save marks the device dirty and schedules a push 10 s after the last change (the profile changes on every move).
  - A push also goes out right away when a game ends and when the app goes to the background.
  - It sends the rev the device last saw. A lost race re-reads and decides again, so the second device gets the choice and never overwrites.
- **Back to the app / back online:** pull.
- **Device state** is kept in `sbt.sync.v1` as `{userId, rev, dirty, syncedAt}`, so a relaunch knows whether it has unpushed changes.
- **Sign-in methods:**
  - Email uses a 6-digit code, not a magic link, because links open in the browser rather than the iOS app or a home-screen PWA.
  - Google uses the PKCE redirect flow and comes back to the same page.
  - Google is hidden in the iOS app: Google refuses sign-in inside embedded web views. Native Google sign-in (via a Capacitor plugin) is a follow-up.

## Analytics identity (needs your OK)

When a player is signed in and has agreed to share usage, their events carry `user_id`, sent with their own token so the database checks it's really them. When they're signed out, or have said no, nothing changes: still anonymous, or still nothing.

This changes the privacy promise, so with accounts on, the wording changes:
- **Consent dialog:** "…If you're signed in, it's linked to your account."
- **Me › Privacy:** "Share usage — Linked to your account while you are signed in."

The old wording stays while accounts are off.

## Ships switched off

`ACCOUNTS_ENABLED = false` in `src/cloud/config.ts`. Merging changes nothing for players. Open the app with `?accounts=1` to switch it on for one browser (`?accounts=0` turns it off again), test on the live site, then flip the constant.

## Decisions for setup day

1. **Which Supabase project.** The current project (`qvueniefauytsblxtdwv`) also holds another app's tables (`people`, `reviews`) that use Supabase sign-in.

   | | Shared (current) project | New project just for Shesh Besh |
   |---|---|---|
   | Sign-in emails, Google consent screen | Shared with the other app (one template, one app name) | Its own name and branding |
   | Accounts | One person = one account across both apps; deleting in one deletes in both | Separate |
   | Analytics link | Verified (`user_id` checked against the token) | Analytics stays in the old project, so events can only carry an unverified id, or analytics moves too |
   | Cost | None | The free plan allows 2 projects; this account has 1 |

   Recommendation: a **new project** for accounts, with analytics moved alongside later. Switching is the two constants in `src/cloud/config.ts`. Note that `LINK_ANALYTICS` turns itself off when the two URLs differ.
2. **Analytics link:** keep it (above) or drop it.

## Setup-day checklist

The order matters; each step names who does it.

1. **(You)** Decide on the project (above). If new: create it, then give me its URL and publishable key. Both are public values and go in `config.ts`.
2. **(Me, with your OK)** Apply `supabase/migrations/20261205090000_bg_accounts.sql`.
3. **(You or me) Authentication › URL configuration:**
   - Site URL: the GitHub Pages URL.
   - Redirect URLs: the Pages URL plus `http://localhost:5173/**` for local testing.
4. **(You) Email sending.** Supabase's built-in email only reaches the project team's own addresses and is heavily rate-limited, so real players need custom SMTP. For example, Resend: verify a sending domain, then paste the SMTP host, user and password under Authentication › SMTP.
5. **(You or me) Email templates.** Under Authentication › Email templates, put the code `{{ .Token }}` in both **Magic Link** and **Confirm signup**, e.g. "Your Shesh Besh sign-in code is {{ .Token }}". A brand-new address may get the signup one, and putting it in both is harmless. Set OTP length to 6 and expiry to 10 minutes.
6. **(You) Google:**
   - In Google Cloud console, under APIs & Services › Credentials, create an OAuth client of type Web application.
   - Authorised JavaScript origin: the Pages origin.
   - Authorised redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
   - Set the consent screen app name to "Shesh Besh Tour".
   - Paste the client ID and secret into Supabase › Authentication › Providers › Google.
   - The secret goes only in the Supabase dashboard, never in the repo.
7. **(Me) Checks.**
   - First on localhost against the real project.
   - Then on the live site with `?accounts=1`. GitHub Pages deploys from main, so this PR must be merged first; with the flag off it changes nothing for players.
   - The checks:
     - Email code sign-in (you read me the code, or use your own inbox).
     - Google sign-in.
     - Two browsers: play in one, see it in the other.
     - Both changed: the "Which progress?" choice appears.
     - Sign out.
     - Delete account.
   - `scripts/accounts-e2e.mjs` covers the same flows against a mocked server.
   - Email code sign-in (you read me the code, or use your own inbox).
   - Google sign-in.
   - Two browsers: play in one, see it in the other.
   - Both changed: the "Which progress?" choice appears.
   - Sign out.
   - Delete account.
   - `scripts/accounts-e2e.mjs` covers the same flows against a mocked server.
8. **(Me)** Flip `ACCOUNTS_ENABLED = true` and ship.

## Left to the builder / follow-ups

- Native Google sign-in in the iOS app.
- Sign in with Apple. The App Store requires it if the iOS app offers Google sign-in, so ship the iOS build with email only until it's done.
- A one-time nudge for existing guests to sign in. Today they only find it in Me.
- `fromSave` in `economy.ts` is also added by PR #22 (DI-4) with the same body. Whichever merges second needs a trivial rebase.
- Server-side backups of `bg_saves`: Supabase's daily backups need the Pro plan.
