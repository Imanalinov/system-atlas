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

## Workspace

Рабочие пакеты описаны в `pnpm-workspace.yaml`:

```yaml
packages:
  - "apps/*"
```

## Инструкции для AI

Главная инструкция для AI-агентов находится в [AGENTS.md](AGENTS.md).

Содержательная память проекта хранится в `docs`:

- [docs/AGENTS.md](docs/AGENTS.md)
- [docs/Направления/diagrams/README.md](docs/Направления/diagrams/README.md)
- [docs/Направления/diagrams/business.md](docs/Направления/diagrams/business.md)
- [docs/Направления/diagrams/frontend.md](docs/Направления/diagrams/frontend.md)
- [docs/Направления/diagrams/backend.md](docs/Направления/diagrams/backend.md)

Видение проекта всегда хранится в [docs/Видение проекта System Atlas.md](docs/Видение%20проекта%20System%20Atlas.md).

Локальные `apps/frontend/AGENTS.md` и `apps/backend/AGENTS.md` оставлены только как короткие указатели.
