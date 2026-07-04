<!-- Содержит аудит монорепозитория System Atlas и поэтапный план технических улучшений. -->

# План улучшений System Atlas

Дата аудита: 2026-07-01.

Область аудита: корневые workspace-конфиги, `apps/backend`, `apps/frontend`, Prisma-схема и миграции, Docker-конфигурация, документация, тесты и production-зависимости.

## 1. Executive Summary

Монорепозиторий уже имеет понятное доменное разделение: NestJS backend отделяет `auth`, `core` и `directions/diagrams`, frontend зеркалит эту структуру, доступ к Prisma в основном изолирован репозиториями, глобальная DTO-валидация и rate limiting включены, access-control проверки выполняются на backend. God module на backend и циклические импорты не обнаружены. Это хорошая основа, которую не нужно заменять крупным фреймворком или тотальной реорганизацией.

Главные риски сейчас находятся на стыках. Контракт принятия приглашения между frontend и backend несовместим и ломает сценарий. Редактор сохраняет чувствительные схемы в `localStorage` и при любой ошибке чтения API, включая отказ в доступе, может показать локальную копию. Refresh token и одноразовые коды проверяются и погашаются неатомарно. Тесты backend уже красные, frontend не имеет тестов, а ручное дублирование API-типов не выявило реальный контрактный дефект.

Монорепа пока фактически состоит только из двух приложений: `packages/` отсутствует, workspace охватывает лишь `apps/*`, общие версии TypeScript/ESLint расходятся, а сборка и маршруты frontend не используют code splitting. Вынос контрактов и toolchain-конфигов оправдан; немедленный вынос всего UI и всех утилит в пакеты — нет. Сначала следует исправить функциональные и security-дефекты и стабилизировать текущий quality gate, затем декомпозировать редактор и только после этого вводить дополнительные workspace-пакеты.

## 2. Методика и результаты проверок

Проведены:

- просмотр `AGENTS.md`, `CLAUDE.md` и документации активного направления сверху вниз;
- инвентаризация всех исходников и конфигов в `apps/`; каталога `packages/` в текущем состоянии нет;
- статическая проверка графа 157 исходных файлов и 427 локальных импортов: циклы не обнаружены;
- `pnpm --filter system-atlas-backend exec eslint "{src,apps,libs,test}/**/*.ts"`: 1 ошибка;
- `pnpm --filter system-atlas-frontend exec eslint .`: 4 предупреждения;
- `pnpm --filter system-atlas-backend exec jest --runInBand`: 2 suites / 2 tests упали, 4 suites / 47 tests прошли;
- TypeScript-проверка backend и `tsc -b` frontend: исходники компилируются;
- `pnpm audit --prod`: 8 advisories, из них 2 high и 6 moderate;
- проверка секретоподобных значений в tracked-файлах: production-секретов не найдено;
- проверка XSS sinks: `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `document.write` в frontend-исходниках не найдены.

Ограничения:

- `madge`, `dependency-cruiser`, `knip` и `jscpd` в репозитории не установлены, поэтому их отчёты не генерировались;
- текущий размер frontend взят из существующей сборки `apps/frontend/dist`: один JS-файл около 772 КБ и CSS около 68 КБ; после изменений размер следует измерять новой production-сборкой;
- отсутствие защиты в коде помечается как риск приложения, но CSP, WAF и часть headers потенциально могут настраиваться вне репозитория.

## 3. Критические проблемы

### CRIT-01. Сценарий принятия приглашения сломан из-за несовместимого API-контракта

- Где:
  - `apps/frontend/src/modules/core/api.ts:97-101`;
  - `apps/frontend/src/modules/core/types.ts:73-75`;
  - `apps/frontend/src/modules/core/pages/AcceptInvitationPage.tsx:35-36`;
  - `apps/backend/src/core/workspace-invitations/dto/accept-workspace-invitation.dto.ts:5-9`;
  - `apps/backend/src/core/workspace-invitations/dto/workspace-invitation-response.dto.ts:40-51`.
- Что не так: frontend отправляет `{ inviteToken }`, backend принимает `{ token }`. Глобальный `ValidationPipe` с `forbidNonWhitelisted: true` отклонит запрос. Даже после исправления тела frontend ожидает `response.workspace.id`, а backend возвращает `response.workspaceId`.
- Почему это проблема: основной collaboration-flow гарантированно завершается ошибкой 400; TypeScript не способен обнаружить рассинхрон, потому что обе стороны описаны вручную.
- Как исправить:
  1. выбрать единое имя поля, предпочтительно `token`;
  2. заменить frontend-ответ на `{ status, workspaceId, role }`;
  3. добавить сгенерированный OpenAPI-клиент или общий пакет контрактов, чтобы рассинхрон ломал сборку.
- Трудозатраты: S.
- Приоритет: 🔴 High.

### CRIT-02. Локальный fallback может раскрыть чувствительную диаграмму после отзыва доступа

- Где:
  - `apps/frontend/src/directions/diagrams/api/diagrams.ts:30`;
  - `apps/frontend/src/directions/diagrams/api/diagrams.ts:317-339`;
  - `apps/frontend/src/directions/diagrams/api/diagrams.ts:343-361`;
  - `apps/frontend/src/modules/auth/AuthProvider.tsx:69-76`;
  - продуктовый security-контекст: `docs/README.md:15-25`.
- Что не так: `getDiagram` перехватывает любую ошибку API и читает диаграмму из `localStorage`. Он не отличает сетевой сбой от 401, 403, 404 или 500. Локальные ключи не содержат user/workspace scope и не очищаются при logout.
- Почему это проблема: пользователь, потерявший membership, либо другой пользователь того же browser profile может увидеть ранее сохранённую схему. Для продукта, который объявляет security-first и хранит архитектурные схемы, это нарушение границы доступа.
- Как исправить:
  1. немедленно запретить fallback для `ApiError`, особенно 401/403/404;
  2. до отдельного продуктового решения убрать persistence диаграмм в `localStorage`;
  3. если offline mode будет подтверждён как фича — хранить зашифрованные user-scoped черновики в IndexedDB, иметь явный lifecycle/очистку и серверную модель конфликтов;
  4. добавить тест: локальная копия не читается после 403/404 и после смены пользователя.
- Трудозатраты: S для безопасного отключения, L для полноценного offline mode.
- Приоритет: 🔴 High.

### CRIT-03. Refresh token можно ротировать конкурентно более одного раза

- Где:
  - `apps/backend/src/core/refresh-sessions/refresh-sessions.service.ts:33-44`;
  - `apps/backend/src/core/refresh-sessions/refresh-sessions.service.ts:57-77`;
  - `apps/backend/src/core/refresh-sessions/refresh-sessions.repository.ts:15-36`.
- Что не так: активная сессия сначала читается и проверяется, затем отдельно отзывается, после чего отдельно создаётся новая. Два параллельных запроса могут оба пройти проверку старого секрета и выпустить две новые refresh-сессии.
- Почему это проблема: нарушается single-use rotation, replay украденного refresh token труднее обнаружить, а семья сессий разветвляется.
- Как исправить:
  1. выполнять compare + условный `updateMany({ id, revokedAt: null })` и создание новой сессии в одной транзакции;
  2. продолжать только если обновлена ровно одна запись;
  3. добавить `familyId`/`replacedById` и при повторном использовании отзывать всю token family;
  4. добавить параллельный интеграционный тест на два refresh-запроса.
- Трудозатраты: M.
- Приоритет: 🔴 High.

### CRIT-04. Одноразовые email-коды проверяются и погашаются неатомарно

- Где:
  - `apps/backend/src/core/email-verification-codes/email-verification-codes.service.ts:48-81`;
  - `apps/backend/src/core/email-verification-codes/email-verification-codes.repository.ts:37-74`.
- Что не так: код читается, bcrypt-проверяется и только потом отдельным запросом помечается использованным. Параллельные запросы могут оба получить `true`.
- Почему это проблема: password reset code и account confirmation code фактически могут быть использованы несколько раз в race window.
- Как исправить: после проверки выполнять условное атомарное погашение `updateMany({ id, consumedAt: null, attempts: { lt: max } })`, считать успехом только `count === 1`; для reset-password объединить consume, смену пароля и отзыв refresh-сессий в одну транзакционную application operation.
- Трудозатраты: M.
- Приоритет: 🔴 High.

### CRIT-05. Production dependency audit содержит high advisories

- Где:
  - `apps/frontend/package.json:20-21,36-37`;
  - `apps/backend/package.json:26-34`;
  - `pnpm-lock.yaml`.
- Что не так: `pnpm audit --prod` вернул 8 advisories:
  - high: Vite `server.fs.deny` bypass;
  - high: Multer DoS через глубоко вложенные field names;
  - moderate: дополнительные Vite/esbuild dev-server проблемы, Multer aborted-upload cleanup, `js-yaml`, `@hono/node-server`.
- Почему это проблема: Vite dev server доступен на `host: true`; Multer транзитивно входит через Nest platform-express. При этом Vite/TypeScript/plugins ошибочно лежат в `dependencies`, поэтому dev-toolchain попадает в production-аудит.
- Как исправить:
  1. обновить Vite до поддерживаемой patched-линии и проверить plugin compatibility;
  2. обновить Nest platform-express до версии с Multer `>=2.2.0` либо временно pin/override после проверки совместимости;
  3. перенести `vite`, `typescript`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `tailwindcss` в `devDependencies`;
  4. проверить достижимость Multer: сейчас upload endpoints не обнаружены, поэтому advisory не следует трактовать как подтверждённый exploit;
  5. запускать `pnpm audit --prod` в CI с triage, а не с автоматическим `audit fix`.
- Трудозатраты: M.
- Приоритет: 🔴 High.
- Статус после H9: production audit очищен. Vite обновлён до `6.4.3` и перенесён вместе с frontend build toolchain в `devDependencies`; Nest-пакеты выровнены на `11.1.27`, Swagger обновлён до `11.4.5`; транзитивные Multer и `@hono/node-server` временно закреплены на patched-версиях через workspace overrides. `pnpm audit --prod` не находит известных уязвимостей.
- Остаток вне production scope: полный `pnpm audit` показывает dev-only advisories в Jest/Supertest-цепочках (`form-data` и legacy `js-yaml`). Их следует устранять вместе с осознанным обновлением test toolchain, а не production overrides.

## 4. Технический долг по категориям

### 4.1. Монорепа и workspace

#### MONO-01. Workspace не готов к общим пакетам

- Где: `pnpm-workspace.yaml:1-2`.
- Что не так: указан только `apps/*`; `packages/` отсутствует.
- Почему это проблема: общие контракты и конфиги придётся импортировать относительными путями или копировать.
- Как исправить: добавить `packages/*`, когда создаётся первый реальный пакет; использовать `workspace:*` для внутренних зависимостей и package exports.
- Трудозатраты: S.
- Приоритет: 🟡 Medium.

#### MONO-02. Toolchain-зависимости имеют разные версии и неверную классификацию

- Где:
  - `apps/frontend/package.json:14-48`;
  - `apps/backend/package.json:51-79`.
- Что не так:
  - TypeScript: `^5.6.3` frontend и `^5.7.2` backend;
  - ESLint: `^9.15.0` frontend и `^9.17.0` backend;
  - `typescript-eslint`: `^8.15.0` frontend и `^8.60.1` backend;
  - frontend build tools лежат в runtime dependencies;
  - backend одновременно содержит `typescript-eslint` и отдельные parser/plugin packages разных версий.
- Почему это проблема: разные правила и поведение компилятора, лишний production dependency surface, сложные обновления.
- Как исправить:
  1. закрепить единые версии через root `pnpm` catalog;
  2. создать `packages/config-eslint` и `packages/config-typescript`;
  3. убрать дублирующие parser/plugin зависимости, если flat config использует `typescript-eslint`;
  4. оставить runtime-зависимости объявленными в потребляющем приложении — не «поднимать» React/Nest/Prisma в root.
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### MONO-03. Нет общего Prettier и единых scripts

- Где:
  - `apps/backend/.prettierrc`;
  - `apps/backend/package.json:9,14`;
  - `apps/frontend/package.json:6-12`.
- Что не так: Prettier настроен только для backend; frontend полагается на внешнее форматирование. Backend `lint` запускается с `--fix`, поэтому root `pnpm lint` является мутирующей, а не проверочной командой.
- Почему это проблема: CI-команда может незаметно менять файлы, стиль приложений расходится.
- Как исправить: root `prettier.config.mjs`, отдельные `lint` и `lint:fix`, root `format`/`format:check`.
- Трудозатраты: S.
- Приоритет: 🟡 Medium.

#### MONO-04. TypeScript strictness backend отключена

- Где: `apps/backend/tsconfig.json:14-19`.
- Что не так: `strictNullChecks`, `noImplicitAny`, casing и fallthrough checks отключены.
- Почему это проблема: backend-контракты и security-sensitive auth code получают меньше статических гарантий, чем frontend.
- Как исправить: общий base tsconfig и постепенное включение `strict`; сначала `forceConsistentCasingInFileNames` и `noFallthroughCasesInSwitch`, затем `noImplicitAny`, затем `strictNullChecks`.
- Трудозатраты: L.
- Приоритет: 🟡 Medium.

#### MONO-05. Нет workspace-циклов, но проверка не автоматизирована

- Где: весь `apps/frontend/src` и `apps/backend/src`.
- Состояние: локальная статическая проверка 157 файлов не нашла циклов; workspace-циклы невозможны, потому что внутренних пакетов пока нет.
- Как улучшить: после появления `packages/*` добавить `dependency-cruiser` с правилами `directions` → не импортируют другие `directions`, `shared` → не импортирует feature layers.
- Трудозатраты: S.
- Приоритет: 🟢 Low сейчас, 🟡 после появления packages.

### 4.2. NestJS backend

#### BE-01. Backend-модули разделены разумно; God module не обнаружен

- Где: `apps/backend/src/app.module.ts:15-43`, `apps/backend/src/core/core.module.ts:7-10`.
- Состояние: `AppModule` только собирает модули и глобальные providers; `CoreModule` не содержит product directions.
- Рекомендация: сохранить границы. Не объединять repositories/services в общий «BaseCrudService», потому что access-control правила доменные.
- Трудозатраты: отсутствуют.

#### BE-02. `AuthService` совмещает несколько use cases

- Где: `apps/backend/src/auth/auth.service.ts:31-315`.
- Что не так: регистрация, login, email confirmation, password reset, JWT и refresh-session orchestration находятся в одном сервисе.
- Почему это проблема: растёт связность, тестовые mocks становятся крупными, транзакционные границы размыты.
- Как исправить:
  - `RegistrationService`;
  - `LoginService`;
  - `EmailConfirmationService`;
  - `PasswordResetService`;
  - `AuthTokenService` для JWT/refresh response;
  - `AuthFacade` при необходимости оставить интерфейсом контроллера.
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### BE-03. `BlockPresetsService` совмещает CRUD и интерпретатор схемы полей

- Где: `apps/backend/src/directions/diagrams/block-presets/block-presets.service.ts:28-291`.
- Что не так: access control, CRUD, slug generation, field normalization и runtime-валидация node fields находятся вместе.
- Как исправить: вынести `BlockPresetSchemaValidator` (`validateNodeFields`, `assertFieldValueType`) и `BlockPresetFieldFactory` (`buildFields`).
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### BE-04. Последовательные Prisma writes масштабируются как O(nodes + edges + fields)

- Где:
  - `apps/backend/src/directions/diagrams/diagrams.repository.ts:70-105`;
  - `apps/backend/src/directions/diagrams/block-presets/block-presets.repository.ts:157-163`.
- Что не так: каждая нода, связь и поле создаётся отдельным awaited запросом внутри транзакции.
- Почему это проблема: длительные транзакции, лишние round trips, блокировки и деградация больших диаграмм.
- Как исправить:
  1. генерировать UUID на application side;
  2. построить client-id → DB-id до записи;
  3. использовать `createMany` для nodes, edges и fields;
  4. измерить latency на 100/500/1000 nodes.
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### BE-05. Классического read N+1 не найдено

- Где: repositories в `apps/backend/src/**`.
- Состояние: списки используют Prisma `include`/relation filters, а не запрос на каждый элемент.
- Риск: write-loop из BE-04 и bcrypt-loop из BE-06, но это не классический read N+1.
- Рекомендация: не вводить DataLoader или generic repository до появления GraphQL/read N+1.

#### BE-06. Принятие invitation выполняет bcrypt для всех pending invites email

- Где: `apps/backend/src/core/workspace-invitations/workspace-invitations.service.ts:78-100`.
- Что не так: сервис последовательно сравнивает токен с каждым bcrypt hash.
- Почему это проблема: CPU-cost растёт с числом приглашений; endpoint использует только глобальный rate limit.
- Как исправить: token формата `invitationId.secret`, lookup по UUID и одна bcrypt-проверка; альтернативно хранить SHA-256 token digest для случайного 256-bit токена.
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### BE-07. UUID route params не валидируются на HTTP boundary

- Где:
  - `apps/backend/src/core/workspaces/workspaces.controller.ts:65-111`;
  - `apps/backend/src/core/projects/projects.controller.ts:49-107`;
  - `apps/backend/src/directions/diagrams/diagrams.controller.ts:55-125`;
  - `apps/backend/src/directions/diagrams/block-presets/block-presets.controller.ts:48-144`.
- Что не так: параметры передаются как произвольные строки.
- Почему это проблема: malformed UUID может дойти до ORM и превратиться в 500 вместо контролируемого 400.
- Как исправить: общий `ParseUUIDPipe({ version: '7' })` либо UUID DTO/parameter decorator.
- Трудозатраты: S.
- Приоритет: 🔴 High.

#### BE-08. Swagger boilerplate повторяется во всех контроллерах

- Где: четыре контроллера выше и `apps/backend/src/auth/auth.controller.ts:60-68`.
- Что не так: `ApiBearerAuth`, 401/403/404 responses и request-user type копируются.
- Как исправить:
  - `@AuthenticatedApi(tags)` composite decorator;
  - общий `AuthenticatedRequest`;
  - response decorators по необходимости, не скрывая различия endpoint contracts.
- Трудозатраты: S.
- Приоритет: 🟢 Low.

#### BE-09. Параллельные create могут превращать unique conflict в 500

- Где:
  - `apps/backend/src/auth/auth.service.ts:51-71`;
  - `apps/backend/src/directions/diagrams/block-presets/block-presets.service.ts:82-102`.
- Что не так: check-then-create гоняется с уникальным индексом email/key; Prisma `P2002` централизованно не преобразуется.
- Как исправить: ловить ожидаемые Prisma error codes в repository/domain boundary и возвращать нейтральный auth response либо 409/повтор генерации key.
- Трудозатраты: S/M.
- Приоритет: 🟡 Medium.

### 4.3. React frontend

#### FE-01. `EditorPage` — God component

- Где: `apps/frontend/src/directions/diagrams/pages/EditorPage.tsx:1-1698`.
- Что не так: загрузка API, access resolution, palette, canvas gestures, selection, CRUD диаграмм, favorites, keyboard shortcuts, history orchestration и properties UI находятся в одном компоненте.
- Почему это проблема: любое изменение перерендеривает крупное дерево, callbacks нестабильны, тестирование затруднено, конфликтность изменений высокая.
- Как исправить: см. таблицу декомпозиции в разделе 5.1.
- Трудозатраты: L.
- Приоритет: 🟡 Medium, после фикса контрактов и тестового каркаса.

#### FE-02. Большие feature-компоненты смешивают data fetching и UI

- Где:
  - `apps/frontend/src/directions/diagrams/pages/WorkspaceBlockPresetsPage.tsx` — 359 строк;
  - `apps/frontend/src/modules/core/pages/WorkspaceProjectsPage.tsx` — 353 строки;
  - `apps/frontend/src/modules/core/pages/WorkspaceMembersPage.tsx` — 337 строк;
  - `apps/frontend/src/modules/core/MainOutlet.tsx` — 321 строк;
  - `apps/frontend/src/directions/diagrams/components/BlockPresetEditor.tsx` — 314 строк;
  - `apps/frontend/src/modules/core/components/CommandPalette.tsx` — 262 строки;
  - `apps/frontend/src/directions/diagrams/components/LabeledEdge.tsx` — 398 строк.
- Как исправить: разделить route container, query/mutation hooks и presentational sections; конкретное разбиение приведено ниже.
- Трудозатраты: M/L.
- Приоритет: 🟡 Medium.

#### FE-03. Нет единого server-state слоя

- Где:
  - `apps/frontend/src/modules/core/api.ts`;
  - `apps/frontend/src/directions/diagrams/api/blockPresets.ts`;
  - route pages с ручными `useEffect/useState/isLoading/error`.
- Что не так: HTTP transport общий, но cache, request deduplication, invalidation и cancellation реализуются вручную.
- Почему это проблема: повторные запросы workspaces/projects/presets, stale state, обновление unmounted components и много однотипного loading/error кода.
- Как исправить: добавить TanStack Query; API-модули оставить чистыми функциями, поверх создать `queries.ts`/`mutations.ts` внутри каждого модуля.
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### FE-04. Access token хранится в `localStorage` и логика хранения продублирована

- Где:
  - `apps/frontend/src/shared/api/http.ts:26-35`;
  - `apps/frontend/src/modules/auth/AuthProvider.tsx:11-25`.
- Что не так: один и тот же ключ и операции повторены; любой XSS получает долговечный bearer token.
- Почему это проблема: React escaping снижает XSS-риск, но не устраняет supply-chain/DOM XSS. Локальное хранение расширяет blast radius.
- Как исправить:
  1. держать access token только в памяти;
  2. при старте восстанавливать сессию через httpOnly refresh cookie;
  3. реализовать single-flight refresh, чтобы параллельные 401 не ротировали cookie несколько раз;
  4. если localStorage временно сохраняется — оставить один `tokenStorage` adapter и явно документировать риск.
- Трудозатраты: M.
- Приоритет: 🔴 High.

#### FE-05. Нет single-flight refresh

- Где: `apps/frontend/src/shared/api/http.ts:68-97`.
- Что не так: каждый параллельный 401 вызывает собственный `/auth/refresh`.
- Почему это проблема: после атомарной single-use rotation один запрос победит, остальные получат 401 и могут выбросить пользователя из сессии.
- Как исправить: module-level `refreshPromise`, к которой присоединяются все pending requests; очищать promise в `finally`.
- Трудозатраты: S.
- Приоритет: 🔴 High.

#### FE-06. Весь frontend собирается одним eager chunk

- Где:
  - `apps/frontend/src/app/router.tsx:5-9`;
  - `apps/frontend/src/modules/auth/routes.tsx:3-8`;
  - `apps/frontend/src/modules/core/routes.tsx:3-10`;
  - `apps/frontend/src/directions/diagrams/routes.tsx:3-7`.
- Что не так: route components импортируются статически. Существующая сборка содержит один JS-файл около 772 КБ.
- Почему это проблема: auth/login загружает React Flow, editor и прочий код, который не нужен до открытия диаграммы.
- Как исправить: `lazy()`/route `lazy` для auth, core settings и особенно diagrams editor; настроить bundle analyzer и budget.
- Трудозатраты: S/M.
- Приоритет: 🟡 Medium.

#### FE-07. `LabeledEdge` делает тяжёлое синхронное вычисление на каждом pointer move

- Где: `apps/frontend/src/directions/diagrams/components/LabeledEdge.tsx:20-21,163-185`.
- Что не так: для проекции курсора путь сэмплируется 121 раз на каждое событие движения.
- Почему это проблема: drag label может давать jank, особенно при большом числе edges и частых store updates.
- Как исправить: кешировать длину/lookup table при изменении path, throttle через `requestAnimationFrame`, измерить React Profiler до добавления `memo`.
- Трудозатраты: M.
- Приоритет: 🟢 Low до подтверждения профилированием.

#### FE-08. Мемоизацию следует добавлять по профилю, а не механически

- Состояние: `EditorPage` уже использует `useMemo/useCallback` для части операций, а Zustand selectors достаточно узкие.
- Рекомендация: сначала декомпозиция и Profiler; затем `memo` для palette items, properties sections и тяжёлых nodes/edges с доказанными лишними renders.
- Приоритет: 🟢 Low.

### 4.4. Общий код React + NestJS

#### SHARED-01. API-типы вручную зеркалируются и уже разошлись

- Где:
  - auth: `apps/frontend/src/modules/auth/types.ts` ↔ `apps/backend/src/auth/types/auth-response.type.ts` и DTO;
  - workspace/project/invitation: `apps/frontend/src/modules/core/types.ts` ↔ `apps/backend/src/core/**/dto`;
  - diagrams: `apps/frontend/src/directions/diagrams/types/editor.ts:22-69` ↔ `apps/backend/src/directions/diagrams/dto/diagram-response.dto.ts`;
  - presets: `apps/frontend/src/directions/diagrams/types/presets.ts` ↔ `apps/backend/src/directions/diagrams/block-presets/dto`.
- Почему это проблема: CRIT-01 показывает реальную цену ручной синхронизации.
- Как исправить, рекомендуемый вариант:
  1. backend остаётся источником OpenAPI;
  2. генерировать frontend types/client через `openapi-typescript` или Orval;
  3. добавить CI check, что generated output не устарел.
- Альтернатива: `packages/contracts` с framework-neutral schemas/types; Nest DTO adapters применяют `class-validator` отдельно.
- Не делать: импортировать decorated Nest DTO напрямую в browser bundle.
- Трудозатраты: M.
- Приоритет: 🔴 High.

#### SHARED-02. Enum/status/constants дублируются

- Где:
  - `WorkspaceRole`: Prisma enum и `apps/frontend/src/shared/types/roles.ts:3`;
  - `ProjectType`: Prisma enum и `apps/frontend/src/modules/core/types.ts:77-82`;
  - `BlockFieldType`: Prisma enum и `apps/frontend/src/directions/diagrams/types/presets.ts:3-10`;
  - auth status literals: backend type/DTO/service и frontend auth types.
- Как исправить: генерировать из API либо экспортировать literal schemas из `packages/contracts`; frontend permission helpers остаются во frontend и принимают общий role type.
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### SHARED-03. Валидацию нельзя бездумно «разделить» между клиентом и сервером

- Состояние: backend использует `class-validator`; frontend в основном полагается на HTML/manual checks.
- Рекомендация: backend-валидация остаётся обязательной. Для одинакового UX можно ввести Zod/Valibot schemas в `packages/contracts`, но server не должен доверять факту клиентской валидации.
- Трудозатраты: M/L.
- Приоритет: 🟢 Low после стабилизации контрактов.

#### SHARED-04. `normalizeEmail` дублируется только внутри backend

- Где:
  - `apps/backend/src/auth/auth.service.ts:312-314`;
  - `apps/backend/src/core/workspace-invitations/workspace-invitations.service.ts:113-115`.
- Как исправить: `apps/backend/src/common/normalization/normalize-email.ts`, не отдельный workspace `utils` package.
- Трудозатраты: S.
- Приоритет: 🟢 Low.

### 4.5. Производительность

#### PERF-01. Full replace диаграммы создаёт много запросов и удаляет все rows

- Где: `apps/backend/src/directions/diagrams/diagrams.repository.ts:53-125`.
- Риски: write amplification, длинная транзакция, новые DB UUID при каждом save, отсутствие optimistic concurrency.
- Как исправить:
  - сначала `createMany` по BE-04;
  - добавить `version`/`updatedAt` precondition, чтобы два редактора не перетирали изменения;
  - затем оценить diff-based update, если измерения покажут необходимость.
- Трудозатраты: M/L.
- Приоритет: 🟡 Medium.

#### PERF-02. Preview хранится как data URL в основной таблице и API-ответе

- Где:
  - `apps/backend/prisma/models/diagrams.prisma:10-11`;
  - `apps/backend/src/directions/diagrams/dto/update-diagram.dto.ts:134-141`.
- Исходная проблема аудита: DTO допускал до 5 млн символов base64, которые хранились в PostgreSQL и возвращались в списках диаграмм; стандартный JSON parser Express при этом мог отклонить payload раньше DTO-валидации.
- Статус после H8: transport и DTO согласованы — общий body limit равен `2 MiB`, PNG preview ограничен `512 KiB` после декодирования и размерами `400 × 300`, добавлены тесты `413` и preview validation. Хранение data URL в PostgreSQL и возврат preview в list response остаются среднесрочным долгом.
- Как исправить:
  1. ограничить dimensions и фактический размер;
  2. задать явный body limit, согласованный с контрактом, не делая его глобально чрезмерным;
  3. вынести preview в object storage и хранить URL/asset id;
  4. исключить тяжёлое поле из list query либо возвращать thumbnail URL.
- Трудозатраты: M/L.
- Приоритет: 🔴 High для согласования limits, 🟡 для object storage.

#### PERF-03. Redis сейчас не является обязательным

- Состояние: подтверждённых горячих read paths и измерений нагрузки нет.
- Рекомендация: сначала индексы, query timing и bulk writes. Позже возможен короткий cache системных block presets/categories; membership/access decisions кешировать только с надёжной invalidation.
- Приоритет: 🟢 Low.

### 4.6. Безопасность

#### SEC-01. CORS допускает опасную комбинацию динамического origin и credentials

- Где:
  - `apps/backend/src/main.ts:19-30,75-78`;
  - `apps/backend/.env.example:5`.
- Что не так: `CORS_ORIGIN=*` превращается в `origin: true`, то есть origin отражается, при этом `credentials: true`.
- Почему это проблема: конфигурационный пример подталкивает к credentialed cross-origin requests с любого origin.
- Как исправить: запретить `*` при credentials, валидировать список origins при старте, держать production allowlist.
- Трудозатраты: S.
- Приоритет: 🔴 High.

#### SEC-02. Helmet/CSP/security headers не видны в приложении или nginx

- Где:
  - `apps/backend/src/main.ts:66-96`;
  - `apps/frontend/nginx.conf:1-10`;
  - `apps/frontend/index.html:8-20`.
- Что не так: нет `helmet`, CSP, `nosniff`, referrer policy; inline theme script усложняет строгий CSP.
- Почему это проблема: defense-in-depth против XSS/clickjacking отсутствует в видимой конфигурации.
- Как исправить:
  - API: `helmet` с подходящими API headers, отключить `x-powered-by`;
  - frontend nginx/edge: CSP, `X-Content-Type-Options`, `Referrer-Policy`, permissions policy;
  - вынести theme bootstrap во внешний script либо использовать hash/nonce;
  - framing policy проектировать отдельно для будущего embed: нельзя одновременно запретить все frames и ожидать embed.
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### SEC-03. Swagger всегда публично включён

- Где: `apps/backend/src/main.ts:33-64,94`.
- Что не так: `/api/docs` и JSON contract доступны во всех окружениях.
- Почему это проблема: увеличивается поверхность разведки и подключается Swagger UI в production.
- Как исправить: `SWAGGER_ENABLED`, default false в production; contract generation оставить отдельной CI-командой.
- Трудозатраты: S.
- Приоритет: 🟡 Medium.

#### SEC-04. JWT-конфигурация дублируется и не валидируется централизованно

- Где:
  - `apps/backend/src/auth/auth.module.ts:11-25`;
  - `apps/backend/src/auth/strategies/jwt.strategy.ts:10-21`.
- Что не так: секрет читается дважды, нет env schema, явных algorithm/issuer/audience.
- Как исправить: `ConfigModule` с validated schema, async JwtModule config, явные `HS256`, issuer/audience и минимальная длина secret.
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### SEC-05. `PublicUser = Omit<User, 'passwordHash'>` небезопасен при развитии модели

- Где: `apps/backend/src/core/users/types/user-public.type.ts:1-4`.
- Что не так: любое новое поле Prisma User автоматически станет публичным, если разработчик не вспомнит обновить omit.
- Как исправить: явный `Pick`/ручной DTO и Prisma `select` только разрешённых полей.
- Трудозатраты: S.
- Приоритет: 🔴 High.

#### SEC-06. Plaintext verification/invitation tokens возвращаются в JSON

- Где:
  - `apps/backend/src/auth/auth.service.ts:243-279`;
  - `apps/backend/src/core/workspace-invitations/workspace-invitations.service.ts:51-54`;
  - это явно отмечено как temporary MVP в документации backend.
- Состояние: осознанный MVP debt, не скрытая уязвимость.
- Как исправить до production: email sender, убрать токены из response DTO и логов, сохранить neutral responses.
- Трудозатраты: L.
- Приоритет: 🔴 High перед production.

#### SEC-07. Bruno/API collection кладёт пароль в query string и не соответствует DTO

- Где:
  - `apps/backend/backend-collection/Auth/Login.yml:6-15`;
  - обе registration collections на строках `6-15`.
- Что не так: email/password передаются в URL, хотя controllers ожидают JSON body; query может попасть в proxy/browser/request logs.
- Как исправить: JSON body, безопасные demo credentials, добавить актуальные assertions.
- Трудозатраты: S.
- Приоритет: 🔴 High.

#### SEC-08. Docker runtime запускается root-пользователем

- Где:
  - `apps/backend/Dockerfile:29-41`;
  - `apps/frontend/Dockerfile:29-34`.
- Как исправить: backend — non-root user и read-only filesystem где возможно; nginx image — unprivileged вариант либо явная hardening-конфигурация.
- Трудозатраты: M.
- Приоритет: 🟢 Low до production hardening.

### 4.7. Тесты и качество

#### TEST-01. Backend test suite красный

- Где:
  - `apps/backend/src/directions/diagrams/block-presets/block-presets.service.spec.ts:50-54`;
  - `apps/backend/src/directions/diagrams/diagrams.service.spec.ts:50-56`.
- Результат: mocks не содержат `findManyForWorkspaceWithFavorites` и `projectsService.touch`.
- Почему это проблема: root `pnpm test` не является рабочим quality gate.
- Как исправить: обновить mocks и добавить assertions для новых side effects.
- Трудозатраты: S.
- Приоритет: 🔴 High.

#### TEST-02. Backend lint красный

- Где: `apps/backend/src/core/projects/dto/create-project.dto.ts:2`.
- Что не так: неиспользуемый `ApiProperty`.
- Как исправить: удалить импорт; затем сделать CI lint немутирующим.
- Трудозатраты: S.
- Приоритет: 🔴 High.

#### TEST-03. Frontend не имеет unit test runner

- Где: `apps/frontend/package.json:6-12`, весь `apps/frontend/src`.
- Что не так: нет Vitest/RTL и unit-тестов.
- Как исправить:
  - Vitest + React Testing Library;
  - unit tests mapper/store/hooks;
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### TEST-04. Нет CI и pre-commit quality gates

- Где: в репозитории отсутствуют `.github/workflows`, `.husky`, lint-staged config.
- Как исправить:
  - CI: frozen install, typecheck, lint, unit, build, audit report;
  - Husky + lint-staged только для быстрых staged checks;
  - полный test/build оставить CI/pre-push, чтобы commit не был мучительно медленным.
- Трудозатраты: M.
- Приоритет: 🟡 Medium.

#### TEST-05. Инструкции docs противоречат фактической структуре

- Где:
  - `AGENTS.md:38-49` требует только `README.md` и папки в корне `docs`;
  - `docs/README.md:30` ссылается на `docs/backlog.md`.
- Почему это проблема: агент не может одновременно соблюдать оба правила.
- Как исправить: отдельным подтверждённым решением либо перенести backlog в папку, либо уточнить исключение в `AGENTS.md` и синхронно в `CLAUDE.md`.
- Трудозатраты: S.
- Приоритет: 🟡 Medium.

## 5. Декомпозиция и вынос дублирования

### 5.1. Файл/модуль/компонент → на что разбить

| Текущий путь | Предлагаемое разбиение | Цель |
|---|---|---|
| `apps/frontend/src/directions/diagrams/pages/EditorPage.tsx` | `EditorPage`, `EditorHeader`, `EditorSidebar`, `EditorPropertiesPanel`, `EditorContextMenu`; hooks `useEditorLoader`, `useEditorAccess`, `useDiagramCrud`, `usePresetPalette`, `useEditorKeyboardShortcuts`, `useCanvasClipboard`, `useFlowSteps` | Уменьшить 1698-строчный God component и локализовать rerenders |
| `apps/frontend/src/directions/diagrams/components/LabeledEdge.tsx` | `LabeledEdge`, `EdgeLabel`, `EdgeWaypointHandles`, `usePathProjection`, `edgeGeometry.ts` | Отделить геометрию, pointer lifecycle и JSX |
| `apps/frontend/src/modules/core/MainOutlet.tsx` | `MainOutlet`, `WorkspaceSwitcher`, `MainNavigation`, `CreateWorkspaceDialog`; query hook | Разделить shell, server state и диалоги |
| `apps/frontend/src/modules/core/pages/WorkspaceProjectsPage.tsx` | route container, `ProjectGrid`, `ProjectCard`, `ProjectDialogs`, `useOpenProject` | Убрать повтор открытия/создания первой диаграммы |
| `apps/frontend/src/modules/core/pages/WorkspaceMembersPage.tsx` | route container, `InvitationForm`, `MembersList`, `PendingInvitations`; queries/mutations | Изолировать permissions и async state |
| `apps/frontend/src/directions/diagrams/pages/WorkspaceBlockPresetsPage.tsx` | route container, `PresetList`, `PresetEditorDialog`; queries/mutations | Упростить CRUD и cache invalidation |
| `apps/frontend/src/directions/diagrams/components/BlockPresetEditor.tsx` | `PresetBasicsForm`, `PresetFieldsEditor`, `PresetFieldRow` | Упростить форму и тестирование validation UX |
| `apps/backend/src/auth/auth.service.ts` | services регистрации, login, confirmation, password reset и token issuance | Явные use cases и транзакции |
| `apps/backend/src/auth/auth.controller.ts` | оставить controller, вынести `RefreshCookieService` и composite Swagger decorators | Убрать cookie/security boilerplate из HTTP handlers |
| `apps/backend/src/directions/diagrams/block-presets/block-presets.service.ts` | CRUD service, `BlockPresetSchemaValidator`, `BlockPresetFieldFactory` | Разделить domain validation и persistence orchestration |
| `apps/backend/src/directions/diagrams/diagrams.repository.ts` | repository + pure payload mapper/id allocator | Подготовить bulk writes и тесты без БД |

### 5.2. Дублирующийся код → куда вынести

| Что дублируется | Все основные места | Куда вынести |
|---|---|---|
| Auth response/payload types и status literals | frontend `modules/auth/types.ts`; backend `auth/types`, DTO и service | Генерируемый OpenAPI client либо `packages/contracts` |
| Workspace/Project/Invitation contracts | frontend `modules/core/types.ts`; backend `core/**/dto` | Генерируемый OpenAPI client либо `packages/contracts` |
| Diagram API entities/payload | frontend `directions/diagrams/types/editor.ts`, `api/diagrams.ts`; backend diagram DTO | Contract package/generated client; canvas-only types оставить frontend |
| `WorkspaceRole`, `ProjectType`, `BlockFieldType` | Prisma enums и frontend literal unions | Generated API types или framework-neutral contract schemas |
| Access role combinations | backend services и frontend `shared/types/roles.ts` | Backend policy constants внутри backend; frontend helpers поверх общего role type. Не считать frontend policy security boundary |
| Access-token storage key и операции | `shared/api/http.ts`, `modules/auth/AuthProvider.tsx` | `modules/auth/token-runtime.ts`; предпочтительно memory-only |
| Открыть первую диаграмму или создать `Untitled 1` | `WorkspaceProjectsPage.tsx`, `CommandPalette.tsx` | `modules/core/hooks/useOpenProject.ts` или domain action |
| Loading/error/query lifecycle | core pages, MainOutlet, presets page, Editor loader | TanStack Query hooks по модулям |
| `AuthenticatedRequest` | backend controllers | `apps/backend/src/auth/types/authenticated-request.type.ts` |
| Swagger auth/error decorators | backend controllers | `apps/backend/src/common/swagger/authenticated-api.decorator.ts` |
| `normalizeEmail` | AuthService, WorkspaceInvitationsService | `apps/backend/src/common/normalization/normalize-email.ts` |
| Поле preview и diagram mapping | ручные frontend/backend contracts | API contract + отдельный frontend mapper; не переносить React Flow types на backend |

### 5.3. Предлагаемая финальная структура

Переименование `apps/frontend` → `apps/web` и `apps/backend` → `apps/api` не рекомендуется: текущие названия закреплены в документации и сами по себе не создают долг.

```text
apps/
  backend/
    src/
      auth/
      common/
        normalization/
        swagger/
      core/
      directions/
        diagrams/
      prisma/
    test/
  frontend/
    src/
      app/
      modules/
        auth/
        core/
      directions/
        diagrams/
      shared/
        api/
        canvas/
        lib/
        ui/

packages/
  contracts/            # OpenAPI-generated или framework-neutral API contracts
  config-eslint/        # общий flat ESLint config
  config-typescript/    # base/node/react tsconfig
  ui/                   # только после появления второго React consumer
  utils/                # только реально isomorphic pure helpers, не свалка

tooling/
  dependency-cruiser/
  scripts/
```

Правила:

- зависимости приложений на packages объявляются как `workspace:*`;
- `contracts` не зависит от Nest, Prisma, React или browser globals;
- `ui` не знает о business directions;
- feature-specific hooks/components остаются в приложении;
- пустые пакеты «на будущее» не создавать.

## 6. План по приоритетам

### 🔴 High priority — ближайшая неделя

| Статус | ID | Действие | Конкретный результат | Effort |
|---|---|---|---|---|
| ✅ Завершено | H1 | Исправить invitation contract | Единые `{ token }` и `{ workspaceId }` | S |
| ✅ Завершено | H2 | Закрыть localStorage leak | Никакого fallback на 401/403/404; отключить persistence чувствительных схем | S |
| ✅ Завершено | H3 | Сделать token/code consumption атомарным | Одна refresh rotation, single-use verification codes | M |
| ✅ Завершено | H4 | Исправить auth frontend runtime | Memory-only access token и single-flight refresh | M |
| ✅ Завершено | H5 | Восстановить quality gate | 63/63 backend tests, lint без ошибок, рабочий root test | S |
| ✅ Завершено | H7 | Закрыть простые backend boundary risks | UUID pipes, explicit public user select, безопасный CORS | S |
| ✅ Завершено | H8 | Согласовать body/preview limits | JSON body до 2 MiB; PNG preview до 512 KiB и 400×300; тесты 413/validation | S/M |
| ✅ Завершено | H9 | Обновить уязвимые зависимости | Чистый production audit; Vite 6.4.3, Nest 11.1.27 и patched transitive overrides | M |
| ⬜ Не начато | H10 | Убрать plaintext tokens до production | Email sender и neutral responses; если production не близко — создать обязательный release blocker | L |
| ⬜ Не начато | H11 | Исправить API collections | JSON body без password в URL | S |

### 🟡 Medium priority — в течение месяца

| ID | Действие | Конкретный результат | Effort |
|---|---|---|---|
| M1 | Ввести contract generation | OpenAPI-generated frontend types/client и CI drift check | M |
| M2 | Декомпозировать EditorPage | Route container + hooks + 4–6 UI sections | L |
| M3 | Ввести TanStack Query | Query keys, cache/invalidation и cancellation по модулям | M |
| M4 | Оптимизировать Prisma writes | `createMany`, короткие транзакции, benchmark | M |
| M5 | Добавить optimistic concurrency | `version`/`updatedAt` precondition при сохранении диаграммы | M |
| M6 | Добавить route-level code splitting | Отдельный editor chunk и bundle budget | S/M |
| M7 | Унифицировать toolchain | packages/config, pnpm catalog, lint vs lint:fix | M |
| M8 | Усилить HTTP baseline | Helmet, production Swagger flag, frontend headers/CSP plan | M |
| M9 | Настроить CI и Husky/lint-staged | Быстрый pre-commit и полный CI pipeline | M |
| M10 | Разбить backend use cases | Auth и block preset validator decomposition | M |
| M11 | Исправить docs rule conflict | Согласованная структура backlog, синхронные AGENTS/CLAUDE | S |

### 🟢 Low priority — по возможности и по измерениям

| ID | Действие | Условие | Effort |
|---|---|---|---|
| L1 | Извлечь `packages/ui` | Появился второй React consumer или отдельный versioned design system | M/L |
| L2 | Добавить Redis | Метрики показывают hot reads; есть корректная invalidation | M/L |
| L3 | Оптимизировать LabeledEdge | React Profiler подтверждает jank | M |
| L4 | Добавить Nx/Turborepo | CI build time стал заметным и packages/tasks выросли | M |
| L5 | Docker hardening | Перед production deployment | M |
| L6 | Усилить backend strict TS | После стабилизации контрактов и тестов | L |
| L7 | Composite Swagger decorators | После contract generation, чтобы не скрыть текущие различия | S |

## 7. Рекомендации по инструментам

### jscpd / similarity

- Добавить `jscpd` как root devDependency.
- Проверять `apps/**/src` и будущие `packages/**/src`.
- Исключить `generated`, `dist`, migrations, lockfile и shadcn-generated primitives.
- Начать с report-only и baseline; не блокировать CI на маленьких совпадениях JSX/decorators.
- Основные ожидаемые цели: auth forms, page loading/error flows, Swagger decorators, project-opening flow.

### dependency-cruiser / madge

- Предпочтителен `dependency-cruiser`, потому что кроме циклов он может запретить архитектурные направления импортов.
- Минимальные правила:
  - frontend `shared` не импортирует `modules`/`directions`;
  - frontend directions не импортируют другие directions;
  - backend `core` не импортирует product directions;
  - `packages/contracts` не импортирует apps/frameworks;
  - no circular dependencies.
- `madge` можно оставить быстрой визуальной диагностикой.

### pnpm audit / knip

- `pnpm audit --prod` запускать в CI и хранить triage; не использовать автоматический force-upgrade.
- `knip` настроить на оба apps, Nest entrypoint, Vite entrypoint, Prisma config и generated code exclusions.
- Сначала исправить классификацию frontend build dependencies: иначе production report зашумлён dev tooling.

### Nx / Turborepo

- Сейчас два приложения и нет shared packages; миграция на Nx не окупится.
- После появления `contracts/config/ui` разумнее начать с Turborepo: небольшая конфигурация, task graph и remote cache.
- До этого достаточно `pnpm -r --workspace-concurrency`, CI cache pnpm store и корректных package scripts.
- Nx рассматривать только если нужны generators, affected graph, ownership boundaries и много приложений/пакетов.

### Husky + lint-staged

- Pre-commit:
  - ESLint только staged TS/TSX без `--fix` либо с осознанным staged fix;
  - Prettier только staged поддерживаемых файлов;
  - не запускать весь Jest/build.
- CI:
  - `pnpm install --frozen-lockfile`;
  - typecheck;
  - lint;
  - unit tests;
  - production build;
  - audit/knip/dependency-cruiser.

### Bundle analysis и performance

- `rollup-plugin-visualizer` для production report.
- Bundle budget: initial JS и отдельный editor chunk.
- React DevTools Profiler для Editor/edges.
- Prisma query logging только в controlled development/benchmark, без PII и secrets.

## 8. Что не следует делать

- Не переносить все зависимости в root `package.json`: это скрывает реальных владельцев runtime dependencies.
- Не создавать generic CRUD repository/base service: access-control и транзакционные правила здесь доменные.
- Не импортировать Nest DTO с decorators во frontend.
- Не создавать `packages/ui`/`packages/utils` пустыми «про запас».
- Не добавлять `memo/useMemo/useCallback` повсеместно без профиля.
- Не вводить Redis, Nx или микросервисы до измеримой потребности.
- Не выполнять большой Editor refactor до исправления контрактов и стабилизации quality gate.

## 9. Рекомендуемый порядок реализации

1. ✅ Исправить invitation contract и падающие tests/lint.
2. ✅ Закрыть localStorage fallback и перейти к single-flight auth refresh.
3. ✅ Сделать refresh/code consumption атомарным.
4. ✅ Исправить CORS, UUID validation, PublicUser select и body/preview limits.
5. ✅ Обновить уязвимые production-зависимости с regression tests.
6. ⬜ Ввести generated API contracts.
7. ⬜ Декомпозировать EditorPage без изменения поведения.
8. ⬜ Ввести TanStack Query и route code splitting.
9. ⬜ Оптимизировать Prisma bulk writes и добавить concurrency/versioning.
10. ⬜ Унифицировать toolchain и добавить CI/pre-commit.
11. ⬜ Возвращаться к UI package, Redis и task orchestrator только по фактической потребности.
