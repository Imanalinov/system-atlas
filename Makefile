# Управляет локальным Docker-стеком и миграциями базы данных.
.PHONY: up restart migrate migrate-local-access demo demo-stop demo-reset

DEMO_COMPOSE := docker compose -f docker-compose.demo.yml
DEMO_PORT ?= 8088
export DEMO_PORT

# Собирает и запускает готовое demo на localhost; другой порт: make demo DEMO_PORT=9000.
demo:
	$(DEMO_COMPOSE) up -d --build
	@echo "System Atlas demo: http://localhost:$(DEMO_PORT)"

# Останавливает demo, данные остаются.
demo-stop:
	$(DEMO_COMPOSE) down

# Останавливает demo и удаляет его данные: следующий запуск начнётся с чистого примера.
demo-reset:
	$(DEMO_COMPOSE) down -v

# Первый запуск создаёт локальные настройки backend из примера.
apps/backend/.env:
	cp apps/backend/.env.example apps/backend/.env

up: apps/backend/.env
	docker compose up -d --build

# Пересобирает образы и пересоздаёт контейнеры вместе с анонимными volumes.
restart: apps/backend/.env
	docker compose up -d --build --force-recreate -V

# Применяет миграции Prisma к БД (prisma migrate deploy) через сервис migrate;
# postgres поднимается автоматически как зависимость. Запускать при поднятом стеке.
migrate: apps/backend/.env
	docker compose run --rm migrate

# Пересоздаёт локальные fixtures ролей, project access и редактора diagrams.
# Отдельна от prisma migrate deploy и защищена проверками окружения внутри скрипта.
migrate-local-access: apps/backend/.env
	docker compose build migrate
	docker compose run --rm \
		-e NODE_ENV=development \
		-e LOCAL_DATA_MIGRATION=access-fixtures \
		migrate \
		pnpm --filter system-atlas-backend exec ts-node \
		prisma/local-data-migrations/20260725120000_access_fixtures/migrate.ts
