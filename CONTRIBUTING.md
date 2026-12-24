# Development guide

How to run, check and test System Atlas on your machine. To just look at the product, use
`make demo` from the [README](README.md#try-it-in-one-command).

## With Docker and hot reload

Add the local hosts once:

```bash
echo "127.0.0.1 app.atlas.loc api.atlas.loc" | sudo tee -a /etc/hosts
```

Start the stack. The first run creates `apps/backend/.env` from the example:

```bash
make up
```

- App: <http://app.atlas.loc>
- API docs: <http://api.atlas.loc/api/docs>

Ports 80 and 5432 must be free. To move PostgreSQL, run `POSTGRES_PORT=5433 make up`.

Email delivery is off by default, so a new account gets its confirmation code in the API
response: look for `verificationCode` in the browser's Network tab. The ready-made accounts
below skip this step.

`make migrate-local-access` adds a workspace for checking roles by hand:
`owner@atlas.local`, `admin@atlas.local`, `member@atlas.local`, `viewer@atlas.local` and
`outsider@atlas.local`, all with the password `Atlas123!`. Each run recreates that workspace.

## Without Docker for the apps

You need Node.js 24 and a PostgreSQL server. This uses the one from Compose:

```bash
corepack enable
pnpm install
cp apps/backend/.env.example apps/backend/.env
docker compose up -d postgres
export DATABASE_URL=postgresql://system_atlas:system_atlas@localhost:5432/system_atlas
pnpm --filter system-atlas-backend exec prisma migrate deploy
```

Then start the two apps in separate terminals. The backend needs the same `DATABASE_URL`:

```bash
pnpm dev:backend
```

```bash
pnpm dev:frontend
```

The app opens at <http://localhost:5173>.

## Checks

```bash
pnpm lint
pnpm test
pnpm build
pnpm contracts:check
```

`pnpm contracts:generate` updates the API contract after a backend change.

## Tests with a real database

Database and browser tests need an empty database whose name ends with `_test`:

```bash
docker compose exec postgres createdb -U system_atlas atlas_test
export TEST_DATABASE_URL=postgresql://system_atlas:system_atlas@localhost:5432/atlas_test
DATABASE_URL=$TEST_DATABASE_URL pnpm --filter system-atlas-backend exec prisma migrate deploy
pnpm --filter system-atlas-backend test:db
```

## E2E

Playwright starts the built backend and frontend and walks through the main scenario:
register, draw, publish, embed, update, unpublish. It uses the migrated `TEST_DATABASE_URL`
from the previous section.

```bash
pnpm --filter system-atlas-frontend exec playwright install chromium
pnpm test:e2e
```

Set `E2E_BROWSER_CHANNEL=chrome` to use the installed Google Chrome and skip the first command.
