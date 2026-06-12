# Направления System Atlas

Коротко о ситуации: в System Atlas есть несколько возможных направлений развития. Чтобы не смешивать разные продуктовые гипотезы в одном файле, каждое направление описывается в отдельной папке, а этот файл служит навигацией.

Связанные файлы:

- [../README.md](../README.md) - главная навигация и история принятых решений.

---

# 1. Список направлений

- [diagrams](diagrams/README.md) - публичные схемы для документаций, текущий первый фокус.
- [system-map](system-map/README.md) - полная внутренняя карта системы для команд.
- [infrastructure](infrastructure/README.md) - инфраструктура, деплой, окружения и runtime.
- [entity-details](entity-details/README.md) - детализация сущностей при клике.
- [ai-assistant](ai-assistant/README.md) - AI/MCP помощник для создания, анализа и улучшения схем.

---

# 2. Правило для направлений

Каждое направление должно иметь свою папку и рассматриваться как самостоятельный большой модуль.

Backend каждого большого направления должен проектироваться как отдельный direction module. Это нужно, чтобы в будущем направление можно было вынести в отдельное приложение без переписывания доменной логики.

Внутри папки направления нужно фиксировать:

- `README.md` - обзор направления, статус, связи и навигация;
- `business.md` - пользователь, боль, MVP, ограничения, pricing, positioning и бизнесовые решения;
- `frontend.md` - UI, pages, flows, frontend-интеграции и frontend-решения;
- `backend.md` - API, data model, permissions, publishing, templates и backend-решения.

Если один из файлов становится слишком большим, его нужно превратить в папку с тематическими файлами.

Сейчас главный фокус - `diagrams`. Другие направления не нужно детализировать раньше времени.

Если появляется новая идея, сначала нужно понять, относится ли она к существующему направлению. Если да - дополнять его. Новую папку создавать только для самостоятельной продуктовой ветки.

---

# 3. Backend-модули направлений

Принятое решение:

> `core` хранит пользователей, workspaces, memberships, permissions и общий контейнер `Project`. Каждое большое направление получает отдельный backend module и отдельную Prisma/DB-зону.

Общая структура backend:

```text
apps/backend/src/
  core/
    users/
    workspaces/
    workspace-invitations/
    projects/
  directions/
    diagrams/
    system-map/
    infrastructure/
    entity-details/
    ai-assistant/
```

`Project` является универсальным контейнером внутри workspace и имеет `type`.

Direction modules не должны импортировать друг друга напрямую. Если направлению нужны данные другого направления, сначала нужно выделить общий contract или canonical model в `core`/будущем shared model layer.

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
- `diagrams` - данные направления diagrams.

Для будущих направлений можно добавлять отдельные database schemas: `system_map`, `infrastructure`, `entity_details`, `ai_assistant`.
