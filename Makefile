# Собирает образы в терминале, затем запускает стек в фоне (detached).
.PHONY: up migrate build build-backend build-frontend

up:
	docker compose build
	docker compose up -d

# Собирает оба приложения (typecheck + сборка) через pnpm — backend и frontend.
build: build-backend build-frontend

# Backend: prisma generate + nest build.
build-backend:
	pnpm --filter system-atlas-backend build

# Frontend: tsc -b + vite build.
build-frontend:
	pnpm --filter system-atlas-frontend build

# Применяет миграции Prisma к БД (prisma migrate deploy) через сервис migrate;
# postgres поднимается автоматически как зависимость. Запускать при поднятом стеке.
migrate:
	docker compose run --rm migrate
