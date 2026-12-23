<!-- Хранит только актуальные критерии и незавершённые задачи production launch направления diagrams. -->

# diagrams / launch plan

Связанные документы: [обзор](README.md), [бизнес-решения](business.md), [frontend](frontend.md), [backend](backend.md).

## Цель

> Пользователь без помощи команды за 10 минут создаёт payment flow из шаблона, публикует его, вставляет iframe в документацию, затем меняет схему и видит обновление в embed — без риска случайно открыть приватную диаграмму.

Редактор, autosave, публикация, public viewer, iframe, access control и базовый onboarding реализованы. Дальнейшее приближение редактора к FigJam не является launch-блокером.

## P0 — перед production beta

### Security

- [ ] Подключить production email provider, настроить домен и проверить deliverability; доставлять приглашения письмом и убрать `inviteToken` из production API. Запуск production с отключённой доставкой и plaintext verification/reset codes уже запрещён.
- [ ] Проверить cookie `SameSite`/`Secure` и trusted proxy hops на реальной схеме развёртывания.
- [ ] Провести dependency audit и целевой security review publish/embed flow.
- [ ] Повторно подтвердить cross-workspace IDOR, public allowlist, rate limits, CSP и security headers на production-конфигурации.

### Infrastructure

- [ ] Собирать и проверять production frontend/backend images.
- [ ] Разделить staging и production environments.
- [ ] Развернуть PostgreSQL с production-параметрами.
- [ ] Выполнять Prisma migrations контролируемо до запуска версии и проверить весь существующий migration chain.
- [ ] Настроить domain, HTTPS, reverse proxy/CDN и хранение secrets вне репозитория.

### Надёжность и наблюдаемость

- [ ] Настроить автоматические PostgreSQL backups и провести тестовое восстановление.
- [ ] Подключить liveness/readiness к платформе, graceful shutdown и resource limits.
- [ ] Добавить scheduled cleanup истёкших `EmailVerificationCode` и `RefreshSession`.
- [ ] Описать rollback приложения и миграций.
- [ ] Подключить централизованные logs, frontend/backend error tracking и uptime monitoring app/API/public routes.
- [ ] Настроить alerts по 5xx, недоступности PostgreSQL и росту save errors.
- [ ] Сохранять request id по цепочке frontend → backend.

### CI/CD

GitHub Actions уже запускает contracts check, backend/frontend lint, tests и build для push и pull request. Backend дополнительно проверяется с настоящей PostgreSQL: вся цепочка миграций применяется к чистой базе, затем выполняются `*.db-spec.ts`. После сборки Playwright проходит главный сценарий в браузере; отчёт и trace сохраняются в artifacts, если тест упал. Отдельная job поднимает demo с нуля и проверяет публичную схему.

- [ ] Добавить проверку, что Prisma schema не расходится с миграциями.
- [x] Добавить E2E: register → create → edit → autosave → publish → public link → iframe → update → unpublish.
- [ ] Выполнять staging smoke test перед production deployment.

### Known technical debt

Не блокирует ближайшую функциональную работу, но требует отдельного планирования:

- Swagger UI включён без production environment gate;
- backend Docker runtime запускается без отдельного non-root user;
- preview хранится как data URL в PostgreSQL.

## P1 — public beta

### Free plan

Принято: пять бесплатных схем и System Atlas branding в embed.

- [ ] Подтвердить, как считаются drafts, deleted diagrams и несколько diagrams одного project.
- [ ] Применять лимит на backend и показывать понятное состояние при его достижении.
- [ ] До billing предусмотреть ручной beta override для design partners.

### Product analytics

- [ ] Измерять воронку registration → first project → template → first save → publish → embed copy/view → return to edit.
- [ ] Не собирать идентификаторы внешних посетителей сверх принятой агрегированной public-view аналитики.

### Legal и support

- [ ] Опубликовать Privacy Policy и Terms of Service.
- [ ] Добавить security/privacy contact, support email и канал обратной связи.
- [ ] Реализовать удаление account/workspace вместе с данными.
- [ ] Описать ручной экспорт данных через support.

## Release stages

1. **Internal alpha** — основной сценарий проходит на staging без ручных обходов.
2. **Closed production beta** — приглашённые пользователи; monitoring, backups и security gates подтверждены.
3. **Design-partner beta** — 3–5 payment/API-команд доходят до embed и возвращаются обновлять схемы.
4. **Public free launch** — self-service onboarding, Free plan, legal и стабильная эксплуатация.
5. **Paid launch** — billing и снятие branding после отдельного решения о provider и модели оплаты.

## Финальный production-beta gate

- [ ] Create → publish → embed → update проходит на production.
- [ ] Private diagram недоступна через public API и связанные ресурсы.
- [ ] Unpublish и rotation закрывают старые ссылки.
- [ ] Autosave выдерживает сетевые сбои и не теряет локальные изменения.
- [ ] Production email, rate limits и security headers работают.
- [ ] Backup восстанавливается; health, logs, errors и uptime наблюдаются.
- [ ] Rollback, incident contacts, staging и production smoke tests подтверждены.

## Не блокирует запуск

Расширенный FigJam UX, step-by-step public flow, несколько сценариев одной диаграммы, real-time collaboration, AI, version history, сложный embed branding, folders, self-hosted deployment, enterprise-функции и полноценный billing до closed beta.

Открытые бизнес-решения фиксируются в [business.md](business.md): billing в первом public release и точный способ подсчёта лимита Free plan.
