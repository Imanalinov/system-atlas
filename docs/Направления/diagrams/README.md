<!-- Описывает статус, границы и навигацию активного направления diagrams. -->

# diagrams

`diagrams` — активное направление System Atlas: редактор публичных схем для технической документации с share-ссылками и iframe embed.

## Навигация

- [business.md](business.md) — пользователь, MVP, продуктовые решения и future scope.
- [frontend.md](frontend.md) — frontend-границы, пользовательские сценарии и важные ограничения редактора.
- [backend.md](backend.md) — backend-архитектура, API-инварианты, permissions и безопасность.
- [competitors.md](competitors.md) — исследование конкурентов и продуктовая гипотеза.
- [launch-plan.md](launch-plan.md) — критерии готовности к production launch.
- [../system-map/README.md](../system-map/README.md) — исходное направление внутренней карты системы и architecture probe второго направления.

## Текущий фокус

Первый пользователь — платежные системы и API-платформы. Первый сценарий — payment flow diagram, которую можно создать, опубликовать, встроить в документацию и обновлять без повторного экспорта изображения.

Основной MVP-сценарий:

1. Зарегистрированный пользователь создаёт diagram project.
2. Собирает payment flow из блоков, связей или готового pattern.
3. Диаграмма сохраняется как приватный draft.
4. Пользователь явно публикует её.
5. Получает public URL и iframe-код.
6. Последующие сохранения обновляют тот же публичный view.

## Границы

- `diagrams` владеет своим frontend/backend contract, API, routes и данными направления.
- Общие users, workspaces, memberships, permissions и контейнер `Project` принадлежат `core`.
- Направления не импортируют реализации друг друга; общие контракты проходят через `core`, shared contract или composition root.
- Backend остаётся источником истины по доступам и публичности.
- Публичность всегда является явным действием пользователя.
- Guest mode, real-time collaboration, версии схем, AI-анализ и infrastructure layer не входят в текущий MVP.

## Статус

Базовый редактор, autosave, workspace/project access, публикация, public view, iframe и architecture boundaries реализованы. Текущий приоритет — production launch: замкнуть основной сценарий, безопасность, эксплуатационную готовность и проверку embed в реальных документационных платформах.

Новые бизнесовые решения фиксируются в [business.md](business.md), технические — в соответствующем frontend/backend документе. История реализации остаётся в Git и не дублируется здесь.
