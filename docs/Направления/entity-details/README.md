# entity-details

Коротко о ситуации: это направление System Atlas отвечает за детализацию сущностей при клике: пользователь видит общую схему, выбирает конкретный backend, database или server и проваливается в его внутреннее устройство.

Связанные файлы:

- [../../README.md](../../README.md) - главная навигация и история принятых решений.
- [../../Видение проекта System Atlas.md](../../Видение%20проекта%20System%20Atlas.md) - общее видение проекта.
- [../system-map/README.md](../system-map/README.md) - внутренняя карта системы.
- [../infrastructure/README.md](../infrastructure/README.md) - инфраструктура и деплой.

---

# 1. Суть направления

`entity-details` делает карту многоуровневой.

Главная идея:

> Общая карта не должна быть перегруженной, но каждая сущность может открывать свой внутренний уровень детализации.

---

# 2. Какие сущности детализируем

## Backend service

Можно показывать:

- внутренние роуты;
- REST endpoints;
- GraphQL schema;
- controllers;
- modules;
- background jobs;
- event handlers;
- зависимости от других сервисов;
- переменные окружения;
- owners и связанные репозитории.

## Database

Можно показывать:

- ERD-схему;
- таблицы;
- связи между таблицами;
- индексы;
- важные поля;
- ownership данных;
- какие сервисы читают или пишут в конкретные таблицы.

## Server / Infrastructure node

Можно показывать:

- какие приложения на нем запущены;
- какие контейнеры работают;
- какие порты открыты;
- какие volumes подключены;
- какие pipelines деплоят на этот сервер;
- какие домены и nginx-конфиги на него указывают.

---

# 3. Возможные модули приложения

- `entity-details` - общий механизм детализации.
- `backend-details` - endpoints, routes, modules, jobs.
- `database-details` - ERD, tables, indexes.
- `server-details` - runtime, containers, ports.
- `detail-panels` - UI-панели детализации.
- `entity-drilldown` - переход от общей схемы к деталям.

---

# 4. MVP

Это направление не входит в текущий MVP публичных payment flow схем.

Первый возможный MVP позже:

- при клике на node показывать detail panel;
- хранить description, docs link, repository link;
- позже добавить специальные detail types для backend/database/server.

---

# 5. Что не делаем сейчас

- не строим ERD;
- не парсим код backend;
- не строим автоматическую карту routes;
- не показываем runtime server details;
- не делаем сложную вложенность.

---

# 6. Открытые вопросы

1. Какие details нужны первыми: backend routes, database ERD или repository/docs metadata?
2. Должны ли details быть частью node или отдельной сущностью?
3. Как показывать details в public iframe?
4. Нужны ли details для payment flow diagrams в MVP?
5. Как потом генерировать details автоматически из кода?

