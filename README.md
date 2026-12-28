# debt-tracker

A small Next.js app to track a debt and its payments: log in, see the balance and payment history,
record payments, and get notifications.

## Tech stack

- Next.js 16 (App Router) · React 19 · TypeScript, run by a custom `server.js`
- SQLite (`better-sqlite3`), one file
- Auth.js (`next-auth` v5) with username + password (bcrypt)
- Tailwind CSS 4, shadcn/ui

## Getting started

```bash
npm install
npm run dev               # http://localhost:3000
node scripts/seed.js      # create the schema and a first user (edit the script first)
```

Without `DB_PATH` the database is `./data/debt.db`.

| Command | Description |
|---|---|
| `npm run dev` | Dev server (`server.js`) |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run lint` | Lint |

## Configuration

| Variable | Description |
|---|---|
| `NEXTAUTH_SECRET` | Session signing secret (required in production) |
| `NEXTAUTH_URL` | Public URL of the app |
| `DB_PATH` | SQLite file (default `./data/debt.db`; in the container `/data/debt.db`) |
| `PORT` | Listen port (default 3000) |

## Project structure

```
src/app/        routes: page, login, api/{auth,debt,payments,notifications}
src/components/ UI
src/lib/        db, auth, helpers
scripts/        seed.js
server.js       production/dev server
tests/          browser journey, SQLite fixture and volume checks
```

## Image checks

The `image` workflow's `build` check runs on PRs, merge queue commits and `main`. It boots the final image by digest and exercises the browser login, rejected credentials, guest access, and read and write permissions for the two synthetic accounts. It creates a debt on a fresh SQLite database and verifies the debt, payment and balance via the app.

The check also opens a copy of the prior seeder's SQLite schema with existing records. It verifies those records, exercises the added notifications table, records new activity, and replaces the container while retaining its SQLite volume. It takes an online SQLite backup and restores it into a fresh volume, where it verifies the snapshot and checks that the original volume still has the later payment. A successful `main` run hands the tested digest to a separate publishing job.

Run the checks locally with Docker and Node 22.

```bash
npm ci
npx --no-install playwright install chromium --only-shell
docker build -t debt-journey:local .
bash tests/verify-image.sh debt-journey:local
```

The check uses disposable volumes and generated credentials. It binds to `127.0.0.1:18080`. Set `IMAGE_TEST_PORT` to an available port if needed. Rehearse any storage change on a separate copy of the last deployed schema and verify backup recovery there before release.

## Releases

The `image` run summary reports the source commit and qualified manifest digest. The `qualified-image-<commit>` artifact records the same identity for release verification.

Successful `main` builds publish `sha-<commit>`, and the current head updates `:main`.
Production follows `:stable`. Use **Actions → release** or a `v*` tag to select
a built commit. The release action also takes an older eligible commit for rollback.
[Infra release guide](https://github.com/optidigi/infra#release-channels)

Deployment config (hostname, data path, secrets) lives in the Optidigi infra repo, not here; the database is in
`/data` inside the container. `ecosystem.config.js` is from the old pm2 setup and is not used.

### On-demand staging

[Infra #129](https://github.com/optidigi/infra/pull/129) retires permanent staging
once the approved incremental sync removes the old Compose project. Check
`bin/status`, `last-sync.json` and the host's running and stopped Compose inventory
to confirm the cutover. [Infra rollout guide](https://github.com/optidigi/infra/blob/main/docs/staging-rollout.md)

In [Infra → Actions → Staging](https://github.com/optidigi/infra/actions/workflows/staging.yml),
dispatch **Start** on `main` for `debt-tracker` with a full qualified commit SHA.
A blank candidate resolves the latest qualified build once. Leave the session
field blank. The lifetime defaults to four hours, with a 24-hour maximum.
Start and Stop each need separate host approval. From the installed
`/opt/staging-pilot` directory on the host, run `python3 -B -m staging.approve status`
as root. Check for `ready` and confirm the session matches the Start run ID
and has the expected UTC expiry. Dispatch **Stop** with that session ID to end
early, then verify removal in the host journal.
[Pilot operator guide](https://github.com/optidigi/infra/blob/main/docs/staging-pilot.md)

Use the approved private SSH preview for browser testing. Keep accounts, debts,
payments and backups synthetic. The single shared slot stays on the selected
digest, and its data disappears on stop or expiry. Check SQLite upgrades and
restore separately with disposable volumes.

### Deployment approval

After the [infra host approval switch](https://github.com/optidigi/infra/blob/main/docs/host-approval.md),
publishing a channel proposes an update. An operator approves the exact infra revision
before the server deploys it. Verify the running digest and the live application.
From outside the host, run `bin/verify-live debt-tracker` from the infra checkout.
Use the release action on main for rollback to a commit with a valid receipt.
For historical or expired receipts, freeze tracking and recover the recorded
last-good pins through a reviewed infra change. Never rerun an old release workflow.
Releasing an older commit sets the release-hold tag. A manual release of current main clears it and allows scheduled updates to resume.

At 09:00 UTC on weekdays, automatic promotion requires one signed, merged Renovate change to `package-lock.json` directly above stable, successful checks and no rollback hold. Other updates need a manual release.
