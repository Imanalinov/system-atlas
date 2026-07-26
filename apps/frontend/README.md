<!-- Отвечает за инструкции запуска frontend-проекта System Atlas. -->

# System Atlas Frontend

Frontend MVP for authenticated workspace/project/diagram collaboration in System Atlas.

## Stack

- React + TypeScript
- Vite
- React Flow
- REST API through `VITE_API_BASE_URL` with `/api/v1` prefix

## Run

```bash
npm install
npm run dev
```

Open the URL printed by Vite.

## Environment

The project has two shared environments:

- `env/local/.env` - local development, used by `npm run dev` and `npm run dev:local`.
- `env/production/.env` - production build, used by `npm run build` and `npm run build:prod`.

For local personal overrides, create `env/local/.env.local` and point it to the backend:

```bash
VITE_API_BASE_URL=http://localhost:8080
```

The frontend calls `${VITE_API_BASE_URL}/api/v1`. If `VITE_API_BASE_URL` already ends with `/api/v1`, the app will not duplicate the prefix.
In production, an empty `VITE_API_BASE_URL` uses same-origin API requests to `/api/v1`.

The frontend never connects to PostgreSQL directly. It calls the external backend REST API only.

## App Flow

- `/login` - login with access token response.
- `/register` - register; backend creates a personal workspace automatically.
- `/confirm-email` - confirm email by code.
- `/workspaces/:workspaceId/projects` - workspace switcher and projects list.
- `/projects/:projectId/diagrams` - diagram pages list inside a project.
- `/diagrams/:diagramId` - read-only diagram canvas rendered from backend layout, nodes, and edges.
- `/workspaces/:workspaceId/settings/invitations` - invitations for OWNER/ADMIN.
- `/invitations/accept` - accept workspace invitation token.

Legacy MVP routes `/editor`, `/editor/:diagramId`, and `/d/:publicId` are still present for the old public iframe prototype.

## Diagram Canvas

The workspace/project flow uses `/diagrams/:diagramId` as the main diagram canvas screen.

The canvas loads `GET /api/v1/diagrams/:diagramId` and renders the backend `DiagramDetailResponseDto`:

- `layout` controls the initial viewport when present.
- `nodes` are rendered as read-only React Flow nodes from backend `positionX` and `positionY`.
- `edges` are rendered as read-only React Flow edges from backend `sourceNodeId` and `targetNodeId`.

The canvas is read-only until the backend exposes mutation endpoints for diagram layout, nodes, and edges. Legacy routes `/editor`, `/editor/:diagramId`, and `/d/:publicId` stay isolated from the new workspace/project canvas flow.

## Auth

Backend returns `accessToken` in JSON. Frontend keeps it only in the current
tab memory and sends:

```http
Authorization: Bearer <accessToken>
```

Refresh token is stored only in an `httpOnly` cookie. Frontend calls
`POST /auth/refresh` with credentials, restores a short-lived access token after
page reload and never reads the refresh token. On startup, the frontend removes
the legacy `system-atlas:access-token` value from `localStorage`; tokens must not
be written back to browser storage.

## Expected Backend API

All paths are under `/api/v1`.

The actual backend contract must be checked against the running OpenAPI documentation before changing requests, response parsing, DTOs, or API-related UI behavior:

- Swagger UI: `http://localhost:8000/api/docs`
- OpenAPI JSON: `http://localhost:8000/api/docs-json`

```http
POST /auth/register
POST /auth/login
POST /auth/confirm-email
POST /auth/resend-confirmation-code
POST /auth/refresh
POST /auth/logout
GET /auth/me

POST /workspaces
GET /workspaces
GET /workspaces/:workspaceId

POST /workspaces/:workspaceId/projects
GET /workspaces/:workspaceId/projects
GET /projects/:projectId

POST /projects/:projectId/diagrams
GET /projects/:projectId/diagrams
GET /diagrams/:diagramId

POST /workspaces/:workspaceId/invitations
GET /workspaces/:workspaceId/invitations
POST /workspace-invitations/accept
```

Workspace roles:

- `OWNER` / `ADMIN`: create projects, create diagrams, manage invitations.
- `MEMBER`: read and create diagrams.
- `VIEWER`: read only.

Frontend role checks are UX-only. Backend remains the source of truth for permissions.
