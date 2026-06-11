<!-- Описывает правила репозитория и рабочие заметки для backend agents. -->

# Backend Agent Notes

This repository is the backend-only MVP for System Atlas.

## Boundaries

- Do not add frontend code here.
- Keep the backend as a modular monolith.
- Use REST, not GraphQL.
- Keep guest mode available; registration is not required in the MVP.
- Store diagrams, nodes, edges, and canvas layout separately.
- Do not collapse nodes and edges into a single JSON blob on `diagrams`.

## AI Workflow Rules

- Если задача изменяет файлы, сначала писать короткий план в чате и ждать подтверждения пользователя, только потом выполнять изменения.
- Перед продуктовыми, архитектурными или бизнес-решениями ждать подтверждения пользователя.
- Если есть сомнение, сначала обсудить его в чате, а не молча фиксировать решение в документации или коде.
- Когда пользователь описывает логику работы приложения, фиксировать её в документации под соответствующим модулем или feature; если место неочевидно, сначала спросить, куда записать.
- В каждый план изменений добавлять этап проверки, нужно ли обновить документацию после изменения кода, архитектуры или бизнес-логики.
- После изменений кратко объяснять, что было изменено и где.
- После внесения изменений предлагать короткий git commit message.
- Тип коммита писать на английском, а описание на русском, например `docs: добавить правила ведения backend изменений`.
- Если формат файла поддерживает комментарии, добавлять сверху ответственность файла на русском, например `// Отвечает за обработку HTTP-запросов диаграмм.`

## Collaboration Role

- Codex acts as a team lead and technical lead for backend work.
- Codex proposes architecture, implementation order, API contracts, security considerations, and trade-offs before code is written.
- Codex explains why a recommended approach is better for the MVP and repository boundaries.
- The user writes the production code unless they explicitly ask Codex to implement it.
- Codex reviews user-written code, highlights risks, missing tests, architectural drift, and suggests concise fixes.

## Architecture

Follow `controller -> service -> repository`.

Current modules:

- `auth`
- `core`
- `users`
- `email-verification-codes`
- `workspaces`
- `projects`
- `diagrams`
- `templates`
- `publishing`
- `embeds`
- `guests`

Publishing and embed routes are currently thin flows inside the diagrams controller/service to keep the MVP small.

## API Contract

- Use OpenAPI/Swagger as the main REST API contract for frontend integration.
- Swagger UI is available at `GET /api/docs`.
- The generated OpenAPI JSON is available at `GET /api/docs-json`.
- Keep request and response DTOs annotated for Swagger when adding or changing REST endpoints.
- Refresh tokens remain in the `httpOnly` `refreshToken` cookie; do not expose them in Swagger response examples as JSON fields.

## Workspaces and Projects

- `Workspace` is the ownership and access container for collaboration.
- `WorkspaceMember` stores the user's role inside a workspace.
- Workspace roles are `OWNER`, `ADMIN`, `MEMBER`, and `VIEWER`.
- `OWNER` and `ADMIN` can create projects.
- `OWNER`, `ADMIN`, and `MEMBER` can create diagrams.
- `VIEWER` can read accessible workspace/project/diagram data but cannot create projects or diagrams.
- `Project` belongs to a workspace and is the parent container for diagrams.
- Stage 1 API:
  - `POST /workspaces`
  - `GET /workspaces`
  - `GET /workspaces/:workspaceId`
  - `POST /workspaces/:workspaceId/projects`
  - `GET /workspaces/:workspaceId/projects`
  - `GET /projects/:projectId`
- A user can create and read projects only inside workspaces where they are a member.
- If a user is not a workspace member, return `404` instead of exposing whether the workspace or project exists.
- If a workspace member has an insufficient role for a write action, return `403`.
- Workspace invitations are planned for later and should use hashed invite tokens, similar to email verification codes.

## Workspace Invitations

- `OWNER` and `ADMIN` can create and list pending workspace invitations.
- Users cannot be invited as `OWNER`; ownership transfer is a separate future flow.
- Store only `tokenHash` for workspace invitations.
- Temporary MVP behavior: until `email-sender` is implemented, invitation creation may return plaintext `inviteToken` in JSON for frontend development.
- Accepting an invitation requires an authenticated user whose email matches the invitation email.
- `POST /workspace-invitations/accept` creates `WorkspaceMember` with the invited role and marks the invitation as accepted.

## Diagrams

- `Diagram` belongs to a `Project`.
- Diagram access is checked through `diagram -> project -> workspace -> WorkspaceMember`.
- If a user is not a workspace member for the diagram's project, return `404`.
- Stage 2 diagram API:
  - `POST /projects/:projectId/diagrams`
  - `GET /projects/:projectId/diagrams`
  - `GET /diagrams/:diagramId`
- Store diagram nodes in `DiagramNode`, edges in `DiagramEdge`, and canvas layout in `DiagramCanvasLayout`.
- Do not store nodes, edges, or canvas layout as a single JSON blob on `Diagram`.

## Core Module

- `CoreModule` groups reusable backend services for feature modules.
- Keep `users`, `email-verification-codes`, `refresh-sessions`, and future `email-sender` in or behind `CoreModule`.
- `AuthModule` should use these shared capabilities through `CoreModule`.
- Do not put product feature modules like diagrams, publishing, embeds, or templates into `CoreModule`.

## Current Auth Flow

- Registration creates the user in the database immediately when validation and business checks pass.
- New users start with `isEmailVerified = false`.
- Successful registration creates a personal workspace named `{name}'s Workspace` and adds the user as `OWNER`.
- After creating the user, backend creates an `ACCOUNT_CREATION` email verification code and sends the code to the user's email.
- Temporary MVP behavior: until `email-sender` is implemented, responses that create verification codes may include plaintext `verificationCode` in JSON for frontend development.
- The frontend shows a code confirmation form after registration.
- The `POST /auth/confirm-email` endpoint verifies the `ACCOUNT_CREATION` code and marks `isEmailVerified = true`.
- If a user logs in before email verification is complete, backend returns `email_verification_required`, creates a new `ACCOUNT_CREATION` code, and does not issue `accessToken` or `refreshToken`; the frontend should show the code confirmation form.
- If an unverified user tries to register again with the same email, backend should return the same neutral verification response without creating a new confirmation code.
- The `POST /auth/resend-confirmation-code` endpoint explicitly reissues an `ACCOUNT_CREATION` code for an unverified user and returns the same neutral verification response for missing, verified, and unverified emails.
- The `GET /auth/me` endpoint updates `lastSignedInAt` and returns the public user.
- Password reset uses the same email verification code infrastructure with `PASSWORD_RESET`.
- The `POST /auth/request-password-reset` endpoint accepts email, creates a short-lived `PASSWORD_RESET` code when the account exists, and always returns a neutral response.
- The `POST /auth/reset-password` endpoint verifies the `PASSWORD_RESET` code, updates the password, revokes all user refresh sessions, does not issue auth tokens, and does not mark `isEmailVerified = true`.
- Refresh sessions are a separate reusable module, exposed through `CoreModule` and used by `AuthModule`.
- Login for verified users, email confirmation, and refresh responses issue an `accessToken` in JSON and store the refresh token in an `httpOnly` cookie.
- Refresh tokens use the `sessionId.secret` format; the database stores only a hash of the secret and frontend JavaScript must not read the refresh token.
- The `POST /auth/refresh` endpoint reads the refresh token from the cookie, rotates refresh sessions, revokes the old session, and sets a new refresh cookie.
- The `POST /auth/logout` endpoint reads the refresh token from the cookie, revokes the provided refresh session, and clears the refresh cookie.

## Auth Response Contracts

- `verification_sent`: `{ status: 'verification_sent', message: string, verificationCode?: { code: string, expiresAt: Date } }`.
- `email_verification_required`: `{ status: 'email_verification_required', message: string, user: PublicUser, verificationCode?: { code: string, expiresAt: Date } }`.
- Auth success response: `{ accessToken: string, refreshTokenExpiresAt: Date, user: PublicUser }`; refresh token is stored only in the `httpOnly` cookie and is not exposed in JSON.
- `password_reset_code_sent`: `{ status: 'password_reset_code_sent', message: string, verificationCode?: { code: string, expiresAt: Date } }`.
- `password_reset_completed`: `{ status: 'password_reset_completed', message: string }`.

## Production Auth Cleanup

- Remove plaintext `verificationCode` from all auth JSON responses before production.
- Implement `email-sender` in `CoreModule` and send `ACCOUNT_CREATION` and `PASSWORD_RESET` codes by email instead of returning them in API responses.
- Keep storing only hashed verification codes in PostgreSQL.
- After removing plaintext codes, keep neutral responses unchanged so auth endpoints do not reveal whether an email exists.

## Auth Feature Backlog

- Create Prisma migrations for auth schema changes, including `isEmailVerified`, `EmailVerificationCode`, and `RefreshSession`.
- Add a dedicated cron cleanup module/service for expired `EmailVerificationCode` and expired `RefreshSession` records.
- Add e2e/controller tests for auth HTTP behavior: cookies, refresh, logout, validation pipe, and rate limit smoke checks.
- Configure CORS with `credentials: true` when frontend runs on a different origin.
- Verify production cookie settings for the real frontend/backend domains; cross-site deployments may require `sameSite: 'none'` and `secure: true`.
- Implement `email-sender` before production and remove plaintext verification codes from JSON responses.
- Recommended order: migrations, cron cleanup, e2e tests, CORS/cookie config, then email sender and production cleanup.

## Auth Security

- Apply rate limiting to auth endpoints that create codes, verify codes, check credentials, rotate tokens, or revoke sessions.
- Keep stricter limits on `register`, `login`, `confirm-email`, `resend-confirmation-code`, `request-password-reset`, and `reset-password` than the default global API limit.
- Keep moderate limits on `refresh` and `logout` to protect token/session endpoints without breaking normal client retries.
- When backend runs behind one trusted proxy, enable Express `trust proxy` so rate limiting uses the real client IP from proxy headers.
- Do not expose backend directly to the internet while trusting forwarded IP headers; the proxy must be the public entrypoint.

## Cron Tasks

- Document every agreed scheduled backend task in this section before implementing it.
- Keep scheduled task orchestration in a dedicated cron service/module instead of placing cron logic inside feature modules.
- The future cron service should call existing core services or repositories for cleanup work and should not contain registration, login, or product business logic.
- Planned: clean expired `EmailVerificationCode` records.
- Planned: clean expired `RefreshSession` records.
