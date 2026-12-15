# Self-hosting with Docker

How to run PM Visits on your own server instead of Vercel + Supabase. Everything runs on one machine:

```
browser ──HTTPS──> caddy ──> app (Next.js) ──> db (PostgreSQL)
                                  tools: creates/updates the tables, then exits
```

Only Caddy is reachable from the network. The files are the [Dockerfile](../Dockerfile) and [deploy/](../deploy/).

## You need

- A Linux server (x86-64 or ARM64) with about 2 GB of free RAM. Building the app is the heaviest part.
- [Docker Engine with the Compose plugin](https://docs.docker.com/engine/install/) and Git.
- Ports **80** and **443** free on the server.
- A DNS name that points to the server. HTTPS is **required**: browsers drop the login cookie over
  plain HTTP, so `http://<server-ip>` will not work.

## Install

```bash
git clone <repository-url> pmvisit
cd pmvisit/deploy
cp .env.example .env
chmod 600 .env
```

Edit `deploy/.env`:

| Setting | Value |
|---|---|
| `APP_DOMAIN` | The DNS name, without `https://` |
| `TLS_MODE` | Empty if the name is reachable from the internet. `tls internal` if it exists only inside your network |
| `POSTGRES_PASSWORD` | Output of `openssl rand -hex 24`. Letters and digits only |

The database keeps the password it was first started with. Changing it in `.env` later is not enough.

Start it, then create the first administrator (the command prints a generated password):

```bash
docker compose up -d --build
docker compose run --rm tools npm run create-admin -- myname "My Full Name"
```

Open `https://<APP_DOMAIN>` and sign in. Add everyone else from the **Users** page.

### Internal network only (`TLS_MODE=tls internal`)

Caddy then issues its own certificate, which browsers don't trust yet. Export its root certificate and
install it as a trusted root authority on the computers and phones that use the app (Group Policy can do
this for Windows machines):

```bash
docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt pmvisit-root.crt
```

## Bring in existing data

**From the Excel workbook**, into an empty database:

```bash
docker compose run --rm -v "/path/to/folder:/import:ro" tools npm run import -- "/import/workbook.xlsm"
```

**From Supabase:** do this right after `docker compose up`, *instead of* `create-admin`, because the users
are copied too. Stop using the old site first, or later changes will be missing. Use the **session
pooler** URL (port 5432):

```bash
docker compose exec -T db pg_dump "<supabase-session-pooler-url>" \
    --data-only --no-owner --no-privileges --schema=public \
    --exclude-table=sessions --exclude-table=login_attempts > supabase-data.sql
docker compose exec -T db psql -U pmvisit -d pmvisit -v ON_ERROR_STOP=1 --single-transaction < supabase-data.sql
```

Check the totals on the dashboard, then delete `supabase-data.sql`: it holds customer data and password
hashes. If `pg_dump` reports a *server version mismatch*, Supabase runs a newer PostgreSQL than the `db`
image. Raise the version in `deploy/compose.yaml` before storing any data.

## Update

Take a backup first. Table changes are applied automatically before the new version starts.

```bash
cd pmvisit && git pull
cd deploy && docker compose up -d --build
```

## Back up and restore

Run this daily from cron, and copy the files to **another machine**. They contain customer data, so
restrict who can read them.

```bash
docker compose exec -T db pg_dump -U pmvisit -Fc pmvisit > "pmvisit-$(date +%F).dump"
```

To restore (**this replaces everything in the current database**):

```bash
docker compose stop app
docker compose exec -T db pg_restore -U pmvisit -d pmvisit --clean --if-exists --single-transaction < pmvisit-2026-01-31.dump
docker compose start app
```

Try a restore on a test machine before you rely on the backups.

`docker compose down` keeps the data. **`docker compose down -v` deletes the database.**

## If something goes wrong

| Problem | Check |
|---|---|
| What is running? | `docker compose ps -a` (`tools` should say *Exited (0)*) |
| The app doesn't start | `docker compose logs tools app` |
| Certificate error | `docker compose logs caddy`. For a public name, DNS must point to the server and ports 80/443 must be open |
| Login returns to the login page | You are on `http://`, or an address other than `APP_DOMAIN` |
| "Too many failed attempts" | Wait up to 15 minutes, or run `docker compose exec db psql -U pmvisit -d pmvisit -c "TRUNCATE login_attempts"` |
| Everyone is blocked at once | Another proxy in front of Caddy makes all users share one address. Set Caddy's [`trusted_proxies`](https://caddyserver.com/docs/caddyfile/options#trusted-proxies) to that proxy |

## Using your own proxy or database

- **Own reverse proxy (nginx, IIS…):** remove the `caddy` service and publish port 3000 of `app` on
  `127.0.0.1` only. The proxy must use HTTPS, pass the original `Host`, turn response buffering off, and
  **overwrite** `X-Forwarded-For` with the client's address (nginx:
  `proxy_set_header X-Forwarded-For $remote_addr;`). If it only appends, the login limit per address can be bypassed.
- **Own PostgreSQL:** remove the `db` service and the `depends_on` that mentions it, and set `DATABASE_URL`
  in `deploy/compose.yaml`. The database user must own the tables.
- **Several copies of the app:** not covered by this setup. See Next.js's self-hosting guide first.
