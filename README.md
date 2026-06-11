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
