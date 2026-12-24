# System Atlas

[![CI](https://github.com/Imanalinov/system-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/Imanalinov/system-atlas/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Living diagrams for technical docs.** Draw a payment flow once, embed it in your
documentation with an iframe, and keep editing it in one place. Readers always see the
saved version, so nobody exports and re-uploads a PNG again.

![A System Atlas diagram embedded in a documentation page](docs/images/embed.png)

## Try it in one command

You need Docker with Compose and nothing else.

```bash
make demo
```

No `make`? Run `docker compose -f docker-compose.demo.yml up -d --build`.

Open <http://localhost:8088> and sign in. Every account uses the password `Atlas123!`.

| Account | Role | What to look at |
|---|---|---|
| `demo-owner@atlas.local` | OWNER | The editor, publishing, project access settings |
| `demo-member@atlas.local` | MEMBER | Edits diagrams, sees the restricted project through a group |
| `demo-viewer@atlas.local` | VIEWER | Read-only editor, the restricted project is not visible |

The embedded view works without signing in:
[public payment flow](http://localhost:8088/p/demo-card-payment-flow-00000000000000000000).

`make demo-stop` stops the demo and keeps your changes. `make demo-reset` deletes them.
The demo listens on your computer only and is not meant for hosting: its passwords are public.
Use the accounts above, because the demo does not send confirmation emails.

## What it does

**Explain a process step by step.** Connections can become numbered steps with branches,
and the editor plays them back while dimming everything else.

![Playing a payment flow step by step](docs/images/flow.png)

**Publish on purpose.** A diagram stays private until you publish it. You get a public link
and an iframe snippet, and you can rotate the link or unpublish at any time.

![Publishing dialog with a public link and embed code](docs/images/publish.png)

**Control who sees what.** Workspace roles define what people can do. Project access,
direct or through groups, defines what they can open.

![Project access settings](docs/images/access.png)

Also included: a payment flow template, block presets with custom fields, frames with lanes,
sticky notes, layers, undo and redo, autosave, light and dark themes, English and Russian.

## How it is built

```mermaid
flowchart LR
  subgraph web["apps/frontend · React"]
    app["app<br/>composition root"]
    fcore["modules/core<br/>workspaces, access"]
    fdiagrams["directions/diagrams<br/>editor, canvas, public viewer"]
    app --> fcore
    app --> fdiagrams
  end
  subgraph api["apps/backend · NestJS"]
    auth["auth"]
    core["core<br/>users, workspaces, projects"]
    diagrams["directions/diagrams<br/>diagrams, presets, publishing"]
    auth --> core
    diagrams --> core
  end
  web -- "REST, types generated from OpenAPI" --> api
  api --> db[("PostgreSQL<br/>schemas: core, diagrams")]
```

A modular monolith in a pnpm monorepo. Each product area is a separate "direction" that
plugs into a shared core, and ESLint rejects imports that cross those boundaries on the
frontend. `diagrams` is the only finished direction. `system-map` is a small probe that
keeps the boundaries honest, and the rest are placeholders.

| Layer | Stack |
|---|---|
| Frontend | React 19, TypeScript, Vite, React Flow, Zustand, TanStack Query, Tailwind CSS |
| Backend | NestJS 11, Prisma 7, PostgreSQL 16, Pino |
| Quality | Vitest, Jest, Playwright, ESLint, GitHub Actions |

### Decisions worth a look

- **Two tabs never overwrite each other.** Every save carries the version it was based on;
  a stale one gets `409` and the editor offers a way out instead of losing work.
  [diagrams.repository.ts](apps/backend/src/directions/diagrams/core/diagrams.repository.ts)
- **Refresh tokens rotate, and reuse revokes the session family.** Browser tabs share one
  cookie, so refreshes are serialized with Web Locks.
  [refresh-sessions](apps/backend/src/core/refresh-sessions),
  [http.ts](apps/frontend/src/shared/api/http.ts)
- **Permissions have one source of truth.** Services ask for a named action, never for a
  list of roles. A resource you cannot see answers `404`, not `403`.
  [workspace-access.service.ts](apps/backend/src/core/workspaces/workspace-access.service.ts)
- **The API contract cannot drift.** OpenAPI is generated from the backend, frontend types
  are generated from OpenAPI, and CI fails when either is out of date.
  [openapi.json](apps/backend/openapi/openapi.json)
- **The audit log is append-only in the database**, enforced by a trigger rather than by
  convention.
  [migration.sql](apps/backend/prisma/migrations/20260726090000_security_audit_append_only/migration.sql)

## Development

### With Docker and hot reload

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

### Without Docker for the apps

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

### Checks

```bash
pnpm lint
pnpm test
pnpm build
pnpm contracts:check
```

`pnpm contracts:generate` updates the API contract after a backend change.

### Tests with a real database

Database and browser tests need an empty database whose name ends with `_test`:

```bash
docker compose exec postgres createdb -U system_atlas atlas_test
export TEST_DATABASE_URL=postgresql://system_atlas:system_atlas@localhost:5432/atlas_test
DATABASE_URL=$TEST_DATABASE_URL pnpm --filter system-atlas-backend exec prisma migrate deploy
pnpm --filter system-atlas-backend test:db
```

### E2E

Playwright starts the built backend and frontend and walks through the main scenario:
register, draw, publish, embed, update, unpublish. It uses the migrated `TEST_DATABASE_URL`
from the previous section.

```bash
pnpm --filter system-atlas-frontend exec playwright install chromium
pnpm test:e2e
```

Set `E2E_BROWSER_CHANNEL=chrome` to use the installed Google Chrome and skip the first command.

## Project status

The editor, publishing and access control work end to end. There is no hosted version yet.
What is left before production, such as real email delivery, backups and monitoring, is
tracked in the [launch plan](docs/Направления/diagrams/launch-plan.md).

Design notes and decisions live in [docs](docs/README.md) and are written in Russian.
[AGENTS.md](AGENTS.md) holds the rules that AI coding agents follow in this repository.

## License

[MIT](LICENSE)
