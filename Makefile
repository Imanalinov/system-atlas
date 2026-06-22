# Собирает образы в терминале, затем запускает стек в фоне (detached).
.PHONY: up

up:
	docker compose build
	docker compose up -d
