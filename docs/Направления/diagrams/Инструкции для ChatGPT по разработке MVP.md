# Инструкции для ChatGPT по разработке MVP

Коротко о ситуации: этот файл нужен как готовый промпт/техническое задание для ChatGPT или другого AI-кодера, чтобы он написал MVP System Atlas в текущем фокусе: публичные payment flow схемы для документаций.

Связанные файлы:

- [README.md](README.md) - описание направления публичных схем.
- [business.md](business.md) - бизнесовые решения и MVP-фокус.
- [frontend.md](frontend.md) - frontend-решения направления.
- [backend.md](backend.md) - backend-решения направления.
- [../../README.md](../../README.md) - цель проекта и верхнеуровневое описание.

---

# 1. Готовые промпты

Backend и frontend будут разрабатываться отдельно, поэтому промпты разделены. Сначала лучше стабилизировать backend API contract, затем строить frontend поверх него.

---

## 1.1. Backend prompt

```text
Ты senior backend engineer и product-minded разработчик. Нужно создать backend MVP проекта System Atlas.

System Atlas в текущем MVP - это web app для создания публичных payment flow схем, которые можно встроить в техническую документацию через iframe.

Backend отвечает за:
- REST API;
- PostgreSQL;
- Docker;
- auth для зарегистрированных пользователей;
- payment flow templates;
- diagrams;
- nodes;
- edges;
- canvas layout;
- publishing;
- public embed data.

Frontend будет отдельным проектом и будет обращаться к backend через REST API. Не пиши frontend-код в backend-проекте.

Главная цель backend MVP:
Дать API, через которое frontend может создать payment flow диаграмму из шаблона, сохранить изменения, опубликовать схему и получить данные для public iframe viewer.

Первый пользователь:
Крупные платежные системы и платежные платформы, например Freedom Pay, Stripe и похожие компании.

Первый use case:
One-stage card payment / immediate capture flow с optional 3DS и webhook status update.

Стек:
- Backend: Node.js + TypeScript.
- Database: PostgreSQL.
- ORM: Prisma или Drizzle.
- API: REST.
- Auth: регистрация обязательна; guest mode не входит в MVP и текущий roadmap.
- Backend и вся backend-инфраструктура должны разворачиваться внутри Docker.
- Нужно добавить `docker-compose.yml` для backend, PostgreSQL и всех backend-зависимостей.

Backend architecture:
- Backend должен быть модульным монолитом.
- Не делай микросервисы.
- Используй структуру controller -> service -> repository.
- Не храни всю диаграмму одним JSON внутри Diagram.
- Diagram, nodes, edges и canvas layout должны быть отдельными частями модели.

Backend modules:
- diagrams: контейнер схемы, title, publicId, isPublic, branding, ownership через project/workspace.
- nodes: смысловые блоки схемы.
- edges: смысловые связи между блоками.
- canvas: расположение блоков и viewport.
- templates: генерация стартового payment flow шаблона.
- publishing: публикация схемы и генерация publicId.
- embeds: read-only public/iframe представление.

Модель данных:

Используй нормализованную модель данных. Не храни nodes и edges как JSON внутри Diagram.

diagrams:
- id
- publicId
- title
- description
- isPublic
- brandingEnabled
- createdAt
- updatedAt

diagram_nodes:
- id
- diagramId
- type
- label
- description
- metadataJson
- createdAt
- updatedAt

diagram_edges:
- id
- diagramId
- sourceNodeId
- targetNodeId
- label
- type
- optional
- metadataJson
- createdAt
- updatedAt

diagram_canvas_layouts:
- id
- diagramId
- nodePositionsJson
- edgeLayoutJson
- viewportJson
- createdAt
- updatedAt

Для MVP можно хранить layout как JSON внутри diagram_canvas_layouts, но nodes и edges должны быть отдельными таблицами.

API:
- POST /api/diagrams/from-template
- GET /api/diagrams/:id
- PATCH /api/diagrams/:id
- PATCH /api/diagrams/:id/content
- POST /api/diagrams/:id/publish
- GET /api/public/diagrams/:publicId
- GET /api/embeds/diagrams/:publicId

Не обязательно делать публичные CRUD endpoints для nodes и edges в MVP. Можно сохранять содержимое диаграммы через PATCH /api/diagrams/:id/content, но внутри backend раскладывать данные по nodes, edges и canvas.

Первый шаблон payment flow:
Название: One-stage card payment / immediate capture.

Блоки шаблона:
- Customer
- Merchant Frontend / Checkout Page
- Merchant Backend
- Payment API
- Bank / Card Network
- 3DS Provider / Issuer ACS
- Webhook Endpoint
- Merchant Database / Order System

Связи шаблона:
1. Customer -> Merchant Frontend / Checkout Page: Start checkout
2. Merchant Frontend / Checkout Page -> Merchant Backend: Create payment
3. Merchant Backend -> Payment API: POST /payments
4. Payment API -> Bank / Card Network: Authorize / capture
5. Bank / Card Network -> 3DS Provider / Issuer ACS: 3DS challenge, optional
6. Bank / Card Network -> Payment API: Payment status
7. Payment API -> Webhook Endpoint: Webhook: payment.succeeded / payment.failed
8. Webhook Endpoint -> Merchant Database / Order System: Update order status
9. Merchant Backend -> Merchant Frontend / Checkout Page: Show payment result

Важные решения по шаблону:
- 3DS показывать как optional branch.
- Bank / Card Network показывать одним блоком, не разделять issuer/acquirer/network.
- Failed payment path показывать минимально через webhook/status label.

Docker / infrastructure requirements:
- Backend должен запускаться в Docker container.
- PostgreSQL должен запускаться через Docker Compose.
- Все backend-зависимости должны быть описаны в `docker-compose.yml`.
- Должен быть `.env.example` с переменными окружения.
- Backend должен читать `DATABASE_URL` и другие настройки из env.
- Команда запуска backend-инфраструктуры должна быть простой, например: `docker compose up`.
- README проекта должен объяснять запуск через Docker.

Backend docs:
- Добавь `AGENTS.md` или `BACKEND_AGENTS.md`.
- Добавь `README.md`.
- Добавь `docs/API.md`.
- Добавь `docs/DECISIONS.md`.
- Добавь `docs/TODO.md`.

Что не делать в backend MVP:
- Не делать регистрацию обязательной.
- Не делать роли и команды.
- Не делать версии схем.
- Не делать billing.
- Не делать analytics.
- Не делать private diagrams.
- Не делать realtime.
- Не делать GraphQL.
- Не делать микросервисы.

Критерии готовности backend MVP:
1. Backend запускается через Docker Compose.
2. PostgreSQL запускается через Docker Compose.
3. Есть миграции для diagrams, diagram_nodes, diagram_edges, diagram_canvas_layouts.
4. Можно создать diagram из payment template.
5. Можно получить diagram для editor.
6. Можно сохранить content диаграммы.
7. Можно publish diagram.
8. Можно получить public diagram по publicId.
9. Можно получить embed data по publicId.
10. Public/embed response не содержит editor-only данных.
11. Nodes, edges и canvas layout хранятся отдельно.
12. Есть README с инструкцией запуска.
13. Есть docs/API.md с request/response.

Сначала создай минимальный рабочий backend. Не пытайся реализовать future ideas.
```

---

## 1.2. Frontend prompt

```text
Ты senior frontend engineer и product-minded разработчик. Нужно создать frontend MVP проекта System Atlas.

System Atlas в текущем MVP - это web app для создания публичных payment flow схем, которые можно встроить в техническую документацию через iframe.

Frontend отвечает за:
- editor UI;
- canvas;
- работу с React Flow или похожей graph/canvas библиотекой;
- payment flow template rendering;
- редактирование блоков и связей;
- share modal;
- public iframe viewer.

Backend будет отдельным проектом и предоставит REST API. Не пиши backend-код в frontend-проекте. Frontend не должен обращаться к PostgreSQL напрямую.

Главная цель frontend MVP:
Зарегистрированный пользователь открывает приложение, создает payment flow схему, редактирует ее на canvas, сохраняет, получает public URL и iframe embed code.

Первый пользователь:
Крупные платежные системы и платежные платформы, например Freedom Pay, Stripe и похожие компании.

Первый use case:
One-stage card payment / immediate capture flow с optional 3DS и webhook status update.

Стек:
- Frontend: React + TypeScript.
- Canvas/editor: React Flow или похожая библиотека.
- API communication: REST.
- Backend API должен быть внешним контрактом.

Минимальные страницы:
1. Home / landing-lite:
   - Не маркетинговый лендинг, а быстрый вход в создание схемы.
   - Основной CTA: Create payment flow diagram.

2. Editor page:
   - Canvas.
   - Левая панель с блоками.
   - Верхняя панель с названием схемы и кнопками Save / Share.
   - Правая панель свойств выбранного блока или связи.

3. Share modal:
   - Public URL.
   - Iframe embed code.

4. Public diagram page:
   - View-only страница схемы.
   - Именно она используется внутри iframe.
   - Показывает branding в бесплатном режиме.

Основная функциональность frontend MVP:
1. Пользователь открывает сайт.
2. После регистрации может создать новую payment flow диаграмму.
3. В редакторе видит canvas.
4. Может добавить, удалить и переместить блоки.
5. Может связать блоки стрелками.
6. Может редактировать название блока.
7. Может редактировать подпись связи.
8. Может сохранить схему через backend API.
9. Может получить public share URL.
10. Может получить iframe embed code.
11. Public iframe показывает красивую статичную схему без интерактива.
12. В бесплатном embed снизу справа показывается branding: "Made with System Atlas" или "Powered by System Atlas".

Первый шаблон payment flow должен отображаться красиво:
- Customer
- Merchant Frontend / Checkout Page
- Merchant Backend
- Payment API
- Bank / Card Network
- 3DS Provider / Issuer ACS
- Webhook Endpoint
- Merchant Database / Order System

Важные решения по визуализации:
- 3DS показывать как optional branch.
- Bank / Card Network показывать одним блоком, не разделять issuer/acquirer/network.
- Failed payment path показывать минимально через webhook/status label.
- Iframe должен быть polished static diagram: title, аккуратные блоки, стрелки, читаемые подписи, нормальная адаптация по ширине.
- Public iframe viewer не должен показывать editor controls.

UX требования:
- Приложение должно открываться сразу в полезный сценарий.
- Пользователь должен создать первую схему за 1-2 минуты.
- Дефолтный шаблон должен быть уже красивым и понятным.
- Текст в интерфейсе должен быть коротким.
- Не перегружать пользователя настройками.
- Не использовать сложную платежную терминологию без необходимости.

Визуальный стиль:
- Чистый, технический, профессиональный.
- Подходит для документации платежной системы.
- Не делать яркий маркетинговый стиль.
- Блоки должны быть читаемыми.
- Стрелки и подписи должны быть понятными.
- Iframe должен выглядеть хорошо на белом фоне документации.

Что не делать в frontend MVP:
- Не делать обязательную регистрацию.
- Не делать роли и команды.
- Не делать кастомизацию внешнего вида.
- Не делать версии схем.
- Не делать сценарии внутри одной схемы.
- Не делать настройки сценариев в iframe.
- Не делать step-by-step интерактив.
- Не делать анимацию запроса.
- Не делать billing.
- Не делать analytics.
- Не делать private diagrams.
- Не делать прямой доступ к базе данных.

Критерии готовности frontend MVP:
1. Можно открыть frontend.
2. Можно создать diagram из payment template через backend API.
3. Можно перемещать блоки.
4. Можно редактировать label блока.
5. Можно редактировать label связи.
6. Можно сохранить diagram через backend API.
7. Можно открыть public URL.
8. Можно скопировать iframe code.
9. Public iframe показывает схему без editor controls.
10. В public view есть branding снизу справа.
11. Frontend не содержит backend/database логики.
12. Есть README с инструкцией запуска и env для backend API URL.

Сначала создай минимальный рабочий frontend. Не пытайся реализовать future ideas.
```

---

# 2. Дополнительные указания для AI-кодера

## 2.1. Общие правила работы GPT

- Сначала предложи план изменений, потом пиши код.
- Не расширяй scope без явного апрува.
- Не реализуй future features без отдельного решения.
- Если нужно добавить зависимость, сначала объясни зачем.
- После изменений обновляй README проекта.
- Для каждого нового endpoint описывай request/response.
- Если есть сомнение, выбирай более простой MVP-вариант.
- Не смешивай frontend и backend ответственность.
- После изменений предложи короткий git commit message в формате: type на английском, описание на русском.
- Если формат файла поддерживает комментарии, добавляй сверху короткое описание ответственности файла на русском языке.

Пример:

```ts
// Отвечает за обработку HTTP-запросов диаграмм.
```

## 2.2. Правила работы GPT над backend

- Backend писать как модульный монолит.
- Не делать микросервисы.
- Соблюдать структуру `controller -> service -> repository`.
- Доменные модули: `diagrams`, `nodes`, `edges`, `canvas`, `templates`, `publishing`, `embeds`, `guests`.
- Nodes, edges и canvas layout хранить отдельно.
- Не хранить всю диаграмму одним JSON внутри `Diagram`.
- Backend и PostgreSQL запускать через Docker Compose.
- Все backend-зависимости описывать в `docker-compose.yml`.
- Backend должен читать настройки из env.
- Не делать auth, billing, analytics, roles, realtime, versions без отдельного решения.
- Public/iframe API должен отдавать только безопасные read-only данные.
- В backend TypeScript-файлах сверху должен быть короткий комментарий на русском с ответственностью файла.

## 2.3. Правила работы GPT над frontend

- Frontend писать отдельно от backend.
- Frontend не должен обращаться к PostgreSQL напрямую.
- Все данные получать через REST API.
- Canvas/editor строить вокруг React Flow или выбранной graph/canvas библиотеки.
- Editor UI и public iframe viewer должны быть разными режимами.
- Public iframe viewer не должен показывать editor controls.
- В MVP iframe статичный и без интерактива.
- Не делать настройки сценариев в iframe.
- Не делать сложный landing page вместо редактора.
- В frontend TypeScript/TSX-файлах сверху должен быть короткий комментарий на русском с ответственностью файла.

## 2.4. Правила ведения изменений в backend-проекте

Backend-проект должен вести свою документацию изменений, чтобы основной проект, пользователь и GPT не теряли контекст.

Рекомендуемые файлы внутри backend-проекта:

- `AGENTS.md` или `BACKEND_AGENTS.md` - правила работы GPT внутри backend.
- `README.md` - запуск, архитектура, Docker, env и краткое API summary.
- `docs/DECISIONS.md` - история принятых backend-решений.
- `docs/API.md` - endpoints, request/response, public/private API.
- `docs/TODO.md` - открытые вопросы и pending tasks.
- `docs/CHANGELOG.md` - краткая история изменений, если changelog не ведется в README.

Правила:

- Сначала план, потом действие.
- Перед изменением архитектуры, схемы БД, API или Docker нужно описать план.
- После каждого изменения нужно обновить соответствующую документацию.
- Новые endpoints фиксировать в `docs/API.md`.
- Новые backend-решения фиксировать в `docs/DECISIONS.md`.
- Изменения схемы БД фиксировать рядом с миграциями и кратко описывать в `docs/DECISIONS.md`.
- Изменения Docker/env отражать в `README.md` и `.env.example`.
- Открытые вопросы фиксировать в `docs/TODO.md` нумерованным списком.
- В конце ответа давать summary и commit message в формате `type: описание на русском`.
- Не удалять старые решения без явной причины; если решение поменялось, помечать старое как предыдущее.
- Если backend-GPT меняет API contract, он должен явно указать, что нужно обновить на frontend.
- Если backend-GPT добавляет новую зависимость, он должен объяснить зачем она нужна.

---

# 3. Scope guard

Если AI-кодер начинает расширять scope, нужно вернуть его к MVP.

Фраза-ограничитель:

> Не реализуй future features. Сначала нужен рабочий MVP: editor, payment template, save, public URL, iframe.

Если AI-кодер предлагает сложную архитектуру:

> Backend должен быть модульным монолитом. Nodes, edges и canvas layout хранятся отдельно, а не одним JSON внутри Diagram. Не усложняй микросервисами, но сохрани нормализованную модель.

Если AI-кодер уходит в landing page:

> Не делай маркетинговый лендинг. Первый экран должен вести к созданию схемы.

Если AI-кодер предлагает guest mode:

> Guest mode исключён из MVP и текущего roadmap. Создание и редактирование требуют регистрации.

Если AI-кодер хочет делать интерактивный iframe:

> В MVP iframe статичный. Интерактив, сценарии и step-by-step режим остаются на потом.

---

# 4. Открытые вопросы перед разработкой

1. Выбрать Prisma или Drizzle?
2. Использовать React Flow или другую canvas/graph библиотеку?
3. Какую структуру проекта выбрать: monorepo `apps/backend` + `apps/frontend` или два отдельных репозитория?
4. Как лучше описывать API contract: OpenAPI, shared TypeScript types или вручную в README?
