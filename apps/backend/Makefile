# Описывает команды для локальной Docker-инфраструктуры backend.

.DEFAULT_GOAL := help

COMPOSE := docker compose
COMPOSE_DEV := docker compose -f docker-compose.yml -f docker-compose.dev.yml
API_SERVICE := api
DB_SERVICE := postgres

-include .env

.PHONY: help build up up-d up-dev up-dev-d migrate migrate-status api-recreate down restart ps logs api-logs db-logs shell db-shell health

help: ## Показать список доступных команд
	@awk 'BEGIN {FS = ":.*##"; printf "Доступные команды:\n"} /^[a-zA-Z0-9_-]+:.*##/ {printf "  %-16s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

build: ## Собрать Docker images
	$(COMPOSE) build

up: ## Запустить backend и PostgreSQL в foreground
	$(COMPOSE) up --build

up-d: ## Запустить backend и PostgreSQL в background
	$(COMPOSE) up -d --build

up-dev: ## Запустить backend с hot reload (nest --watch) в foreground
	$(COMPOSE_DEV) up --build

up-dev-d: ## Запустить backend с hot reload в background
	$(COMPOSE_DEV) up -d --build

migrate: ## Применить Prisma migrations через Docker Compose
	$(COMPOSE) run --rm migrate

migrate-status: ## Показать статус Prisma migrations через Docker Compose
	$(COMPOSE) run --rm migrate pnpm --filter system-atlas-backend exec prisma migrate status

api-recreate: ## Пересоздать backend API container с переменными из .env
	$(COMPOSE) up -d --force-recreate $(API_SERVICE)

down: ## Остановить Docker-инфраструктуру
	$(COMPOSE) down

restart: down up-d ## Перезапустить Docker-инфраструктуру

ps: ## Показать состояние services
	$(COMPOSE) ps

logs: ## Смотреть логи всех services
	$(COMPOSE) logs -f

api-logs: ## Смотреть логи backend API
	$(COMPOSE) logs -f $(API_SERVICE)

db-logs: ## Смотреть логи PostgreSQL
	$(COMPOSE) logs -f $(DB_SERVICE)

shell: ## Открыть shell внутри backend container
	$(COMPOSE) run --rm $(API_SERVICE) sh

db-shell: ## Открыть psql внутри PostgreSQL container
	$(COMPOSE) exec $(DB_SERVICE) psql -U $${POSTGRES_USER:-system_atlas} -d $${POSTGRES_DB:-system_atlas}

health: ## Проверить health endpoint
	curl -s http://127.0.0.1:$(PORT)/health
