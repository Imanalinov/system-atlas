# System Atlas Monorepo

Монорепозиторий System Atlas на pnpm workspaces.

## Структура

```text
apps/
  frontend/   # Vite + React + TypeScript
  backend/    # NestJS + Prisma
docs/         # Markdown-документация проекта
```

## Команды

```bash
corepack enable
pnpm install
pnpm dev:frontend
pnpm dev:backend
pnpm build
pnpm lint
pnpm test
```

## Docker (локальный хостинг с именованными хостами)

Все приложения поднимаются через корневой `docker-compose.yml` за Caddy reverse proxy (роутинг по `Caddyfile`).

Хосты:

- `http://app.atlas.loc` — frontend
- `http://api.atlas.loc` — backend (Swagger: `http://api.atlas.loc/api/docs`)

Домены `.atlas.loc` нужно один раз прописать в `/etc/hosts`:

```bash
echo "127.0.0.1 app.atlas.loc api.atlas.loc" | sudo tee -a /etc/hosts
```

Запуск с hot reload (сборка образов и запуск стека в фоне):

```bash
make up
```

Пересборка образов и принудительное пересоздание контейнеров вместе с анонимными
volumes:

```bash
make restart
```

Логи запущенного стека:

```bash
docker compose logs -f
```

### Локальные аккаунты для проверки доступов

После применения обычных Prisma migrations локальный набор аккаунтов, ролей и
проектов создаётся отдельной data migration:

```bash
make migrate-local-access
```

Команда работает только с локальным PostgreSQL (`postgres`, `localhost` или
`127.0.0.1`) и при каждом запуске пересоздаёт только два fixture-workspace.
Стандартный `make migrate` эти данные не создаёт.

Все аккаунты используют пароль `Atlas123!`:

| Email | Роль и назначение |
|---|---|
| `owner@atlas.local` | `OWNER`, видит все проекты основного workspace |
| `admin@atlas.local` | `ADMIN`, видит все проекты основного workspace |
| `member@atlas.local` | `MEMBER`, состоит в группе `Architecture` |
| `viewer@atlas.local` | `VIEWER`, получает direct grants и read-only UI |
| `outsider@atlas.local` | Владелец отдельного workspace, проверка изоляции |

## Workspace

Рабочие пакеты описаны в `pnpm-workspace.yaml`:

```yaml
packages:
  - "apps/*"
```

## Инструкции для AI

Главная инструкция для AI-агентов находится в [AGENTS.md](AGENTS.md).

Содержательная память проекта хранится в `docs`:

- [docs/README.md](docs/README.md)
- [docs/Направления/README.md](docs/Направления/README.md)
- [docs/Направления/diagrams/README.md](docs/Направления/diagrams/README.md)
- [docs/Направления/diagrams/business.md](docs/Направления/diagrams/business.md)
- [docs/Направления/diagrams/frontend.md](docs/Направления/diagrams/frontend.md)
- [docs/Направления/diagrams/backend.md](docs/Направления/diagrams/backend.md)

Цель проекта и короткое описание хранятся в [docs/README.md](docs/README.md).

Локальные `apps/frontend/AGENTS.md` и `apps/backend/AGENTS.md` оставлены только как короткие указатели.
