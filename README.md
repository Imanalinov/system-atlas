<div align="center">

<img src="docs/images/logo.svg" width="88" alt="">

# System Atlas

**Living diagrams for technical docs**

Draw a payment flow once, embed it in your documentation, and keep editing it in one place.<br>
Readers always see the saved version. No more exporting and re-uploading PNGs.

[![CI](https://github.com/Imanalinov/system-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/Imanalinov/system-atlas/actions/workflows/ci.yml)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![NestJS 11](https://img.shields.io/badge/NestJS-11-e0234e?logo=nestjs&logoColor=white)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169e1?logo=postgresql&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f)](LICENSE)

[Try it](#try-it-in-one-command) · [Features](#what-it-does) · [Architecture](#how-it-is-built) · [Engineering decisions](#decisions-worth-a-look) · [Development](CONTRIBUTING.md)

<img src="docs/images/flow.gif" width="100%" alt="Playing a card payment flow step by step, choosing the 3DS branch on the way">

<sub>A real recording: the editor plays a card payment and asks which branch to follow.</sub>

</div>

## Why

A payment integration is a conversation between several systems, and docs usually explain it
with a screenshot. The screenshot goes stale, the source file gets lost, and the reader has
to guess the order of events.

System Atlas treats that diagram as a living part of the docs: structured, private until you
publish it, and current on every page that embeds it.

## Try it in one command

You need Docker with Compose and nothing else.

```bash
make demo
```

Then open <http://localhost:8088>. Every account uses the password `Atlas123!`.

| Account | Role | What to look at |
|---|---|---|
| `demo-owner@atlas.local` | OWNER | The editor, publishing, project access settings |
| `demo-member@atlas.local` | MEMBER | Edits diagrams, sees the restricted project through a group |
| `demo-viewer@atlas.local` | VIEWER | Read-only editor, the restricted project is not visible |

The [public payment flow](http://localhost:8088/p/demo-card-payment-flow-00000000000000000000)
opens without signing in.

<details>
<summary>No <code>make</code>, stopping, resetting</summary>

- Without `make`: `docker compose -f docker-compose.demo.yml up -d --build`
- `make demo-stop` stops the demo and keeps your changes, `make demo-reset` deletes them.
- The demo listens on your computer only and is not meant for hosting: its passwords are
  public. It does not send confirmation emails, so use the accounts above.

</details>

## What it does

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/images/embed.png" alt="A diagram embedded in a documentation page">
<h3>Embed anywhere</h3>
One iframe in your docs. Save the diagram, and every page that embeds it shows the new
version the next time it loads.
</td>
<td width="50%" valign="top">
<img src="docs/images/publish.png" alt="Publishing dialog with a public link and embed code">
<h3>Publish on purpose</h3>
Diagrams are private by default. Publish to get a link, rotate it, or take it down at any
time.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/images/access.png" alt="Project access settings">
<h3>Control who sees what</h3>
Roles decide what people can do. Project access, direct or through groups, decides what they
can open.
</td>
<td width="50%" valign="top">
<img src="docs/images/editor.png" alt="The diagram editor with block properties">
<h3>Edit without ceremony</h3>
Templates, block presets with custom fields, frames with lanes, sticky notes, layers, undo
and autosave.
</td>
</tr>
</table>

Light and dark themes, English and Russian.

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

## Decisions worth a look

| Problem | What the code does | Where |
|---|---|---|
| Two tabs edit the same diagram | Every save carries the version it was based on. A stale one gets `409`, and the editor offers a way out instead of losing work | [diagrams.repository.ts](apps/backend/src/directions/diagrams/core/diagrams.repository.ts) |
| A refresh token leaks | Tokens rotate on every use, and reuse revokes the whole session family. Browser tabs share one cookie, so refreshes are serialized with Web Locks | [refresh-sessions](apps/backend/src/core/refresh-sessions), [http.ts](apps/frontend/src/shared/api/http.ts) |
| Permission checks drift apart | Services ask for a named action, never for a list of roles. A resource you cannot see answers `404`, not `403` | [workspace-access.service.ts](apps/backend/src/core/workspaces/workspace-access.service.ts) |
| Frontend and backend disagree | OpenAPI is generated from the backend, frontend types from OpenAPI, and CI fails when either is out of date | [openapi.json](apps/backend/openapi/openapi.json) |
| Someone edits the audit log | It is append-only in the database, enforced by a trigger rather than by convention | [migration.sql](apps/backend/prisma/migrations/20260726090000_security_audit_append_only/migration.sql) |

## How it is tested

More than 400 automated tests run on every push:

- **Unit tests** cover the editor logic, permissions and backend business rules.
- **Database tests** start the API against a real PostgreSQL with the full migration chain.
- **Browser tests** walk the whole story: register, draw, publish, embed in another site,
  update, unpublish. They also cover the conflict between two tabs.
- **The demo** is built from scratch and opened, so the command above keeps working.

The [development guide](CONTRIBUTING.md) explains how to run all of this locally.

## Project status

The editor, publishing and access control work end to end. There is no hosted version yet.
What is left before production, such as real email delivery, backups and monitoring, is
tracked in the [launch plan](docs/Направления/diagrams/launch-plan.md).

Design notes and decisions live in [docs](docs/README.md) and are written in Russian.
[AGENTS.md](AGENTS.md) holds the rules that AI coding agents follow in this repository.

## License

[MIT](LICENSE)
