# PM Visits: analyser maintenance

A web app that replaces the `Συντηρήσεις_αναλυτών.xlsm` workbook and its VBA macros.

| Excel | Web app |
|---|---|
| Sheet **Εξοπλισμός** | `equipment` table: Equipment pages |
| Sheet **Ιστορικό Service** + auto-fill macro | `services` table: Service history pages. Type and technician default from the analyser |
| Sheet **Προσεχείς Εργασίες** + `RefreshUpcomingServices` + daily timer | **Computed on every request** in [`src/lib/maintenance.ts`](src/lib/maintenance.ts), so it is never stale and needs no cron job |
| Summary counters (`COUNTIF`) | Dashboard |

Status rules are the same as the macro. The next service is the last service plus the frequency in months.

- **Υπερήμερη** (overdue): today is after the next service date.
- **Προσεχώς** (upcoming): today is within 2 months of the next service date.
- **Κανονική** (normal): otherwise.

The web app adds **Χωρίς ιστορικό** for analysers with no service recorded yet; Excel hid these. Inactive analysers are excluded.

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind · Drizzle ORM · SQLite/libSQL (local file in dev, Turso in production) · Argon2id + database sessions.

## Run it locally

```bash
npm install
cp .env.example .env.local          # TURSO_DATABASE_URL=file:local.db
npm run db:migrate                  # create the tables in local.db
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
| `npm run db:migrate` | Applies pending migrations to the DB in `TURSO_DATABASE_URL` |
| `npm run db:studio` | Opens a browser UI to inspect the database |
| `npm run seed:demo [-- --reset]` | Fills the DB with **fictional** demo data (real models, invented clients/serials/technicians). Dates are relative to today, so the status mix always looks realistic |
| `npm run import -- <file> [--reset]` | Imports sheets 1–2 of the workbook (`--reset` wipes equipment and services first) |
| `npm run create-admin -- <user> "<name>"` | Creates or resets an admin (set `ADMIN_PASSWORD` to choose the password yourself) |

> **Windows note:** if `npm test` fails with *"failed to find the current suite"*, your terminal is in
> `c:\…` (lowercase drive). Run `cd C:\Users\…\pmvisit` (uppercase `C:`) and try again. It's a known
> Vitest issue on Windows.

## Deploy (about €10–15/year, just the domain)

Vercel Hobby and Turso's free tier are free for **personal, non-commercial** use. If this becomes a
company tool, move to Vercel Pro or Railway. No code changes are needed.

1. **Push to GitHub.** Create a private repository and push this folder.
2. **Create the production database (Turso):**
   ```bash
   # install the CLI: https://docs.turso.tech/cli/installation  (on Windows use WSL, or the web dashboard)
   turso auth signup
   turso db create pmvisit --location fra      # Frankfurt: closest to Greece
   turso db show pmvisit --url                 # -> libsql://pmvisit-<you>.turso.io
   turso db tokens create pmvisit              # -> the auth token
   ```
3. **Create the tables and data in production.** Put the Turso URL and token in `.env.local` temporarily,
   then run `npm run db:migrate`, `npm run seed:demo` (public/demo deployments must never contain real
   customer data) and `npm run create-admin -- …`.
   Afterwards, switch `.env.local` back to `file:local.db`.
4. **Vercel:** go to <https://vercel.com/new>, import the GitHub repo, and add the environment variables
   `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. Then deploy. Every `git push` to `main` redeploys.
5. **Domain:** buy one (Cloudflare Registrar, Namecheap, or Papaki for `.gr`). In Vercel, open
   *Project → Settings → Domains*, add it, and create the DNS record Vercel shows you. HTTPS is automatic.

**Schema changes later:** edit `src/db/schema.ts`, run `npm run db:generate`, commit the new file in
`drizzle/`, and run `npm run db:migrate` against Turso before or right after deploying.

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
  app/api/export/[kind]/   Excel/CSV downloads
  i18n/                    Greek/English dictionaries (English is type-checked against Greek)
scripts/                   import-excel.ts, create-admin.ts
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

## Security notes

- Passwords are hashed with Argon2id. Login runs a dummy hash for unknown usernames, so response
  timing doesn't reveal which accounts exist.
- The session token is random (256-bit) and sent in an `httpOnly`, `Secure`, `SameSite=Lax` cookie.
  The database stores only its SHA-256, so a leaked DB backup can't be used to log in.
  Deactivating a user ends their sessions immediately.
- CSRF: Server Actions reject requests whose `Origin` doesn't match the site, and `SameSite=Lax` adds
  a second layer.
- Open redirects are blocked: `returnTo` must stay inside the app.
- CSV/XLSX export neutralises formula injection (cells starting with `= + - @`).
- **Not yet implemented:** login rate limiting. Add it before exposing the app widely, for example
  with Vercel's firewall rules or an `@upstash/ratelimit` check in the login action.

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
