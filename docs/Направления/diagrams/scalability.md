<!-- Фиксирует архитектурное решение и этапы снижения связанности System Atlas. -->

# Масштабируемость модульного монолита

Этот документ хранит аудит связанности текущего направления `diagrams` и план подготовки System Atlas к добавлению новых продуктовых направлений без большого изменения существующего `core`.

Связанные документы:

- [README.md](README.md) — обзор и навигация направления;
- [frontend.md](frontend.md) — frontend-решения `diagrams`;
- [backend.md](backend.md) — backend-решения `diagrams`;
- [business.md](business.md) — продуктовые решения направления;
- [../../../AGENTS.md](../../../AGENTS.md) — общие архитектурные правила монорепозитория.

## Статус

Решение принято 2026-07-26.

Работы выполняются поэтапно. Каждый этап должен оставлять приложение в рабочем состоянии, сопровождаться релевантными тестами и завершаться отдельным проверяемым изменением.

## Принятое решение

> System Atlas остаётся модульным монолитом, но каждое продуктовое направление подключается через явный контракт. `core` владеет workspace, project и access control, но не знает, как создавать, открывать и отображать содержимое конкретного направления. `ProjectType` является обязательным backend-инвариантом. Границы модулей проверяются автоматически, а не только документацией.

Цель — не переход к микросервисам. Цель — получить независимые direction modules внутри одного frontend и одного backend приложения, чтобы новое направление добавлялось через composition root и собственные контракты.

Целевое направление зависимостей:

```text
app composition
  ├── auth
  ├── core
  └── directions
        ├── diagrams
        ├── system-map
        ├── infrastructure
        └── ...

directions → core contracts + shared
core       → shared
shared     → внешние библиотеки и общие технические примитивы
```

Запрещённые зависимости:

```text
core   -X→ конкретное direction
shared -X→ core или direction
direction A -X→ direction B
```

## Исходный аудит

### Frontend

Сильные стороны:

- верхнеуровневое разделение на `app`, `modules`, `directions` и `shared`;
- отдельные route trees и lazy loading;
- внутреннее деление `diagrams` по продуктовым зонам;
- канонический editor store и тестируемая чистая логика;
- общий `AtlasCanvas` без бизнес-логики направления.

Основные риски:

- общий экран проектов для любого `ProjectType` загружает diagrams и открывает diagram editor;
- `modules/core/routes.tsx` напрямую монтирует страницы `diagrams`;
- diagram CRUD находится в `modules/core/api.ts`;
- внутри `diagrams` есть двунаправленные зависимости `core ↔ canvas ↔ editor`;
- крупные editor-файлы концентрируют много причин для изменения;
- frontend API-типы вручную дублируют backend DTO;
- архитектурные границы не проверяются lint/CI;
- unit-тесты чистой логики есть, но component, route integration и E2E покрытия нет;
- карточки проектов выполняют отдельный запрос diagrams для каждого проекта.

### Backend

Сильные стороны:

- модульный монолит Nest с разделением controller, service и repository;
- `core` и `directions/diagrams` разделены на уровне кода и database schemas;
- permissions и project access централизованы;
- критические операции используют транзакции и optimistic locking;
- бизнес-логика покрыта unit и repository-тестами.

Основные риски:

- diagram можно создать внутри проекта любого `ProjectType`;
- `AppModule` подключает одновременно агрегирующий `DiagramsModule` и его внутренний `BlockPresetsModule`;
- generated Prisma enums используются как domain/API типы;
- frontend и backend контракты синхронизируются вручную;
- backend TypeScript работает без `strictNullChecks` и `noImplicitAny`;
- нет полного E2E-набора собранного `AppModule`.

## Этапы

### Этап 1. Frontend contract направления

Статус: реализован 2026-07-26.

Зоны:

- `frontend/app`;
- `frontend/modules/core`;
- `frontend/directions/diagrams`;
- frontend tests;
- документация.

Результат:

- composition root регистрирует определения направлений;
- `core` использует контракт для create/open/card behavior;
- `core` не импортирует конкретные страницы или API `diagrams`;
- не реализованный `ProjectType` не открывается как diagram;
- workspace settings routes направления подключаются через route contribution;
- diagram CRUD принадлежит `directions/diagrams`.

Проверка:

- unit-тест registry и определения `diagrams`;
- отсутствие импортов `@/directions/*` из `modules/core`;
- frontend tests и production build.

### Этап 2. Внутренние границы frontend `diagrams`

Статус: реализован 2026-07-26.

Зоны:

- `directions/diagrams/core`;
- `directions/diagrams/canvas`;
- `directions/diagrams/editor`;
- frontend lint и tests.

Результат:

- `core` хранит каноническую модель и не зависит от canvas;
- canvas не импортирует editor store и editor-only helpers;
- editor связывает canvas с изменяемым состоянием через props, callbacks или узкий context;
- mapper и actions декомпозируются по типам элементов по мере изменения кода.

Проверка:

- автоматические import-boundary rules;
- существующие editor tests;
- component tests для editable и read-only canvas.

Реализация:

- канонические frame-токены и размеры перенесены из визуального canvas config в `core/model/diagramMetadata.ts`;
- canvas-компоненты используют `CanvasActions` с операциями `updateNodes` и `takeSnapshot`, не импортируя глобальный editor store;
- editor подключает store через `editorCanvasActions`, а public viewer — явный read-only adapter;
- контракт `AlignmentGuide` принадлежит canvas, editor-only snapping лишь вычисляет его значения;
- ESLint запрещает зависимости `diagrams/core → feature/UI submodules` и `diagrams/canvas → editor`;
- adapter и обе композиции canvas (`editable`/`read-only`) покрыты автоматическими тестами.

### Этап 3. Backend contract направления

Статус: реализован 2026-07-26.

Зоны:

- `backend/core/projects`;
- `backend/directions/diagrams`;
- `backend/app.module`;
- Prisma при необходимости;
- backend tests.

Результат:

- `ProjectType` проверяется перед direction-specific операцией;
- diagram нельзя создать или прочитать как содержимое проекта другого типа;
- `AppModule` подключает только агрегирующий `DiagramsModule`;
- внутренние modules направления скрыты за `DiagramsModule`.

Проверка:

- regression tests на несовместимый тип проекта;
- module boot test;
- backend tests.

Реализация:

- `DiagramsService` проверяет `ProjectType.DIAGRAM` после общей проверки access/permission, используя тот же загруженный project без дополнительного запроса;
- create/list для проекта другого типа возвращают `404` и не обращаются к diagram repository;
- приватные, публичные и workspace-scoped repository reads дополнительно фильтруют связь по `project.type = DIAGRAM`, скрывая неконсистентные legacy-данные;
- `AppModule` импортирует только `DiagramsModule`, а `BlockPresetsModule` остаётся внутренней зависимостью направления;
- boot/composition test поднимает корневой Nest module с infrastructure stub и проверяет доступность `DiagramsService` через агрегатор.

### Этап 4. API contracts и интеграционные тесты

Статус: реализован 2026-07-26.

Зоны:

- backend OpenAPI DTO;
- frontend API clients;
- CI;
- frontend/backend integration tests.

Результат:

- frontend response/request types генерируются из OpenAPI или проверяются contract-тестом;
- изменение backend DTO не может незаметно оставить устаревший frontend тип;
- основной create/open flow каждого направления проверяется интеграционно.

Проверка:

- contract generation/check в CI;
- frontend route integration tests;
- backend E2E happy paths.

Реализация:

- backend собирает детерминированный `openapi/openapi.json` из полного `AppModule` без HTTP listener и подключения к PostgreSQL;
- frontend-файл `shared/api/generated/openapi.ts` генерируется из сохранённой OpenAPI-схемы;
- request/response типы diagrams выводятся из конкретных path + method contracts, а ручные копии DTO удалены;
- `pnpm contracts:check` падает, если backend OpenAPI JSON или сгенерированные frontend-типы устарели;
- CI запускает проверку контрактов до lint, tests и build;
- HTTP contract test поднимает собранный `AppModule` с infrastructure stubs и проверяет create/open flow через реальные routes, guards override, UUIDv7 parsing и validation pipe;
- синхронизация выявила и устранила неполную Swagger-схему полей публикации диаграммы.

### Этап 5. Производительность списка проектов

Статус: реализован 2026-07-26.

Зоны:

- backend projects API;
- frontend workspace projects page;
- direction contract.

Результат:

- список проектов возвращает direction-neutral card summary одним запросом или batched endpoint;
- количество запросов не растёт линейно с количеством проектов;
- direction-specific preview не протекает в общий `core` контракт.

Проверка:

- API/repository tests;
- frontend test карточек нескольких project types;
- ручная проверка количества network requests.

Реализация:

- direction contract заменил `loadCard(project)` на `loadCards(projects)`, а общий helper группирует проекты по направлению;
- `WorkspaceProjectsPage` выполняет не более одного card-data запроса на зарегистрированное направление, а не по запросу на каждый проект;
- diagrams владеет batch endpoint `GET /workspaces/:workspaceId/diagram-project-card-summaries`;
- endpoint одним repository-вызовом возвращает `projectId`, preview первой диаграммы и количество диаграмм для всех доступных `DIAGRAM`-проектов;
- backend `projects` и frontend `modules/core` не импортируют diagram DTO: направление адаптирует OpenAPI-ответ к нейтральному `ProjectCardData`;
- repository, service, HTTP contract и frontend multi-direction tests фиксируют фильтры доступа и постоянное число запросов.

### Этап 6. Проверка новым направлением

Статус: реализован 2026-07-26. Программа масштабируемости завершена.

Зоны:

- минимальный тестовый direction module;
- frontend/backend composition roots;
- documentation map.

Результат:

- новое направление подключается без изменения внутренних файлов `core`;
- направление владеет своими routes, API, project content и card behavior;
- межмодульные import rules не нарушаются.

Это критерий завершения текущей программы масштабируемости.

Реализация:

- `SYSTEM_MAP` подключён как минимальный architecture probe, не как новый продуктовый MVP;
- frontend-модуль владеет `projectDirection` definition, batch-card adapter, OpenAPI-derived API, route tree и project content screen;
- backend-модуль владеет controller/service/DTO, проверяет общий project access и обязательный `ProjectType.SYSTEM_MAP`;
- frontend composition root регистрирует definition и route, backend `AppModule` — только агрегирующий `SystemMapModule`;
- внутренние файлы `modules/core` и backend core не изменялись для подключения направления;
- app composition, access/type boundary, HTTP routes, batch cards и OpenAPI contracts покрыты тестами;
- persistent system-map entities, canvas и редактор намеренно не добавлялись: текущий продуктовый фокус `diagrams` не изменён.

## Не делаем

- не разделяем приложение на микросервисы заранее;
- не проводим большой одномоментный rewrite редактора;
- не создаём универсальную plugin-платформу до появления второго реального направления;
- не переносим бизнес-логику access control на frontend;
- не ослабляем security-first правила ради упрощения интеграции модулей.
