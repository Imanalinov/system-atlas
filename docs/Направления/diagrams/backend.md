<!-- Описывает backend-решения направления diagrams. -->

# diagrams / backend

Коротко о ситуации: этот документ хранит backend-память направления `diagrams`. Если backend-решение относится к другому направлению, его нужно фиксировать в папке этого направления.

Связанные файлы:

- [../../../AGENTS.md](../../../AGENTS.md) - общие правила AI в монорепозитории.
- [README.md](README.md) - обзор направления.
- [business.md](business.md) - бизнесовые и продуктовые решения направления.
- [frontend.md](frontend.md) - frontend-решения направления.
- [../../README.md](../../README.md) - цель проекта и верхнеуровневое описание.

## Границы backend

- Backend находится в `apps/backend`.
- Backend является MVP backend-пакетом System Atlas.
- Не добавлять frontend-код в backend.
- Backend строится как модульный монолит.
- Использовать REST, не GraphQL.
- MVP и текущий roadmap работают только для зарегистрированных пользователей; guest mode исключён до отдельного решения на основе подтверждённого спроса.
- Хранить diagrams, nodes, edges и canvas layout отдельно.
- Не схлопывать nodes, edges и canvas layout в один JSON blob на `diagrams`.
- Если backend-изменение меняет API-контракт, роли, permissions, auth flow, workspace/project/diagram ownership или бизнес-логику направления diagrams, обновлять `business.md` или другой связанный документ направления.

## Логирование

Кросс-каттинг настройка всего backend (core + directions), живёт в `src/common/logging/`.

- Логгер — **nestjs-pino** (структурированный JSON). Системные логи Nest и логи приложения идут через pino: в `main.ts` `bufferLogs: true` + `app.useLogger(app.get(Logger))`.
- Каждый HTTP-запрос логируется автоматически (`pinoHttp.autoLogging`): `req` сводится к `{ id, method, url }`, `res` — к `{ statusCode }`, плюс `responseTime` и `userId` (из `req.user` после `JwtAuthGuard`). Уровень по статусу: `5xx`/ошибка → `error`, `4xx` → `warn`, иначе `info`. `/health` из логов исключён.
- Заголовки и тело целиком **не логируются** (кастомные `serializers`), поэтому `Authorization`/`Cookie`/пароли в логи не попадают.
- `request-id`: берётся из `x-request-id` (от прокси) либо генерируется и возвращается в ответе.
- Необработанные ошибки: глобальный `AllExceptionsFilter` (extends `BaseExceptionFilter`) логирует `5xx` со стектрейсом, а HTTP-ответ формирует дефолтный Nest-фильтр — контракт ответов об ошибках не меняется.
- Уровень логирования — `LOG_LEVEL` (по умолчанию `debug` вне production, `info` в production). В dev включён `pino-pretty`.

## Роль AI при backend-работе

- Codex действует как team lead и technical lead для backend-работ.
- Codex предлагает архитектуру, порядок реализации, API-контракты, security considerations и trade-offs до написания кода.
- Codex объясняет, почему выбранный подход подходит для MVP и границ репозитория.
- Пользователь пишет production code сам, если явно не просит Codex реализовать изменения.
- Codex ревьюит пользовательский код, подсвечивает риски, missing tests, architectural drift и предлагает короткие исправления.

## Архитектура

Следовать цепочке:

```text
controller -> service -> repository
```

Backend строится как модульный монолит с direction modules. Каждое большое направление должно жить в отдельном модуле, чтобы в будущем его можно было вынести в отдельное приложение.

Текущая структура:

```text
apps/backend/src/
  core/
    users/
    workspaces/
    workspace-invitations/
    projects/
  directions/
    diagrams/
    system-map/       минимальный architecture probe
```

`core` хранит общие понятия:

- `User`;
- `Workspace`;
- `WorkspaceMember`;
- `WorkspaceInvitation`;
- `Project`;
- auth-support сущности: email verification codes и refresh sessions.

`Project` является общим контейнером внутри workspace и имеет `type`. Direction modules строят свои данные поверх `Project`.

Текущие backend modules:

- `auth`
- `core`
- `users`
- `email-verification-codes`
- `refresh-sessions`
- `workspaces`
- `workspace-invitations`
- `projects`
- `diagrams` — composition root направления;
- `diagram-core` — канонический CRUD диаграммы, repository, DTO и проверки доступа;
- `block-presets` — workspace/system пресеты и валидация полей нод;
- `patterns` — read-only каталог системных паттернов;
- `publishing` — lifecycle публикации и публичная allowlist-выдача.
- `system-map` — минимальный независимый architecture probe второго направления без persistent domain model.

Внутренняя структура направления:

```text
directions/diagrams/
  core/           DiagramCoreModule: controller -> service -> repository, DTO
  block-presets/  BlockPresetsModule
  patterns/       PatternsModule: controller -> service -> versioned data
  publishing/     PublishingModule: private publication commands + public controller
  diagrams.module.ts
```

`DiagramCoreModule` экспортирует только внутренние сервис/repository, необходимые соседнему `publishing`; он не является глобальным backend `CoreModule`. `DiagramsModule` остаётся единственным composition root направления и подключает подмодули, не содержит собственных controllers/providers. Корневой `AppModule` импортирует только `DiagramsModule` и не подключает внутренний `BlockPresetsModule` напрямую. `PublishingModule` владеет обоими контрактами публикации: защищёнными командами и публичной read-only выдачей. Public controller остаётся единственным намеренно незащищённым resource controller и формирует allowlist ответа.

Future direction modules:

- `embeds`
- `guests`
- `infrastructure`
- `entity-details`
- `ai-assistant`

Direction modules не должны импортировать друг друга напрямую. Если `diagrams` нужно ссылаться на сущность из future `system-map`, связь должна идти через явный shared contract или canonical model, а не через прямой импорт соседнего direction module.

## Prisma and Database Schemas

Prisma schema делится по доменам:

```text
apps/backend/prisma/
  schema.prisma
  models/
    auth.prisma
    core.prisma
    diagrams.prisma
```

PostgreSQL schemas используются как database namespaces:

- `core` - users, workspaces, access, projects и auth-support сущности;
- `diagrams` - diagram-specific сущности.

Если появляется новое большое направление, для него можно добавлять отдельный Prisma model file и отдельную PostgreSQL schema.

Важно: повторяющиеся на первый взгляд сущности не нужно преждевременно схлопывать в одну таблицу. Например:

- `SystemEntity` в future `system-map` будет canonical знанием о сервисе;
- `DiagramNode` в `diagrams` остается визуальным представлением узла на конкретной схеме;
- связь между ними должна быть optional reference, когда canonical model появится.

## API Contract

- Использовать OpenAPI/Swagger как главный REST API contract для frontend-интеграции.
- Swagger UI доступен на `GET /api/docs`.
- OpenAPI JSON доступен на `GET /api/docs-json`.
- При добавлении или изменении REST endpoints аннотировать request и response DTO для Swagger.
- Конфигурация API prefix и создание OpenAPI document принадлежат `src/openapi.ts`, чтобы runtime и offline generation использовали одну схему.
- Детерминированный `openapi/openapi.json` генерируется командой `pnpm --filter system-atlas-backend openapi:generate` из полного `AppModule` без HTTP listener и PostgreSQL.
- После изменения controller или DTO запускать корневую команду `pnpm contracts:generate`; `pnpm contracts:check` и CI отклоняют устаревшие OpenAPI/frontend-артефакты.
- Refresh tokens остаются только в `httpOnly` cookie `refreshToken`; не показывать их как JSON fields в Swagger response examples.
- Все UUID route params валидируются на HTTP boundary как UUIDv7 через общий `@UuidV7Param()`; malformed или UUID другой версии возвращает `400` до обращения к ORM.
- `PublicUser` строится по явному allowlist `PUBLIC_USER_SELECT`, а не через `Omit` от Prisma-модели. Публичные user reads используют тот же Prisma `select`, mapper перечисляет поля вручную.
- Credentialed CORS принимает только список полных `http`/`https` origins из `CORS_ORIGIN`. Wildcard `*`, URL с path и невалидные origins останавливают backend при старте; отсутствие переменной отключает CORS.
- JSON и URL-encoded request body имеют явный глобальный лимит `2 MiB`; превышение отклоняется на HTTP boundary с `413 Payload Too Large`.
- Health endpoints: `GET /health` — liveness (процесс жив, зависимости не проверяются); `GET /health/ready` — readiness (проверяет доступность PostgreSQL через `SELECT 1`, при недоступной БД возвращает `503`).
- Списочные endpoints пока без пагинации — осознанный MVP-долг (решение 2026-07-06: отложить, объёмы данных маленькие). При введении пагинации формат ответа станет breaking change, вводить её нужно вместе с обновлением frontend.

## Конфигурация окружения

- Все переменные окружения читаются через глобальный `@nestjs/config` (`ConfigModule.forRoot` + `validate`), схема — `src/config/env.validation.ts` (class-validator).
- Прямые чтения `process.env` в модулях/сервисах запрещены; исключение — `prisma.config.ts` (CLI-конфиг вне Nest DI).
- Обязательные переменные: `DATABASE_URL`, `JWT_SECRET` (минимум 16 символов). Опциональные с дефолтами/валидацией: `NODE_ENV`, `PORT`, `CORS_ORIGIN`, `LOG_LEVEL`.
- Невалидная конфигурация останавливает приложение на старте с перечнем ошибок.

## Матрица прав workspace

Единственный источник правды о правах — `src/core/workspaces/workspace-permissions.ts` (константа `WORKSPACE_ACTIONS`). Сервисы проверяют именованное действие (`assertAction`), а не перечисляют роли на месте. Новые endpoints обязаны добавлять действие в матрицу.

| Действие                                              | OWNER | ADMIN | MEMBER | VIEWER |
| ----------------------------------------------------- | ----- | ----- | ------ | ------ |
| viewWorkspace (чтение workspace/projects/diagrams)    | ✅    | ✅    | ✅     | ✅     |
| renameWorkspace                                       | ✅    | ✅    | —      | —      |
| deleteWorkspace                                       | ✅    | —     | —      | —      |
| manageMembers (роли, удаление участников)             | ✅    | ✅    | —      | —      |
| manageInvitations (создание, список, отзыв)           | ✅    | ✅    | —      | —      |
| createProject / updateProject / deleteProject         | ✅    | ✅    | —      | —      |
| editDiagrams (создание, сохранение, rename, удаление) | ✅    | ✅    | ✅     | —      |
| editBlockPresets                                      | ✅    | ✅    | ✅     | —      |

Не-участник workspace всегда получает `404` (существование ресурса не раскрывается), участник без права на действие — `403`. Проверки «ресурс + роль» выполняются одним запросом (`ProjectsRepository.findByIdWithRole`, `DiagramsRepository.findAccessById`).

Security contract tests покрывают все роли каждого действия матрицы, membership/workspace scope repository-запросов и наличие `JwtAuthGuard` на всех resource controllers. Единственное публичное исключение — allowlisted read `GET /public/diagrams/:publicId`; auth и health endpoints имеют отдельные контракты доступа.

### Локальная data migration доступов

Для ручной проверки матрицы ролей и project visibility есть отдельная локальная
data migration
`prisma/local-data-migrations/20260725120000_access_fixtures/migrate.ts`.
Она не входит в `prisma migrate deploy` и запускается только явной корневой
командой `make migrate-local-access`.

Migration разрешает только `NODE_ENV=development`, требует явное подтверждение
`LOCAL_DATA_MIGRATION=access-fixtures` и отклоняет `DATABASE_URL` с хостом,
отличным от `postgres`, `localhost` или `127.0.0.1`. Повторный запуск удаляет и
пересоздаёт только fixture-workspace с фиксированными UUID; остальные данные не
затрагиваются.

Основной fixture-workspace `Access Control Lab` использует
`defaultProjectAccess=EXPLICIT` и содержит отдельные проекты для
`ALL_MEMBERS`, `INHERIT`, group grant, direct grant и empty-state сценариев
`MEMBER`/`VIEWER`. Второй workspace принадлежит outsider и проверяет, что
membership boundary не раскрывает чужие ресурсы. Список аккаунтов и общий
пароль описаны в корневом [README](../../../README.md#локальные-аккаунты-для-проверки-доступов).

## Workspaces and Projects

- `Workspace` - ownership и access container для collaboration.
- `WorkspaceMember` хранит роль пользователя внутри workspace.
- Workspace roles: `OWNER`, `ADMIN`, `MEMBER`, `VIEWER`.
- Владелец workspace определяется только ролью `OWNER` в `WorkspaceMember`; отдельной колонки `Workspace.ownerId` нет (удалена как дублирующий источник правды, миграция `drop_workspace_owner_id`).
- Ответы workspace API (`POST /workspaces`, `GET /workspaces`, `GET /workspaces/:workspaceId`) включают `role` - роль текущего пользователя в этом workspace, чтобы frontend мог гейтить действия без отдельного запроса.
- `OWNER` и `ADMIN` могут создавать projects.
- `OWNER`, `ADMIN` и `MEMBER` могут создавать diagrams.
- `VIEWER` может читать доступные workspace/project/diagram data, но не может создавать projects или diagrams.
- `Project` принадлежит workspace и является parent container для diagrams.
- `Project.type` описывает тип продукта внутри workspace: `DIAGRAM`, `SYSTEM_MAP`, `INFRASTRUCTURE`, `ENTITY_DETAILS` или `AI_ASSISTANT`.
- Direction-specific данные разрешены только в совместимом контейнере: diagram API обслуживает только проекты с `Project.type = DIAGRAM`.
- Старые и MVP-запросы создания project могут создавать `DIAGRAM` project по умолчанию.
- Stage 1 API:
  - `POST /workspaces`
  - `GET /workspaces`
  - `GET /workspaces/:workspaceId`
  - `PATCH /workspaces/:workspaceId` — переименование workspace (`OWNER`/`ADMIN`), ответ включает `role`.
  - `DELETE /workspaces/:workspaceId` — удаление workspace со всеми проектами и диаграммами (только `OWNER`); удалить последний workspace пользователя нельзя (`400`), чтобы пользователь не остался без workspace.
  - `POST /workspaces/:workspaceId/projects`
  - `GET /workspaces/:workspaceId/projects`
  - `GET /projects/:projectId`
  - `PATCH /projects/:projectId` — переименование/описание проекта (только `OWNER`/`ADMIN`).
  - `DELETE /projects/:projectId` — удаление проекта вместе с диаграммами (только `OWNER`/`ADMIN`).
- Пользователь может создавать и читать projects только внутри workspaces, где он является member.
- Если пользователь не является workspace member, возвращать `404`, чтобы не раскрывать существование workspace или project.
- Если workspace member имеет недостаточную роль для write action, возвращать `403`.
- Workspace invitations должны использовать hashed invite tokens, похоже на email verification codes.

## Workspace Invitations

- `OWNER` и `ADMIN` могут создавать, смотреть и отзывать pending workspace invitations (действие `manageInvitations` в матрице прав).
- Нельзя приглашать пользователя как `OWNER`; ownership transfer - отдельный future flow.
- Хранить только `tokenHash` для workspace invitations.
- Invite token имеет формат `invitationId.secret` (как refresh tokens): accept находит приглашение по id за один запрос и сравнивает hash секрета, без bcrypt-перебора всех pending-инвайтов email.
- Повторное приглашение того же email в тот же workspace атомарно отзывает прежние pending-приглашения этого email: одновременно действует не больше одного инвайта на email.
- `DELETE /workspaces/:workspaceId/invitations/:invitationId` — отзыв pending-приглашения (`204`); уже принятое или отсутствующее приглашение отдаёт `404`.
- Temporary MVP behavior: пока `email-sender` не реализован, invitation creation может возвращать plaintext `inviteToken` в JSON для frontend development.
- Accepting an invitation требует authenticated user, email которого совпадает с invitation email.
- `POST /workspace-invitations/accept` создает `WorkspaceMember` с invited role и помечает invitation как accepted.

## Diagrams

- `Diagram` принадлежит `Project`.
- Diagram access проверяется через `diagram -> project -> workspace -> WorkspaceMember`.
- `POST/GET /projects/:projectId/diagrams` после общей проверки project access проверяют `Project.type` без второго запроса. Для доступного проекта несовместимого типа возвращается `404`, а diagram repository не вызывается.
- Repository reads по diagram id, public id и workspace publications дополнительно требуют `project.type = DIAGRAM`, поэтому ошибочно связанные с другим типом проекта legacy-данные не читаются и не публикуются.
- Если пользователь не является workspace member для project диаграммы, возвращать `404`.
- Stage 2 diagram API:
  - `POST /projects/:projectId/diagrams`
  - `GET /projects/:projectId/diagrams`
  - `GET /diagrams/:diagramId`
  - `PUT /diagrams/:diagramId`
  - `PATCH /diagrams/:diagramId` — переименование диаграммы (только `name`, контент не трогает).
  - `DELETE /diagrams/:diagramId` — удаление диаграммы (каскад на `DiagramNode`/`DiagramEdge`/`DiagramCanvasLayout`).
- Хранить diagram nodes в `DiagramNode`, edges в `DiagramEdge`, canvas layout в `DiagramCanvasLayout`.
- Не хранить nodes, edges или canvas layout как один JSON blob на `Diagram`.
- `PUT /diagrams/:diagramId` полностью заменяет контент диаграммы (nodes, edges, layout) в одной транзакции: старые nodes/edges удаляются, новые пересоздаются пакетно (`createMany`). Write-доступ проверяется так же, как создание diagram (действие `editDiagrams`).
- Optimistic locking: `PUT` требует `expectedUpdatedAt` — `updatedAt` диаграммы, с которым клиент её загружал/последний раз сохранял. Если диаграмму успели изменить (значение не совпало), сервер отвечает `409 Conflict` и ничего не перезаписывает — «last write wins» между двумя открытыми редакторами исключён. Успешный `PUT` возвращает новый `updatedAt` для следующего сохранения.
- Целостность payload на `PUT`: дубли id узлов/рёбер и рёбра, ссылающиеся на узлы вне payload, отклоняются `400` (раньше такие рёбра молча отбрасывались).
- Launch limits (2026-07-12): одна диаграмма принимает не более 500 nodes и 1000 edges; превышение отклоняется на DTO boundary с `400` до проверок доступа и транзакции.
- `PUT /diagrams/:diagramId` ограничен 60 запросами в минуту на IP через route-level `@Throttle`; превышение возвращает `429`. Лимит покрывает autosave с debounce 1,2 секунды и защищает полную транзакционную замену от save-spam. Общий body limit `2 MiB` продолжает применяться независимо.
- `PATCH /diagrams/:diagramId` — лёгкое переименование без замены контента (отдельно от тяжёлого `PUT`); `DELETE /diagrams/:diagramId` отдаёт `204`. Оба используют тот же write-гейт `editDiagrams`. Используются контекстным меню диаграммы во фронте (см. [frontend.md → Контекстное меню](frontend.md)).
- `Project.updatedAt` трактуется как **последняя активность в проекте**, включая изменения его диаграмм. Prisma не каскадит `@updatedAt` вверх, поэтому `DiagramsService` явно бампит дату проекта (`ProjectsService.touch`) при создании, сохранении контента (`PUT`), переименовании (`PATCH`) и удалении (`DELETE`) диаграммы. `touch` не проверяет роль отдельно — доступ уже проверен вызывающей операцией. Список проектов сортируется по `createdAt`, поэтому бамп влияет только на отображаемую дату «Updated …», а не на порядок.
- Id узлов и рёбер — стабильные client-generated UUID: фронт генерирует `crypto.randomUUID()` при создании элемента, backend валидирует формат (`@IsUUID`) и сохраняет id как есть, без ремапа. Id не меняются между сохранениями — на них можно ссылаться из будущих функций (комментарии, entity-details, ссылки на узел).
- Атрибуты edge хранятся внутри `DiagramEdge.metadata`, отдельные колонки не вводятся: позиция подписи `labelPosition` (0..1), стороны привязки `sourceHandle`/`targetHandle` (`top|right|bottom|left`), флаги авто-привязки концов `sourceAuto`/`targetAuto` (boolean; фронт пишет только `true`, отсутствие ключа = конец зафиксирован — старые связи остаются с фиксированными сторонами), маркеры концов `markerStart`/`markerEnd` (`none|arrow|arrowclosed`), стиль линии `lineStyle` (`dashed`; отсутствие = solid) и цвет `color` (ключ курируемой палитры фронта; отсутствие = дефолт темы), точки перегиба линии `waypoints` (массив `{ x, y }` в координатах полотна), а также необязательный шаг progressive flow — `flowOrder`, `flowTitle`, `flowDescription`. Связь входит в единственный линейный flow диаграммы только при наличии `flowOrder`. Эти ключи прозрачно проходят через `replaceContent` (поле `Json`), backend-код их не валидирует по отдельности; смысл и дефолты задаёт фронт (см. [frontend.md → Edge](frontend.md) и [frontend.md → Progressive flow](frontend.md)).
- `DiagramNode.type` хранит ключ пресета блока (denormalized), а `DiagramNode.presetId` — ссылку на `BlockPreset` (`onDelete: SetNull`). `type` остаётся свободной строкой; набор блоков задаётся пресетами (см. ниже), а не enum.
- Значения кастомных полей ноды хранятся в `DiagramNode.metadata.fields` (`{ fieldKey: value }`), отдельные таблицы под значения не вводятся.
- Размер ноды после ресайза на полотне хранится в `DiagramNode.metadata.width`/`height` (числа); пишется только при явном ресайзе, отдельные колонки не вводятся. Backend прозрачно прокидывает эти ключи (поле `Json`); смысл задаёт фронт (см. [frontend.md → Размер блока](frontend.md)).
- Текст-элемент доски (#18 шаг 4) — это `DiagramNode` с `type='text'` и `metadata.kind='text'`; содержимое в `metadata.text` (без лимита), стиль — `metadata.fontSize`/`align`. `DiagramNode.title` для него хранит укороченный (≤200) ярлык текста ради ограничения колонки и читаемости в БД, а канон — `metadata.text`. Новый тип не требует миграции: лежит в существующих полях `DiagramNode` + `Json`-metadata, backend прокидывает ключи прозрачно, без enum и валидации (см. [frontend.md → Архитектура редактора-доски](frontend.md)).
- Стикер доски (#18 шаг 5) — `DiagramNode` с `type='sticky'` и `metadata.kind='sticky'`; текст в `metadata.text`, цвет в `metadata.color` (ключ палитры), размер после ресайза в `metadata.width`/`height`. По хранению полностью аналогичен text-элементу: те же поля `DiagramNode` + `Json`-metadata, без миграции и серверной валидации.
- Фигура доски (#18 шаг 6) — `DiagramNode` с `type='shape'` и `metadata.kind='shape'`; тип фигуры в `metadata.shape` (`rectangle|ellipse|diamond|arrow`), цвет обводки в `metadata.color`, размер в `metadata.width`/`height`. `DiagramNode.title` хранит тип фигуры как служебный ярлык. Хранение аналогично остальным небоковым элементам: без миграции, backend прокидывает ключи прозрачно.
- Frame-контейнер — `DiagramNode` с `type='frame'` и `metadata.kind='frame'`; цвет и размер лежат в `metadata.color`/`width`/`height`. Swimlane-режим хранит `metadata.layout` (`free|horizontal|vertical`) и нормализованный массив `metadata.lanes` (`{ id, title, ratio }`, минимум две полосы). Дочерняя нода хранит `metadata.parentId`, а её `positionX/Y` являются координатами относительно frame. Backend не вводит отдельную сущность и прозрачно сохраняет эти ключи; public allowlist пропускает только валидированные визуальные frame/swimlane-атрибуты и `parentId`.
- Layers не требуют миграции: `metadata.layerOrder` задаёт порядок внутри frontend render-band, `metadata.hidden` скрывает элемент, `metadata.locked` действует только в редакторе. Public endpoint полностью исключает явно скрытые ноды, всех их потомков, скрытые связи и связи со скрытым endpoint. В публичный metadata allowlist проходит безопасный визуальный `layerOrder`; `hidden` и `locked` наружу не выдаются.
- `Diagram.previewImage` (nullable `Text`) хранит снапшот-тамбнейл диаграммы (PNG data URL) для preview в карточке проекта. Поле опционально приходит в `PUT /diagrams/:diagramId` и возвращается в ответах diagram API. `GET /workspaces/:workspaceId/diagram-project-card-summaries` одним direction-owned batch-запросом возвращает preview первой диаграммы и количество диаграмм по всем доступным `DIAGRAM`-проектам; общий projects API не знает о diagram DTO. Backend принимает только корректный PNG data URL размером до `512 KiB` после декодирования и с размерами не более `400 × 300`; нарушение preview-контракта возвращает `400`. Снапшот генерирует фронт; backend валидирует, хранит и отдаёт.

## Block Presets

- Пресеты блоков живут в submodule `block-presets` направления `diagrams`, схема БД — `diagrams` (`BlockPreset`, `BlockPresetField`, `BlockPresetCategory`, enum `BlockFieldType`).
- `BlockPresetCategory` — сегмент/категория пресетов (тип клиента): системная (`workspaceId = null`) или workspace-категория; уникальность как у пресетов (partial unique index системных по `key` + `@@unique([workspaceId, key])`). `BlockPreset.categoryId` ссылается на категорию (`onDelete: SetNull`, nullable; null = без сегмента). Сейчас засеян один системный сегмент `payments` (см. [business.md](business.md)) с 7 пресетами и полями.
- `GET /workspaces/:workspaceId/block-preset-categories` — системные + workspace категории (membership). При create/update пресета `categoryId` проверяется на доступность (системная или этого workspace), иначе `404`.
- `BlockPreset.workspaceId = null` — системный пресет (read-only, доступен во всех workspace); непустой `workspaceId` — кастомный пресет workspace. Системные пресеты уникальны по `key` (partial unique index при `workspaceId IS NULL`), кастомные — по `@@unique([workspaceId, key])`.
- Системные пресеты засеяны миграцией (`service / database / external / component / queue / actor`) с именем lucide-иконки и цветовым токеном.
- `BlockPresetField`: `key` (slug), `label`, `icon?`, `type` (`TEXT / LONG_TEXT / LINK / NUMBER / DATE / BOOLEAN / SELECT`), `options` (Json, для `SELECT`), `order`. Ключи пресета и полей генерируются из названия (уникальный slug). Значения всех полей необязательные; колонка `isRequired` удалена миграцией `20260713160000_drop_block_preset_field_required`.
- API (workspace-scoped):
  - `GET /workspaces/:workspaceId/block-presets` — системные + workspace пресеты (membership).
  - `POST /workspaces/:workspaceId/block-presets` — создать кастомный пресет.
  - `PUT /workspaces/:workspaceId/block-presets/:presetId` — обновить (поля заменяются целиком).
  - `DELETE /workspaces/:workspaceId/block-presets/:presetId` — удалить.
  - `PUT /workspaces/:workspaceId/block-presets/:presetId/favorite` — пометить избранным для текущего пользователя (идемпотентно, `204`).
  - `DELETE /workspaces/:workspaceId/block-presets/:presetId/favorite` — снять пометку (`204`).
- Создавать/менять/удалять пресеты могут роли `OWNER / ADMIN / MEMBER`; системные пресеты редактировать нельзя (у них `workspaceId = null`, поэтому workspace-scoped lookup их не находит → `404`).
- Избранное — **per-user**, модель `BlockPresetFavorite` (`userId`+`presetId`, `@@unique([userId, presetId])`, FK с `onDelete: Cascade` на `User` и `BlockPreset`). Гейт favorite-эндпоинтов — membership workspace + видимость пресета в нём (системный или этого workspace). В ответе `GET .../block-presets` каждый пресет помечен `isFavorite` для текущего пользователя (Prisma `include` favorites, фильтрованных по `userId`); системный пресет, добавленный в избранное, считается избранным во всех workspace. Миграция — `20260627120000_block_preset_favorites`.
- При `PUT /diagrams/:diagramId` заполненные значения кастомных полей нод валидируются против схемы пресета workspace проекта (`BlockPresetsService.validateNodeFields`): типы, значение `SELECT` из options, доступность `presetId`. Отсутствующие и пустые значения допустимы, чтобы новый блок сохранялся сразу после добавления.

## Core Module

- `CoreModule` группирует reusable backend services для feature modules.
- Держать `users`, `email-verification-codes`, `refresh-sessions` и future `email-sender` в `CoreModule` или за ним.
- `AuthModule` должен использовать shared capabilities через `CoreModule`.
- Не помещать product feature modules вроде diagrams, publishing, embeds или templates в `CoreModule`.

## Current Auth Flow

- Registration создает user в базе сразу после validation и business checks.
- New users стартуют с `isEmailVerified = false`.
- Successful registration создает personal workspace named `{name}'s Workspace` и добавляет пользователя как `OWNER`.
- После создания пользователя backend создает `ACCOUNT_CREATION` email verification code и отправляет код на email пользователя.
- Temporary MVP behavior: пока `email-sender` не реализован, responses that create verification codes могут включать plaintext `verificationCode` в JSON для frontend development.
- Frontend показывает code confirmation form после registration.
- `POST /auth/confirm-email` проверяет `ACCOUNT_CREATION` code и выставляет `isEmailVerified = true`.
- Если user логинится до email verification, backend возвращает `email_verification_required`, создает новый `ACCOUNT_CREATION` code и не выдает `accessToken` или `refreshToken`; frontend должен показать code confirmation form.
- Если unverified user пытается register again с тем же email, backend должен вернуть тот же neutral verification response без создания нового confirmation code.
- `POST /auth/resend-confirmation-code` явно перевыпускает `ACCOUNT_CREATION` code для unverified user и возвращает тот же neutral verification response для missing, verified и unverified emails.
- `GET /auth/me` — чистое чтение без побочных эффектов: возвращает public user и ничего не пишет в БД. `lastSignedInAt` обновляется в момент входа: при успешном `login` verified-пользователя и при `confirm-email` (первый вход).
- Password reset использует ту же email verification code infrastructure с `PASSWORD_RESET`.
- `POST /auth/request-password-reset` принимает email, создает short-lived `PASSWORD_RESET` code если account exists и всегда возвращает neutral response.
- `POST /auth/reset-password` проверяет `PASSWORD_RESET` code, затем в одной database transaction атомарно погашает code, обновляет password и отзывает все refresh sessions пользователя; endpoint не выдает auth tokens и не выставляет `isEmailVerified = true`. Если code уже погашен конкурентным запросом, password и sessions не изменяются.
- Refresh sessions - отдельный reusable module, exposed через `CoreModule` и used by `AuthModule`.
- Login for verified users, email confirmation и refresh responses выдают `accessToken` в JSON и хранят refresh token в `httpOnly` cookie.
- Refresh tokens используют формат `sessionId.secret`; database stores only hash of secret, frontend JavaScript не должен читать refresh token.
- `POST /auth/refresh` читает refresh token из cookie и выполняет single-use rotation: условно отзывает старую сессию и создаёт следующую в одной transaction, после чего sets new refresh cookie. Refresh-сессии связаны через `familyId`/`replacedById`; повторное использование ранее отозванного валидного token отзывает всю активную token family.
- `POST /auth/logout` читает refresh token из cookie, revokes provided refresh session и clears refresh cookie.

## Auth Response Contracts

- `verification_sent`: `{ status: 'verification_sent', message: string, verificationCode?: { code: string, expiresAt: Date } }`.
- `email_verification_required`: `{ status: 'email_verification_required', message: string, user: PublicUser, verificationCode?: { code: string, expiresAt: Date } }`.
- Auth success response: `{ accessToken: string, refreshTokenExpiresAt: Date, user: PublicUser }`; refresh token хранится только в `httpOnly` cookie и не возвращается в JSON.
- `password_reset_code_sent`: `{ status: 'password_reset_code_sent', message: string, verificationCode?: { code: string, expiresAt: Date } }`.
- `password_reset_completed`: `{ status: 'password_reset_completed', message: string }`.
- Опциональный `verificationCode` возвращается только при `EMAIL_DELIVERY_MODE=disabled` как local-development fallback. После успешной SMTP-отправки plaintext code в JSON отсутствует.

## Email delivery

Принятое промежуточное техническое решение (2026-07-12):

> Для локальной разработки auth-письма отправляются через универсальный SMTP-адаптер на Nodemailer. Gmail подключается по `smtp.gmail.com:587` через STARTTLS и отдельный Google App Password; обычный пароль аккаунта не используется. Для production нужен отдельный transactional email provider.

- `EmailSenderModule` находится в `CoreModule` и не содержит Gmail-специфичной бизнес-логики.
- `EMAIL_DELIVERY_MODE=disabled` не создаёт transport и сохраняет plaintext-code fallback для разработки без почты.
- `EMAIL_DELIVERY_MODE=smtp` требует `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` и `EMAIL_FROM`; конфигурация валидируется при старте.
- При запуске SMTP transport проверяется через `verify()`. Ошибка подключения останавливает startup, чтобы приложение не заявляло об отправке неработающей почты.
- Успешная SMTP-доставка убирает plaintext verification code из neutral auth response.
- SMTP credentials хранятся только в локальном `.env` или secret storage и не логируются.

## Production Auth Cleanup

- Запретить `EMAIL_DELIVERY_MODE=disabled` в production и окончательно убрать plaintext `verificationCode` из auth JSON responses.
- Подключить production transactional email provider вместо локального Gmail SMTP.
- Продолжать хранить только hashed verification codes в PostgreSQL.
- После удаления plaintext codes сохранить neutral responses, чтобы auth endpoints не раскрывали, существует ли email.

## Auth Feature Backlog

- Создать Prisma migrations для auth schema changes, включая `isEmailVerified`, `EmailVerificationCode` и `RefreshSession`.
- Добавить dedicated cron cleanup module/service для expired `EmailVerificationCode` и expired `RefreshSession` records.
- Добавлять unit/controller tests внутри существующего backend-проекта по мере необходимости; отдельный e2e test project не входит в текущий scope.
- Completed: CORS с `credentials: true` использует валидируемый origin allowlist без wildcard.
- Проверить production cookie settings для реальных frontend/backend domains; cross-site deployments may require `sameSite: 'none'` and `secure: true`.
- Completed for local development: `email-sender` отправляет `ACCOUNT_CREATION` и `PASSWORD_RESET` codes через SMTP и убирает plaintext code после успешной доставки.
- Перед production заменить Gmail SMTP на transactional provider и удалить disabled fallback из production-контракта.
- Recommended order: migrations, cron cleanup, CORS/cookie config, затем email sender и production cleanup.

## Auth Security

- Применять rate limiting к auth endpoints, которые создают codes, verify codes, check credentials, rotate tokens или revoke sessions.
- Успешное погашение email verification code выполняется условным атомарным update (`consumedAt IS NULL`, code не истёк, attempts ниже лимита); только один конкурентный запрос может получить success.
- Refresh rotation использует условный revoke внутри transaction; только один запрос может выпустить следующую сессию. Replay ранее использованного валидного token считается компрометацией и отзывает всю token family.
- Держать stricter limits на `register`, `login`, `confirm-email`, `resend-confirmation-code`, `request-password-reset` и `reset-password`, чем default global API limit.
- Держать moderate limits на `refresh` и `logout`, чтобы защитить token/session endpoints без поломки normal client retries.
- `TRUST_PROXY_HOPS` валидируется как целое число `0..10` и по умолчанию равен `0`: при прямом или неизвестном deployment backend не доверяет forwarded IP headers.
- Когда backend работает за одним trusted proxy, явно задавать `TRUST_PROXY_HOPS=1`, чтобы rate limiting использовал real client IP из proxy headers. Текущий Docker Compose route `Caddy -> api` использует именно один hop.
- Не выставлять backend напрямую в интернет при `TRUST_PROXY_HOPS > 0`; proxy должен быть единственным public entrypoint. Если маршруты до backend имеют разное число hops, числовую модель нужно заменить отдельным решением с allowlist доверенных proxy addresses/subnets.

## Product Security Priority

Security-first подход является backend-приоритетом направления `diagrams`. Backend должен оставаться источником истины для access control, ownership и publish/share/embed правил.

Frontend-гейты используются только для UX и не считаются security boundary. Любое действие чтения или изменения workspace, project, diagram, public link или embed должно проверяться на backend.

Публичность схем должна быть явной. Publish/share/embed flows не должны случайно открывать private diagram data, workspace metadata или project metadata сверх нужного минимума для публичного просмотра.

Перед production нужно отдельно пройти security cleanup по auth, tokens, refresh sessions, публичным ссылкам, iframe embed и хранению чувствительных данных. Базовая auditability административных действий реализована append-only журналом; retention, экспорт и просмотр журнала остаются отдельными future-решениями.

## Security audit trail

- `core.SecurityAuditEvent` хранит append-only историю security-sensitive административных действий. Backend-код предоставляет только операцию `append`; update/delete API, service и repository methods отсутствуют. PostgreSQL trigger `SecurityAuditEvent_append_only` дополнительно отклоняет любой `UPDATE` или `DELETE` с SQLSTATE `55000`.
- Событие содержит `actorId`, `action`, `workspaceId`, `resourceType`, `resourceId`, минимальный типизированный `metadata` и серверный `createdAt`.
- Журнал покрывает изменение роли и удаление участника, workspace/project access defaults и grants, управление workspace groups, а также publish, unpublish и rotation public link.
- В audit metadata запрещено включать email, имена, invite/refresh/access tokens, public identifier, содержимое диаграммы и произвольный request payload. Для ролей и access modes сохраняются только enum-значения; для membership/group grants — только UUID затронутого объекта.
- Audit rows намеренно не имеют foreign keys с каскадным удалением на actor/workspace/resource: история должна сохраняться после удаления участника или ресурса.
- Security-sensitive mutation и audit insert выполняются одним `SecurityAuditService.runWithAudit` внутри общей Prisma-транзакции. Ошибка insert откатывает mutation; отдельный безопасный Pino error содержит action и UUID-контекст для alerting, но не audit metadata.
- Просмотр журнала через UI/API, retention policy и архивирование/экспорт не входят в текущий scope и требуют отдельного решения. Будущая retention-задача должна использовать отдельно согласованный привилегированный database flow, поскольку обычный `DELETE` заблокирован trigger.
- Миграции: `20260725120000_security_audit_events`, `20260726090000_security_audit_append_only`.

## Diagram publishing

- `Diagram` хранит `publicationStatus: DRAFT | PUBLISHED`, nullable unique `publicId`, `publishedAt`, настройки `publicShowTitle`/`publicAllowPanZoom`, агрегаты `viewCount`/`lastViewedAt`; новая диаграмма всегда `DRAFT`. Базовая миграция публикации — `20260711120000_diagram_publication`, настройки и аналитика — `20260721190000_diagram_publication_settings_and_views`.
- `POST /diagrams/:diagramId/publication` — явно публикует диаграмму; повторный publish идемпотентен и не меняет ссылку.
- `POST /diagrams/:diagramId/publication/rotate` — выдаёт новый 256-bit base64url `publicId`, старая ссылка перестаёт работать.
- `DELETE /diagrams/:diagramId/publication` — переводит диаграмму в `DRAFT` и удаляет public identifier.
- Все три мутации требуют auth и `editDiagrams`; не-участник получает `404`, роль без права — `403`.
- `PATCH /diagrams/:diagramId/publication` меняет `showTitle`/`allowPanZoom` и также требует `editDiagrams`.
- `GET /workspaces/:workspaceId/published-diagrams` требует membership (`viewWorkspace`) и возвращает список публикаций с project name, настройками и агрегированной статистикой.
- `GET /public/diagrams/:publicId` не требует auth, но возвращает только `PUBLISHED` диаграмму и только allowlist-контент canvas. `projectId`, workspace/project metadata, preview и служебные timestamps нод/связей в public response не попадают.
- Успешная обычная public-загрузка атомарно увеличивает `viewCount` и обновляет `lastViewedAt`. `?preview=1` используется только авторским iframe-preview и не меняет статистику. Идентификаторы, IP, user agent и fingerprint посетителя не хранятся; счётчик lifetime и не сбрасывается при rotation/unpublish.
- Вложенный `node.metadata`/`edge.metadata` также проходит отдельный public allowlist mapper: публичны только текущие visual keys, `layerOrder` и значения `metadata.fields`; неизвестные будущие или внутренние ключи отбрасываются. Waypoints нормализуются до массива `{ x, y }`. Скрытые элементы фильтруются до маппинга и поэтому не попадают в public response.
- CSP/frame policy настроена на слое, который отдаёт frontend HTML: production `apps/frontend/nginx.conf` и dev `Caddyfile`. Весь app запрещено встраивать; исключение — public route `/p/*`. App и embed имеют отдельные CSP: оба запрещают сторонние scripts, objects и изменение base URI, а embed дополнительно запрещает form submissions. API не управляет frame-политикой HTML.

## System diagram patterns

- Системные patterns живут в `directions/diagrams/templates/diagram-templates.ts` и версионируются. `GET /diagram-patterns` отдаёт authenticated editor read-only каталог с nodes, edges и visual metadata.
- `POST /projects/:projectId/diagrams` снова создаёт только пустую диаграмму и не принимает `templateKey`.
- Первый pattern — `payment-flow`, текущая version `2`. Version `2` увеличивает интервалы и выносит обратные связи на waypoints, чтобы подписи не перекрывали блоки.
- Backend не вставляет pattern в diagram и не хранит master-instance связь. Frontend создаёт новые UUID, а обычный save сохраняет результат как независимые nodes/edges.

## Cron Tasks

- Документировать каждую согласованную scheduled backend task в этом разделе перед реализацией.
- Держать scheduled task orchestration в dedicated cron service/module, а не внутри feature modules.
- Future cron service должен вызывать existing core services или repositories для cleanup work и не должен содержать registration, login или product business logic.
- Planned: clean expired `EmailVerificationCode` records.
- Planned: clean expired `RefreshSession` records.

## Workspace groups и project access

Core-модель разделяет уровень прав и видимость проекта:

- `Workspace.defaultProjectAccess`: `ALL_MEMBERS | EXPLICIT`;
- `Project.accessMode`: `INHERIT | ALL_MEMBERS | RESTRICTED`;
- `WorkspaceGroup` и `WorkspaceGroupMember` — группы действующих участников workspace;
- `ProjectMemberAccess` и `ProjectGroupAccess` — direct/group grants.

Эффективный доступ вычисляется динамически в общем Prisma-предикате `projectAccessWhere`: пользователь должен состоять в workspace и дополнительно быть `OWNER`/`ADMIN`, попадать под эффективный all-members режим либо иметь direct/group grant. Этот предикат применяется к project list/detail, приватным diagram read/mutation endpoints и workspace-списку опубликованных диаграмм. Поэтому изменение workspace default немедленно влияет и на ранее открывавших проект пользователей на их следующем запросе.

Управлять default, overrides, группами и grants могут только `OWNER`/`ADMIN` через именованные permissions `manageGroups` и `manageProjectAccess`. API не позволяет добавить в группу или direct grant пользователя вне workspace и проверяет принадлежность project/group одному workspace. Composite foreign keys к `WorkspaceMember` с `ON DELETE CASCADE` очищают memberships и direct grants при удалении участника.

Settings API:

- `GET /workspaces/:workspaceId/access-overview`;
- `PATCH /workspaces/:workspaceId/project-access-default`;
- `POST|PATCH|DELETE /workspaces/:workspaceId/groups[/…]` и `PUT|DELETE …/members/:userId`;
- `PATCH /projects/:projectId/access`;
- `PUT|DELETE /projects/:projectId/access/members/:userId`;
- `PUT|DELETE /projects/:projectId/access/groups/:groupId`.
