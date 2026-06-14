<!-- Описывает frontend-решения направления diagrams. -->

# diagrams / frontend

Коротко о ситуации: этот документ хранит frontend-память направления `diagrams`. Если frontend-решение относится к другому направлению, его нужно фиксировать в папке этого направления.

Связанные файлы:

- [../../../AGENTS.md](../../../AGENTS.md) - общие правила AI в монорепозитории.
- [README.md](README.md) - обзор направления.
- [business.md](business.md) - бизнесовые и продуктовые решения направления.
- [backend.md](backend.md) - backend-решения направления.
- [../../README.md](../../README.md) - цель проекта и верхнеуровневое описание.

## Границы frontend

- Frontend находится в `apps/frontend`.
- Стек: Vite, React, TypeScript.
- UI: Tailwind CSS v4 (`@tailwindcss/vite`) + shadcn/ui (Radix-примитивы в `src/shared/ui`, `cn()` в `src/shared/lib/utils.ts`, конфиг `components.json`, алиас `@/*` → `src`).
- Дизайн-токены бренда и light/dark тема описаны в `src/styles.css` (CSS-переменные + oklch); тему переключает `ThemeProvider`/`ThemeToggle` через класс `dark` на `html`.
- Иконки — `lucide-react`. Новые компоненты добавлять через `npx shadcn add <name>` (ляжет в `src/shared/ui`).
- Направление diagrams живёт в `apps/frontend/src/directions/diagrams` (pages, components, api, data, types).
- Базовые модули `auth` и `core` (`apps/frontend/src/modules/`) и общий слой `shared/` не относятся к направлению, общая frontend-структура описана в корневом `AGENTS.md`.
- Frontend отвечает за editor UI, canvas, share modal, public diagram viewer, auth flow и основные пользовательские сценарии.
- Backend-логику, хранение данных и правила доступа не реализовывать на frontend как источник истины.
- Если frontend-изменение меняет пользовательский сценарий, роли, доступы, публичность схем, share/embed поведение или бизнес-логику направления diagrams, обновлять `business.md` или другой связанный документ направления.

## Интеграция с backend

- При работе с backend-контрактами сверяться с актуальной OpenAPI-документацией.
- Swagger UI: `http://localhost:8000/api/docs`.
- OpenAPI JSON: `http://localhost:8000/api/docs-json`.
- Не придумывать frontend-типы ответов API отдельно от backend-контракта.
- Если API-контракт меняется, обновлять backend DTO/OpenAPI и frontend-клиент вместе с документацией.

## Рабочие правила

- Перед изменением файлов сначала предложить короткий план и дождаться подтверждения пользователя.
- Перед продуктовым, архитектурным или бизнес-решением предложить формулировку и дождаться подтверждения пользователя.
- В план изменений включать проверку, нужно ли обновить документацию.
- После изменений кратко объяснять, что изменено и где.
- После изменений предлагать короткий git commit message: тип на английском, описание на русском.
- Если формат файла поддерживает комментарии, добавлять сверху короткое описание ответственности файла на русском языке.
