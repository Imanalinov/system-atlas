# Управляет локальным Docker-стеком и миграциями базы данных.
.PHONY: up restart migrate migrate-local-access

up:
	docker compose up -d --build

# Пересобирает образы и пересоздаёт контейнеры вместе с анонимными volumes.
restart:
	docker compose up -d --build --force-recreate -V

# Применяет миграции Prisma к БД (prisma migrate deploy) через сервис migrate;
# postgres поднимается автоматически как зависимость. Запускать при поднятом стеке.
migrate:
	docker compose run --rm migrate

# Пересоздаёт локальные fixtures ролей, project access и редактора diagrams.
# Отдельна от prisma migrate deploy и защищена проверками окружения внутри скрипта.
migrate-local-access:
	docker compose build migrate
	docker compose run --rm \
		-e NODE_ENV=development \
		-e LOCAL_DATA_MIGRATION=access-fixtures \
		migrate \
		pnpm --filter system-atlas-backend exec ts-node \
		prisma/local-data-migrations/20260725120000_access_fixtures/migrate.ts
