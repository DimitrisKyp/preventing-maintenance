# PM Visits: analyser maintenance

A web app that replaces the `Συντηρήσεις_αναλυτών.xlsm` workbook and its VBA macros.

| Excel | Web app |
|---|---|
| Sheet **Εξοπλισμός** | `equipment` table: Equipment pages |
| Sheet **Ιστορικό Service** + auto-fill macro | `services` table: Service history pages. Type defaults from the analyser, technician from the logged-in user |
| Sheet **Προσεχείς Εργασίες** + `RefreshUpcomingServices` + daily timer | **Computed on every request** in [`src/lib/maintenance.ts`](src/lib/maintenance.ts), so it is never stale and needs no cron job |
| Summary counters (`COUNTIF`) | Dashboard |

Status rules are the same as the macro. The next service is the last service plus the frequency in months.

- **Υπερήμερη** (overdue): today is after the next service date.
- **Προσεχώς** (upcoming): today is within 2 months of the next service date.
- **Κανονική** (normal): otherwise.

The web app adds **Χωρίς ιστορικό** for analysers with no service recorded yet; Excel hid these. Inactive analysers are excluded.

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind · Drizzle ORM · PostgreSQL (embedded PGlite in dev, Supabase in production) · Argon2id + database sessions.

## Run it locally

```bash
npm install
cp .env.example .env.local          # leave DATABASE_URL empty -> embedded Postgres in ./.pglite
npm run db:migrate                  # create the tables
npm run seed:demo                   # fictional demo data (or: npm run import -- "<file.xlsm>")
npm run create-admin -- myname "My Full Name"            # prints a generated password
npm run dev                         # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server |
| `npm test` | Unit tests for the date and status logic (Vitest) |
| `npm run typecheck` / `lint` | TypeScript and ESLint |
| `npm run db:generate` | After editing `src/db/schema.ts`: writes a new SQL migration into `drizzle/` |
| `npm run db:migrate` | Applies pending migrations (`MIGRATION_DATABASE_URL`, else `DATABASE_URL`, else local PGlite) |
| `npm run db:studio` | Opens a browser UI to inspect the database |
| `npm run seed:demo [-- --reset]` | Fills the DB with **fictional** demo data (real models, invented clients/serials/technicians). Dates are relative to today, so the status mix always looks realistic |
| `npm run import -- <file> [--reset]` | Imports sheets 1–2 of the workbook (`--reset` wipes equipment and services first) |
| `npm run db:clear [-- --yes]` | Empties analysers, service records and the audit log, **keeps users**, restarts IDs at 1. Without `--yes` it is a dry run that prints the target database and row counts |
| `npm run db:format-models [-- --yes]` | Rewrites existing model names in the stored format ("CAPILLARYS 2 FP" -> "Capillarys 2 Fp"). Without `--yes` it only prints the changes |
| `npm run create-admin -- <user> "<name>"` | Creates or resets an admin (set `ADMIN_PASSWORD` to choose the password yourself) |

> **Local database = one process at a time.** PGlite (the embedded Postgres) lets only one process open
> `./.pglite`. **Stop `npm run dev` before running `db:migrate`, `seed:demo`, `import` or `create-admin`.**
> To start over: delete the `.pglite` folder and run `db:migrate` + `seed:demo` again.
>
> **Shared database option:** set `DATABASE_URL` in `.env.local` to the same Supabase
> transaction-pooler URL as production. Local and live then share one database (no PGlite,
> no restart problems), but **everything you do locally changes live data**. Never run
> `seed:demo -- --reset` or `db:clear -- --yes` against it once it holds real data.

> **Windows note:** if `npm test` fails with *"failed to find the current suite"*, your terminal is in
> `c:\…` (lowercase drive). Run `cd C:\Users\…\pmvisit` (uppercase `C:`) and try again. It's a known
> Vitest issue on Windows.

## Deploy (about €10–15/year, just the domain)

Vercel Hobby is free for **personal, non-commercial** use, and Supabase has a free plan. If this becomes
a company tool, move to paid plans or the company's own servers: see
[docs/self-hosting.md](docs/self-hosting.md) for the Docker setup. No code changes are needed.

1. **Create the database (Supabase):** at <https://supabase.com/dashboard> create a project. Pick region
   **Frankfurt (eu-central-1)**, the closest to Greece, and save the database password.
   Then open **Connect** and copy two connection strings:
   - **Transaction pooler** (port **6543**): the app uses this. Serverless functions open many short
     connections, and the pooler shares a few real ones between them.
   - **Session pooler** (port **5432**): use this for migrations.
2. **Create the tables and demo data.** Temporarily put both URLs in `.env.local`
   (`DATABASE_URL` = transaction pooler, `MIGRATION_DATABASE_URL` = session pooler), then run:
   ```bash
   npm run db:migrate
   npm run seed:demo                 # public/demo deployments must never contain real customer data
   npm run create-admin -- myname "My Full Name"
   ```
   Afterwards, empty `DATABASE_URL` / `MIGRATION_DATABASE_URL` in `.env.local` again to return to the local DB.
3. **Vercel:** go to <https://vercel.com/new>, import the GitHub repo, add the environment variable
   `DATABASE_URL` (the **transaction pooler** URL), and deploy. Every push to the production branch
   (`main` by default) redeploys; other branches such as `develop` get preview URLs.
4. **Domain:** buy one (Cloudflare Registrar, Namecheap, or Papaki for `.gr`). In Vercel, open
   *Project → Settings → Domains*, add it, and create the DNS record Vercel shows you. HTTPS is automatic.

**Schema changes later:** edit `src/db/schema.ts`, run `npm run db:generate`, commit the new file in
`drizzle/`, and run `npm run db:migrate` against Supabase **before** deploying code that needs it.

**Free-plan note:** Supabase pauses free projects after a period of inactivity (check their current
terms). To prevent that, a daily Vercel Cron job (in [`vercel.json`](vercel.json)) calls
[`/api/keep-alive`](src/app/api/keep-alive/route.ts), which runs one small query. In Vercel, add an
environment variable `CRON_SECRET` (any long random string) so only Vercel can call it. If the project
is paused anyway, restore it from the Supabase dashboard.

## Install it on a phone

The site can be added to the Home Screen and then opens full screen, like an app. Without a
connection it opens view only (see [Offline](#offline-view-only)); open it once online after installing.

- **iPhone/iPad:** open the site in Safari, then *Share → Add to Home Screen*.
- **Android:** open it in Chrome, then *⋮ → Add to Home screen → Install*.

The icon belongs to the site's address, so install it after connecting the final domain. The name, icons
and start page are in [`manifest.webmanifest/route.ts`](src/app/%5Blang%5D/manifest.webmanifest/route.ts).

## Where things live

```
src/
  proxy.ts                 adds the /el|/en prefix; cheap "has a cookie?" redirect (no DB)
  db/schema.ts             tables + inferred TypeScript types (single source of truth)
  lib/maintenance.ts       the status rules (pure functions, unit-tested)
  lib/dates.ts             date-only helpers; "today" is computed in Europe/Athens
  lib/auth/                password hashing, sessions, permission policy, DAL
  lib/data/                all DB reads; each starts with a permission check
  app/actions/             Server Actions (all writes): auth -> validate (zod) -> write -> audit
  app/[lang]/(app)/        the pages; per-user content streams inside <Suspense>
  app/api/export/[kind]/   Excel downloads
  app/actions/import.ts    in-app Excel/CSV import (preview -> confirm); pure logic in lib/import/
  lib/offline/             offline copy: what is saved, where, and URL mapping (+ public/sw.js)
  components/views/        page contents without data fetching, shared by live and offline pages
  i18n/                    Greek/English dictionaries (English is type-checked against Greek)
deploy/                    Docker Compose + Caddy for self-hosting (guide: docs/self-hosting.md)
scripts/                   import-excel.ts, create-admin.ts, seed-demo.ts, clear-data.ts
```

## Roles

| | Admin | Tech | Viewer |
|---|---|---|---|
| View everything | ✓ | ✓ | ✓ |
| Add/edit analysers | ✓ | ✓ | |
| Delete analysers (only if they have no history) | ✓ | | |
| Add/edit/delete services | ✓ | ✓ | |
| Manage users, view audit log | ✓ | | |

The policy is one function, [`can()`](src/lib/auth/permissions.ts). The UI uses it to hide buttons.
Every Server Action and data function checks it **again on the server**, and that server check is the
real protection.

## Offline (view only)

Open the app once while signed in and online; after that it also opens with no connection, showing
the last saved data with an "Offline: view only" banner and the time of the copy.

- **What is saved:** all analysers and service records (no users, no audit log), as one JSON document
  from `/api/offline-snapshot`. It refreshes on page changes (at most every 30 s) and every 5 minutes
  while the app is open.
- **How it opens:** [`public/sw.js`](public/sw.js) (a service worker) tries the network first. If a page
  load fails, it redirects to `/[lang]/offline?view=…`, which renders the **same views**
  (`src/components/views/`) from the saved data. Statuses are recalculated for the current day.
- **Data on the device:** it is unencrypted in the browser profile. It is deleted on the login page
  (so on logout or when a session is ended), and ignored after 30 days. Deactivating a user can't
  reach a device that stays offline. Log out on shared computers.
- **Testing:** it is off in `npm run dev`. Use `npm run build && npm start`, sign in, wait a few
  seconds, then stop the server and reload.

## Security notes

- Passwords are hashed with Argon2id. Login runs a dummy hash for unknown usernames, so response
  timing doesn't reveal which accounts exist.
- The session token is random (256-bit) and sent in an `httpOnly`, `Secure`, `SameSite=Lax` cookie.
  The database stores only its SHA-256, so a leaked DB backup can't be used to log in.
  Deactivating a user ends their sessions immediately.
- CSRF: Server Actions reject requests whose `Origin` doesn't match the site, and `SameSite=Lax` adds
  a second layer.
- **Row Level Security is enabled on every table** (with no policies). Supabase auto-exposes `public`
  tables through its REST API, so RLS ensures nothing is readable that way. The app connects as the
  table owner, which RLS doesn't restrict. Never put the database URL in client code.
- Open redirects are blocked: `returnTo` must stay inside the app.
- Excel export neutralises formula injection (cells starting with `= + - @`); the import undoes that prefix.
- In-app import (admin + tech): the preview step never writes; the confirm step re-validates every
  selected row on the server (browser data is never trusted) and inserts in one transaction.
  Same columns as the export, Greek or English headers, `,`/`;` CSV in UTF-8 or Windows-1253, max 1 MB / 2,000 rows.
- Login is rate limited ([`rate-limit.ts`](src/lib/auth/rate-limit.ts)). In 15 minutes: 5 failures per
  username + address, 30 per address, 50 per username. The counters are in the database (hashed keys),
  so they work across serverless instances. The address comes from `X-Forwarded-For`, so the reverse
  proxy must overwrite that header (Vercel and the Docker setup do).

## Lessons from building this (worth reading)

1. **Don't pass `.bind()`-ed Server Actions to `useActionState` (Next 16.5 / React 19.3).**
   When a form is submitted *without JavaScript*, server rendering suspends forever and the Node
   process sits at 100% CPU. A single anonymous POST to the login page froze the whole server.
   The fix used everywhere here: unbound actions, with context (`lang`, `recordId`, `returnTo`) sent
   as hidden inputs and read with `actionContext()` in [`src/lib/forms.ts`](src/lib/forms.ts).
   Validate those inputs, because they come from the client (exactly like bound args do).
   *How it was found:* start with `node --inspect`, then send `Debugger.pause` over the DevTools
   protocol to get the stack of a hung process.
2. **Store calendar dates as `YYYY-MM-DD` strings** and compute "today" in the business's timezone.
   Servers run in UTC, and `new Date()` would flip statuses at 2–3am Greek time.
3. **Compute derived data instead of storing it.** The "upcoming" sheet needed events plus a daily
   timer to stay correct. Here it's a function of the data and can't drift.
