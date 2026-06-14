# Описывает команды для локального запуска и сборки frontend-приложения.

.DEFAULT_GOAL := help

PNPM := pnpm
ROOT := ../..

.PHONY: help install dev dev-prod build build-prod preview lint clean

help: ## Показать список доступных команд
	@awk 'BEGIN {FS = ":.*##"; printf "Доступные команды:\n"} /^[a-zA-Z0-9_-]+:.*##/ {printf "  %-16s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Установить зависимости из корня монорепозитория
	$(PNPM) --dir $(ROOT) install

dev: ## Запустить dev-сервер с локальным окружением (env/local)
	$(PNPM) dev

dev-prod: ## Запустить dev-сервер с production-окружением (env/production)
	$(PNPM) exec vite --mode production

build: ## Собрать приложение (production)
	$(PNPM) build

build-prod: ## Собрать приложение с явным production-режимом
	$(PNPM) build:prod

preview: ## Просмотреть собранное приложение локально
	$(PNPM) preview

lint: ## Проверить код линтером
	$(PNPM) lint

clean: ## Удалить артефакты сборки
	rm -rf dist
