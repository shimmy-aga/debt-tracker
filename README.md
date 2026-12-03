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
```

## Releases

Every green push to `main` publishes `ghcr.io/shimmy-aga/debt-tracker:main` (staging follows it) and `sha-<commit>`. Prod follows `:stable`: run **Actions → release** (or push a `v*` tag) to move it to an already-built commit; pick an older commit to roll back. See [Optidigi/infra](https://github.com/Optidigi/infra) "Release channels".

Deployment config (hostname, data path, secrets) lives in the Optidigi infra repo, not here; the database is in
`/data` inside the container. `ecosystem.config.js` is from the old pm2 setup and is not used.
