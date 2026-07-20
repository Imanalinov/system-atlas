# diagrams / launch plan

Этот файл хранит рабочий план фич и критерии готовности направления `diagrams` к запуску в production.

Связанные файлы:

- [README.md](README.md) - обзор и навигация направления;
- [business.md](business.md) - бизнесовые и продуктовые решения;
- [frontend.md](frontend.md) - frontend-решения;
- [backend.md](backend.md) - backend-решения;
- [../../backlog.md](../../backlog.md) - рабочий backlog идей и технических задач.

---

## 1. Цель production launch

Принятое решение:

> До production launch приоритетом направления `diagrams` становится замыкание сценария «создать → опубликовать → встроить → обновить», его безопасность и эксплуатационная готовность. Дальнейшее развитие FigJam-подобного редактора не является launch-блокером.

Главный launch gate:

> Пользователь без помощи команды за 10 минут создает payment flow из шаблона, публикует его, вставляет iframe в документацию, затем меняет схему и видит обновление в embed — без риска случайно открыть приватную диаграмму.

---

## 2. Текущее состояние

Уже реализована значительная редакторская часть:

- canvas с панорамированием и zoom;
- блоки, связи, подписи и точки перегиба;
- text, sticky notes и shapes;
- групповое выделение и изменение размера;
- библиотека пресетов и payment-пресеты;
- минимальный flow поверх связей;
- несколько диаграмм в проекте;
- workspaces, roles, invitations и permissions;
- локализация EN/RU;
- optimistic locking и защита от ухода с несохранёнными изменениями;
- структурные backend-логи и health endpoints.

Главный разрыв до launch — не возможности редактора, а полный путь публикации, безопасность и production-эксплуатация.

---

## 3. P0 — замкнуть основной продуктовый сценарий

### 3.1. Публикация диаграммы

- [x] Добавить явное действие `Publish`.
- [x] Сделать все диаграммы приватными по умолчанию.
- [x] Ввести статусы `draft` / `published`.
- [x] Выдавать непредсказуемый public identifier, по которому нельзя перебирать диаграммы.
- [x] Добавить `Unpublish` с немедленным закрытием публичного доступа.
- [x] Добавить ротацию публичной ссылки.
- [x] Перед публикацией явно показывать, что данные станут общедоступными.

### 3.2. Публичный view-only экран

- [x] Сделать отдельный public route без авторизации.
- [x] Добавить `fit-to-screen` и polished static rendering.
- [x] Не передавать editor controls и приватные workspace-данные.
- [x] Обработать состояния loading, not found и unpublished.
- [x] Проверить desktop и mobile viewport.

### 3.3. Iframe embed

- [x] Генерировать готовый iframe-сниппет.
- [x] Добавить copy action и preview в диалоге публикации.
- [x] Показывать System Atlas branding справа снизу на Free plan.
- [x] Обновлять embed после сохранения диаграммы без замены iframe-кода.
- [x] Настроить CSP, включая `frame-ancestors`, и остальные security headers.

### 3.4. Первый payment flow шаблон

- [x] Создать one-stage card payment / immediate capture flow.
- [x] Показать optional 3DS, webhook status update и минимальную failed-payment ветку.
- [x] Добавить вставку payment flow pattern в текущую диаграмму из отдельного Patterns panel; из Blocks panel оставить заметный переход в Patterns.

Критерий готовности этапа: новый пользователь может без помощи создать, опубликовать и встроить payment flow.

---

## 4. P0 — сохранение и onboarding

### 4.1. Autosave draft

- [x] Сохранять изменения с debounce.
- [x] Показывать `Saving…`, `Saved` и `Save failed`.
- [x] Повторять сохранение после временных сетевых ошибок.
- [x] Не терять изменения при истечении access token.
- [x] Сохранить optimistic locking и явную обработку конфликта.
- [x] Оставить ручное сохранение как дополнительную гарантию.

### 4.2. Первый путь пользователя

- [x] После регистрации автоматически создавать первый workspace.
- [x] После выбора `Diagrams` сразу создавать project и первую diagram.
- [x] Предлагать payment flow шаблон или пустой canvas.
- [x] После первой публикации сразу показывать share-ссылку и embed-код.
- [x] Добавить короткие contextual hints для первого создания и публикации.

### 4.3. Empty и error states

- [x] Обработать отсутствие projects и diagrams.
- [x] Обработать ошибку загрузки presets.
- [x] Показать понятные сценарии для save error, version conflict и lost access.
- [x] Показать корректное состояние для снятой с публикации диаграммы.

---

## 5. P0 — security cleanup

### 5.1. Access control и public data

- [x] Покрыть матрицу ролей тестами для каждого endpoint.
- [x] Возвращать из public endpoints только allowlisted fields.
- [x] Исключить доступ к private diagram по ID или через связанные сущности.
- [x] Проверить cross-workspace IDOR для workspaces, projects, diagrams, presets и invitations.
- [x] Считать backend единственной security boundary, не полагаться на frontend-гейты.

### 5.2. Auth и abuse protection

- [x] Проверить TTL access token, refresh token rotation и отзыв sessions.
- [x] Хранить refresh token только в `httpOnly`, `Secure` cookie с корректным `SameSite`.
- [x] Отзывать sessions после password reset.
- [x] Ввести rate limits для login, registration, verification, password reset и public endpoints.
- [x] Не раскрывать существование account в auth-ответах.
- [ ] Подключить production email provider и проверить deliverability.

Локальный этап выполнен: добавлен универсальный SMTP sender для Gmail через App Password. Пункт остаётся открытым до выбора production provider, настройки домена и проверки production deliverability.

### 5.3. Web security и limits

- [x] Настроить CSP отдельно для app и embed.
- [x] Включить HSTS, `X-Content-Type-Options` и `Referrer-Policy`.
- [x] Проверить XSS через названия, подписи, custom fields и flow descriptions.
- [x] Ввести лимиты размера диаграммы, количества nodes/edges и частоты сохранений.
- [ ] Провести dependency audit и security review publish/embed flow.

### 5.4. Только зарегистрированные пользователи

- [x] Исключить guest mode и создание диаграмм без регистрации из MVP и текущего roadmap.
- [x] Запускать closed beta и первый public release только для зарегистрированных пользователей.

Возврат к anonymous drafts возможен только при подтверждённом спросе и отдельном решении по ownership, TTL, abuse protection и безопасному claim в account.

---

## 6. P0 — эксплуатационная готовность

### 6.1. Production infrastructure

- [ ] Собирать production frontend и backend images.
- [ ] Разделить staging и production environments.
- [ ] Развернуть PostgreSQL с production-параметрами.
- [ ] Выполнять Prisma migrations контролируемо до запуска новой версии.
- [ ] Проверить применение всех существующих migrations.
- [ ] Настроить domain, HTTPS и reverse proxy/CDN.
- [ ] Хранить production secrets вне репозитория.

### 6.2. Надёжность

- [ ] Настроить автоматические PostgreSQL backups.
- [ ] Провести тестовое восстановление из backup.
- [ ] Подключить liveness и readiness к production-платформе.
- [ ] Настроить graceful shutdown и resource limits.
- [ ] Описать rollback-процедуру для приложения и миграций.

### 6.3. Наблюдаемость

- [ ] Подключить централизованный сбор и поиск логов.
- [ ] Подключить frontend/backend error tracking.
- [ ] Мониторить app, API и public/embed routes.
- [ ] Алертить по 5xx, недоступности PostgreSQL и росту save errors.
- [ ] Сохранять request ID по всей цепочке frontend → backend.

### 6.4. CI/CD и quality gate

- [ ] Запускать lint, typecheck, tests и build для каждого merge.
- [ ] Добавить migration check.
- [ ] Добавить E2E цепочку: register → create → edit → autosave → publish → public link → iframe → unpublish.
- [ ] Проводить staging smoke test перед production deployment.

---

## 7. P1 — готовность к public beta

### 7.1. Управление публикацией

- [ ] Показывать publish status в списке диаграмм.
- [ ] Показывать дату публикации и последнего обновления.
- [ ] Добавить actions Copy link, Copy embed, Open public view, Unpublish и Rotate link.
- [ ] Добавить список опубликованных диаграмм workspace.

### 7.2. Free plan

Принято: Free plan даёт пять бесплатных схем и показывает System Atlas branding в embed.

- [ ] Точно определить, как считаются drafts, deleted diagrams и несколько diagrams в project.
- [ ] Применять лимит на backend.
- [ ] Показывать понятное состояние при достижении лимита.
- [ ] До появления billing добавить ручной beta override для design partners.

### 7.3. Product analytics

- [ ] Собирать события registration completed, first project created и template selected.
- [ ] Собирать first diagram saved, diagram published и embed code copied.
- [ ] Собирать public/embed view loaded и return to edit published diagram.
- [ ] Строить воронку «регистрация → первая схема → публикация → embed».

### 7.4. Legal и support

- [ ] Опубликовать Privacy Policy и Terms of Service.
- [ ] Добавить контакт для security/privacy запросов.
- [ ] Реализовать удаление account/workspace вместе с данными.
- [ ] Описать ручной процесс экспорта данных через support.
- [ ] Добавить support email и простой канал обратной связи.

---

## 8. Что не блокирует launch

До запуска не нужно задерживать production ради:

- дальнейшего приближения редактора к FigJam;
- следующие улучшения контейнерной модели после готовых frames/swimlanes;
- step-by-step просмотра и анимации запросов;
- нескольких flow/scenario внутри одной диаграммы;
- real-time collaboration;
- AI-функций;
- version history и compare;
- сложной кастомизации embed;
- folder structure;
- self-hosted deployment;
- enterprise-функций;
- полноценного billing до closed beta.

---

## 9. Этапы релиза

### 9.1. Internal alpha

Объём: публикация, public viewer, iframe и autosave.

Критерий перехода: основной сценарий проходит на staging без ручных обходов.

### 9.2. Closed production beta

Объём: только приглашённые и зарегистрированные пользователи, security cleanup, monitoring и backups.

Критерий перехода: production выдерживает несколько design partners без потери данных и critical security incidents.

### 9.3. Design-partner beta

Объём: 3–5 payment/API-команд, payment template и аналитика воронки.

Критерий перехода: подтверждено, что клиенты могут дойти до embed и возвращаются для обновления опубликованных схем.

### 9.4. Public free launch

Объём: self-service onboarding, Free plan, abuse protection, legal-страницы и стабильная эксплуатация.

Критерий перехода: публичная регистрация и публикация не требуют ручного участия команды.

### 9.5. Paid launch

Объём: checkout, subscription lifecycle, billing webhooks, invoices и снятие branding.

Этап не блокирует closed beta и требует отдельного подтверждённого бизнес-решения о billing provider и модели оплаты.

---

## 10. Финальный launch checklist

Перед открытием production beta все пункты ниже должны быть подтверждены:

- [ ] Сценарий create → publish → embed → update проходит на production.
- [ ] Private diagram нельзя получить через public API или public routes.
- [ ] `Unpublish` и rotation закрывают старые ссылки.
- [ ] Autosave не теряет данные при типовых сетевых сбоях.
- [ ] Access control и IDOR-проверки пройдены.
- [ ] Production email flow работает.
- [ ] Rate limits и security headers включены.
- [ ] Backup создаётся, а восстановление из него проверено.
- [ ] Health checks, logs, errors и uptime наблюдаются.
- [ ] Rollback и incident contacts описаны.
- [ ] Staging smoke test и production smoke test пройдены.

---

## 11. Открытые бизнес-решения

До соответствующих этапов нужно отдельно подтвердить и зафиксировать в [business.md](business.md):

1. Нужен ли billing в первом public release или paid launch идёт отдельным этапом.
2. Как именно считается лимит Free plan в пять схем.
