# Собирает образы в терминале, затем запускает стек в фоне (detached).
.PHONY: up migrate

up:
	docker compose build
	docker compose up -d

# Применяет миграции Prisma к БД (prisma migrate deploy) через сервис migrate;
# postgres поднимается автоматически как зависимость. Запускать при поднятом стеке.
migrate:
	docker compose run --rm migrate
