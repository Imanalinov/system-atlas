<!-- Описывает backend-архитектуру, контракты доступа и ограничения направления diagrams. -->

# diagrams / backend

Связанные документы: [обзор](README.md), [бизнес-решения](business.md), [frontend](frontend.md).

## Границы и архитектура

- Backend — модульный монолит на NestJS, REST и Prisma; базовая цепочка — `controller → service → repository`.
- Общий `core` владеет users, workspaces, memberships, invitations, permissions и контейнером `Project`.
- `directions/diagrams` владеет diagram core, block presets, patterns и publishing. `DiagramsModule` является composition root направления.
- Direction modules не импортируют реализации друг друга. `Project.type` и общие контракты связывают `core` с направлением.
- Diagram API обслуживает только `Project.type = DIAGRAM`; несовместимый или недоступный ресурс возвращает `404`.
- Prisma-модели разделены по доменам, PostgreSQL schemas — `core` и `diagrams`.
- Разные PostgreSQL schemas задают логическую границу, но не означают отдельные databases или services: модули сохраняют foreign keys, каскады и общие транзакции. Полное архитектурное решение описано в [обзоре](README.md#архитектурное-решение-core-и-diagrams).

## API contract и конфигурация

- OpenAPI — главный REST-контракт. Runtime schema и offline generation используют одну конфигурацию; `pnpm contracts:check` должен обнаруживать устаревшие backend/frontend артефакты.
- Имена и подписи (workspace, project, group, diagram, node, preset, пользователь) обрезаются по краям до проверки длины: строка из одних пробелов отклоняется `400`.
- Swagger UI и JSON-контракт (`/api/docs`) доступны только вне production; контракт хранится в `apps/backend/openapi/openapi.json`.
- Nullable-поля DTO объявляют `type` явно: строгий TypeScript не передаёт тип `T | null` в OpenAPI через metadata.
- Все route UUID валидируются как UUIDv7 до ORM.
- Request body ограничен `2 MiB`; credentialed CORS принимает только явный список полных origins.
- Конфигурация читается через `@nestjs/config` и валидируется при старте. Прямое чтение `process.env` внутри Nest-модулей запрещено.
- `GET /health` — liveness, `GET /health/ready` проверяет PostgreSQL и возвращает `503` при недоступности.
- Списочные endpoints пока не пагинируются. Добавление пагинации является breaking change и должно обновляться вместе с frontend.

## Матрица прав workspace

Единственный источник истины — `WORKSPACE_ACTIONS` в backend. Сервисы проверяют именованное действие, а не повторяют списки ролей.

| Действие | OWNER | ADMIN | MEMBER | VIEWER |
|---|---:|---:|---:|---:|
| Читать доступные workspace/projects/diagrams | ✅ | ✅ | ✅ | ✅ |
| Переименовать workspace | ✅ | ✅ | — | — |
| Удалить workspace | ✅ | — | — | — |
| Управлять members/invitations/groups/access | ✅ | ✅ | — | — |
| Создавать/изменять/удалять project | ✅ | ✅ | — | — |
| Создавать/редактировать diagrams и presets | ✅ | ✅ | ✅ | — |

Не-участник и пользователь без project access получают `404`; участник без права на действие — `403`. `OWNER` и `ADMIN` всегда видят проекты workspace. Для остальных доступ определяется workspace default, project override, direct grants и groups; grant не повышает роль.

Security contract tests должны покрывать все роли, membership/project boundaries и guards каждого resource controller. Единственный публичный resource endpoint — allowlisted read диаграммы по случайному public id.

## Workspaces, projects и invitations

- Workspace ownership задаётся только ролью `OWNER` в `WorkspaceMember`; отдельного `ownerId` нет.
- Удалить последний workspace пользователя нельзя. Передача ownership остаётся future flow.
- Project является контейнером направления и принадлежит workspace.
- Имя группы уникально в пределах workspace. Повтор при создании или переименовании возвращает `409`; решает уникальный индекс базы, а не предварительная проверка.
- Invite tokens хранятся только как hash и имеют формат `invitationId.secret`. Accept требует authenticated user с совпадающим email.
- Повторный invite атомарно заменяет предыдущий pending invite того же email; pending invite можно отозвать.
- Plaintext verification/reset code возвращается в ответе только при `EMAIL_DELIVERY_MODE=disabled`. Этот режим допустим для локальной разработки: с `NODE_ENV=production` backend не стартует без `EMAIL_DELIVERY_MODE=smtp`. `NODE_ENV` обязателен и не имеет значения по умолчанию: иначе забытая переменная на сервере включила бы локальный режим.
- `confirm-email` завершает только регистрацию. Для уже подтверждённого account он отвечает той же ошибкой, что и на неверный код, и никогда не создаёт сессию: вход подтверждённого пользователя идёт через пароль.
- Invitation API пока возвращает `inviteToken` создателю приглашения. Перед production нужно подключить доставку приглашений и убрать token из JSON-ответа.

## Diagrams

- `Diagram` принадлежит `Project`; nodes, edges и canvas layout хранятся отдельно, а не одним JSON blob.
- `PUT /diagrams/:id` полностью заменяет content в одной транзакции и требует `expectedUpdatedAt`. Несовпадение возвращает `409` без частичной записи.
- `Diagram.updatedAt` — версия контента, а не время любой записи. Его двигают только замена content и rename; publish, unpublish, смена public id, настройки публикации и счётчик просмотров его не меняют, поэтому не вызывают конфликт сохранения. Новая запись, меняющая контент, обязана задать `updatedAt` явно.
- Node/edge ids генерируются клиентом и сохраняются стабильно. Дубликаты, edges на отсутствующие nodes и id, занятые другой диаграммой, отклоняются `400`: `409` на этом endpoint означает только конфликт версии.
- Лимит одной диаграммы — 500 nodes и 1000 edges; save ограничен 60 запросами в минуту на IP.
- Rename использует лёгкий `PATCH`, delete каскадно удаляет content. Любое изменение диаграммы обновляет `Project.updatedAt` как время последней активности.
- `DiagramNode.presetId` ссылается на preset, а denormalized `type` сохраняет identity при удалении preset.
- Гибкие visual/editor свойства хранятся в `metadata`: node fields, размеры и тип элемента; edge label position, handles, markers, style, color, waypoints и progressive-flow data. Flow-развилка хранит человекочитаемый вопрос и allowlisted переходы на стабильные edge ids; исполняемых выражений в metadata нет. Backend сохраняет JSON прозрачно, а канонические значения, проверку ссылок и дефолты определяет frontend mapper.
- Preview — вспомогательный PNG до `400 × 300` и `512 KiB`; отсутствие preview не блокирует сохранение. Frontend снимает preview после успешного save и отправляет его со следующим сохранением, поэтому обложка проекта может отставать от content на одну revision.

## Block presets и patterns

- System presets/categories глобальны и read-only; workspace variants ограничены workspace.
- Preset хранит identity и field schema. Все node field values необязательны, но заполненные значения валидируются по типу.
- Удаление workspace preset не удаляет nodes: `presetId` становится `null`, denormalized данные остаются.
- Каталог, избранное и проверка значений полей разделены: `BlockPresetsService`, `BlockPresetFavoritesService` и `BlockPresetFieldsValidator`. Наружу модуль отдаёт только валидатор, его использует сохранение диаграммы.
- Favorites принадлежат user и синхронизируются между устройствами.
- Patterns — versioned read-only data, возвращающие payload nodes/edges без записи в БД. Клиент вставляет независимую копию.

## Auth и безопасность

- Сценарии auth разделены по сервисам: `AuthService` — вход и сессия, `RegistrationService` — регистрация и подтверждение email, `PasswordResetService` — сброс пароля. Выпуск токенов и отправка кодов вынесены в общие `AuthTokensService` и `VerificationCodeSenderService`.
- Access JWT короткоживущий; refresh token хранится только в `httpOnly` cookie и ротируется атомарно. Replay отзывает token family.
- Verification/reset codes и tokens хранятся в hash-виде, имеют TTL и погашаются атомарно. Password reset отзывает активные sessions.
- Auth-ответы нейтральны к существованию account; login с неизвестным email тоже выполняет bcrypt-сравнение, поэтому не отличается по времени. Для запросов reset и resend одинаковое время ответа пока не гарантируется. Пароли ограничены по длине до bcrypt.
- Rate limits применяются к login, registration, verification, reset, public reads и diagram saves.
- `PublicUser` и public diagram response строятся явным allowlist, а не исключением отдельных приватных полей.
- Public route не использует auth session. Unpublish немедленно закрывает доступ; rotation инвалидирует старую ссылку.
- Production deployment должен проверить cookie `SameSite`/`Secure` для реальных frontend/backend domains и явно задать число доверенных proxy hops; backend нельзя выставлять напрямую в интернет при доверии forwarded IP headers.
- CSP, security headers, XSS/IDOR и dependency audit являются обязательными launch-проверками.

## Публикация и аналитика

- Диаграмма приватна по умолчанию. Publish создаёт случайный public id; public read доступен только для `PUBLISHED`.
- Public response содержит canvas data и разрешённые display settings, но не workspace/project metadata, internal ids, roles или editor-only state.
- View analytics агрегированы: `viewCount` и `lastViewedAt`, без IP, user agent или fingerprint. Author preview не учитывается.
- Список опубликованных диаграмм workspace соблюдает membership и project access; менять публикацию может только роль с `editDiagrams`.

## Эксплуатация

- `nestjs-pino` пишет структурированные логи с request id, status, latency и user id; headers, bodies, tokens и passwords не логируются.
- Append-only audit log фиксирует security-sensitive действия и не имеет update/delete API. Запись критичного audit event входит в ту же транзакцию, что и доменное изменение.
- Production должна использовать миграции, backups с проверенным восстановлением, централизованные logs/errors, monitoring, graceful shutdown и rollback procedure.
- Production-образ backend запускается от пользователя `node`, файлы приложения доступны ему только на чтение.
- `src/app.setup.ts` — единая HTTP-настройка (proxy, CORS, parsers, validation, prefix) для production и тестов с базой.
- `pnpm --filter system-atlas-backend test:db` поднимает приложение с настоящей PostgreSQL из `TEST_DATABASE_URL`. Имя базы обязано заканчиваться на `_test`, миграции применяются заранее. Каждый сценарий создаёт свои данные через API, сидеры не нужны. Ограничения базы, optimistic lock и границы доступа проверяются здесь, а не только моками.
- `docker-compose.demo.yml` поднимает demo на `localhost:8088`: собранные приложения за одним Caddy, отдельная база и workspace «Acme Payments» с тремя ролями. Данные создаются один раз и переживают перезапуск. Demo принимает соединения только с этого компьютера: пароли известны, отправка писем выключена.
- Локальные данные с известным паролем (`prisma/local-data-migrations`) запускаются только при `NODE_ENV=development`, явном `LOCAL_DATA_MIGRATION` и локальном адресе базы. Общая проверка — `local-database.ts`.
- Текущие незавершённые production gates перечислены в [launch-plan.md](launch-plan.md).
