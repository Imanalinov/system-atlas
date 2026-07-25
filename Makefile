# Собирает образы в терминале, затем запускает стек в фоне (detached).
.PHONY: up migrate migrate-local-access build build-backend build-frontend

up:
	docker compose build
	docker compose up -d

# Полностью пересобирает контейнеры приложений по отдельности (backend и frontend).
build: build-backend build-frontend

# Backend: полная пересборка образов api и migrate без кеша, затем пересоздание контейнера api
# (поднятие api прогоняет зависимость migrate = prisma migrate deploy). Анонимного volume нет — -V не нужен.
build-backend:
	docker compose build --no-cache api migrate
	docker compose up -d --force-recreate api

# Frontend: полная пересборка образа web без кеша, затем пересоздание контейнера с обновлением
# анонимного node_modules-volume (-V обязателен, иначе старый volume затенит свежие зависимости).
build-frontend:
	docker compose build --no-cache web
	docker compose up -d --force-recreate -V web

# Применяет миграции Prisma к БД (prisma migrate deploy) через сервис migrate;
# postgres поднимается автоматически как зависимость. Запускать при поднятом стеке.
migrate:
	docker compose run --rm migrate

# Пересоздаёт только локальные fixtures ролей и project access.
# Отдельна от prisma migrate deploy и защищена проверками окружения внутри скрипта.
migrate-local-access:
	docker compose build migrate
	docker compose run --rm \
		-e NODE_ENV=development \
		-e LOCAL_DATA_MIGRATION=access-fixtures \
		migrate \
		pnpm --filter system-atlas-backend exec ts-node \
		prisma/local-data-migrations/20260725120000_access_fixtures/migrate.ts
