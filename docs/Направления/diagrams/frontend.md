<!-- Описывает frontend-архитектуру, пользовательские сценарии и ограничения направления diagrams. -->

# diagrams / frontend

Связанные документы: [обзор](README.md), [бизнес-решения](business.md), [backend](backend.md).

## Границы

- Направление живёт в `apps/frontend/src/directions/diagrams`; общие `auth`, `core` и `shared` не принадлежат ему.
- `app/projectDirections.ts` собирает definitions направлений. `modules/core` знает только общий project-direction contract и не импортирует реализации `directions/*`.
- `diagrams` владеет своими routes, API, editor, canvas, presets, patterns, publishing и public viewer.
- Внутренний `core` направления содержит каноническую модель диаграммы, DTO-маппинг, базовый API и query keys; сценарные подмодули зависят от него, но не наоборот.
- `canvas` не зависит от editor store. Редактор передаёт actions-adapter, public viewer — read-only adapter.
- Межмодульные границы защищаются ESLint и integration tests.
- Backend остаётся источником истины по permissions и публичности; frontend-гейты нужны только для UX.
- Frontend `core` и `diagrams` остаются частями одного application и deployment; решение и критерии будущего физического разделения зафиксированы в [обзоре](README.md#архитектурное-решение-core-и-diagrams).

## API и runtime

- Типы request/response генерируются из сохранённого OpenAPI-контракта. После изменения backend DTO или controller нужно запускать `pnpm contracts:generate`; `pnpm contracts:check` проверяет рассинхронизацию.
- Server state обслуживает TanStack Query. Каноническое состояние открытой доски живёт в Zustand editor store, а не в query cache или React Flow.
- Access token хранится только в памяти вкладки. Refresh token недоступен JavaScript и отправляется как `httpOnly` cookie; refresh выполняется single-flight.
- Public route `/p/:publicId` находится вне auth-провайдера и не читает, не восстанавливает и не ротирует приватную сессию посетителя.
- Интерфейс локализуется через `react-i18next`, языки `en/ru`, дефолт — English. Новые строки не хардкодятся.

## Workspace settings и доступ к проектам

- UX явно разделяет workspace-роль и видимость проекта: роль определяет доступные действия, access-настройка — возможность открыть проект.
- Workspace-default показывается как выбор между понятными вариантами «Все участники» и «Только выбранные», без внутренних enum-терминов.
- Проекты показываются компактным списком; в один момент редактируется один выбранный проект с вариантами «Как в workspace», «Все участники» и «Только выбранные».
- Панель проекта всегда показывает итоговую видимость и её источник. Direct grants и groups показываются только когда они влияют на итог: при `RESTRICTED` или при `INHERIT` + workspace-default `EXPLICIT`.
- `OWNER` и `ADMIN` не показываются как disabled-checkboxes: UI отдельно объясняет, что они всегда имеют доступ. Сужающие изменения показывают confirm с понятным описанием немедленного эффекта.

## Editor screen

- Клик по diagram project открывает первую диаграмму прямо в редакторе. Управление плоским списком диаграмм проекта находится в левой панели; промежуточной страницы нет.
- Пустой project автоматически получает пустую диаграмму для пользователя с `editDiagrams`; `VIEWER` видит отдельный read-only empty state.
- Основные инструменты: select, hand, blocks, text, sticky, frames/swimlanes и connections. Shape остаётся legacy-compatible типом, но не основным продуктовым инструментом.
- Панель Add объединяет Templates и Blocks. Payment flow template вставляется как независимая группа элементов без live-связи с pattern.
- Properties показываются только для выбранного объекта. Деструктивные действия требуют подтверждения.
- Командная палитра живёт в общем `/main` shell; редактор остаётся отдельным экраном.

## Сохранение и ошибки

- Autosave работает с debounce; ручной save остаётся дополнительной гарантией.
- Editor store хранит `dirty` и монотонную revision. Запоздавший ответ не может пометить более новые изменения сохранёнными.
- Сохранение отправляет `expectedUpdatedAt`. Конфликт `409` не перезаписывает чужую версию и требует явного решения пользователя.
- Ответ публикации обновляет только поля публикации. `updatedAt` в мете редактора меняют только загрузка, сохранение и rename.
- Временные ошибки повторяются без потери локальных правок. Действие, отбрасывающее изменения, требует подтверждения.
- `beforeunload` защищает закрытие вкладки, router blocker — внутреннюю навигацию.
- Недоступная, удалённая и unpublished public diagram показывают одинаковое нейтральное состояние без раскрытия причины.

## Canvas

- React Flow используется как DOM/SVG rendering и interaction layer; editor store остаётся источником состояния.
- Навигация следует Figma-подобной модели: pan колесом/трекпадом, zoom к курсору, space+drag и middle mouse. Доступная область ограничивает уход canvas далеко от контента.
- Все координаты и размеры контента нормализуются к целым пикселям перед записью в store.
- Поддерживаются group selection, undo/redo, clipboard/duplicate, keyboard nudge, resize, layers, lock/visibility, snap/guides, align/distribute и auto-arrange.
- Backspace/Delete удаляет выбор тем же действием, что и кнопка в Properties: заблокированные элементы остаются, блок и его связи возвращаются одним undo, в read-only режиме клавиша не действует. Встроенное удаление React Flow отключено в общем `AtlasCanvas`.
- Frames являются фоновыми контейнерами. Дочерние координаты относительны frame; swimlanes — layout того же frame без отдельной доменной сущности lane.

## Edge и progressive flow

- Новая связь создаётся drag от side-handle или drop на тело блока. Концы по умолчанию автоматически выбирают подходящую сторону; ручной reconnect фиксирует выбранный конец.
- Edge поддерживает подпись, позицию подписи, start/end markers, цвет, dashed style и редактируемые waypoints. При переносе позиция подписи учитывает её фактический размер и не допускает пересечения с конечными блоками. Старые связи без metadata сохраняют прежние дефолты.
- Waypoints хранятся в координатах canvas; углы снапятся по осям и могут скругляться только визуально.
- Минимальный progressive flow — необязательный порядок существующих edges с title и description. Линейный flow остаётся дефолтом; автор может добавить к шагу явную развилку с вопросом и подписанными переходами на существующие шаги. Flow не требуется для обычной диаграммы.
- Копия связей с шагами продолжает flow: новые шаги получают следующие номера в исходном порядке, варианты развилки ведут на копии. Если скопировано меньше двух вариантов, развилка в копии не создаётся. Удаление шага закрывает разрыв в нумерации.
- Настройка и просмотр шагов находятся в самостоятельной секции **Steps** левого rail рядом с Diagrams и Layers. Секция шире стандартных панелей и содержит список шагов, source/target, title, description, изменение порядка, удаление, добавление выбранной связи и настройку развилки. В read-only режиме список, структура развилок и навигация доступны без действий редактирования.
- Flow playback работает только на экране редактора и доступен также в read-only режиме. Над canvas остаётся компактная playback-панель без настроек шагов. Её временное состояние не попадает в editor store, undo или autosave: render-слой подсвечивает active edge и конечные nodes, приглушает остальные элементы, а viewport фокусируется на текущем шаге. Автопереход идёт раз в 3 секунды без зацикливания; доступны pause, previous, next и stop. При достижении развилки autoplay останавливается, панель явно показывает вопрос и варианты, а выбранный переход продолжается в прежнем playback-режиме. Previous возвращает по фактически пройденному пути и позволяет изменить выбор. Выбор шага доступен из секции Steps. `prefers-reduced-motion` отключает анимацию viewport и presentation-переходы.
- Future scope: obstacle-aware orthogonal routing, семантические типы request/response/event/async, анимация запросов и полноценный step-by-step public view/iframe.

## Block presets

- Системные presets глобальны и read-only; workspace presets доступны во всех проектах workspace.
- Preset задаёт identity блока и схему необязательных custom fields. Значения принадлежат node и становятся публичными вместе со всей опубликованной диаграммой.
- Categories группируют presets по сегментам; текущий системный сегмент — Payments.
- Избранное хранится per-user на backend. Полное управление presets находится в workspace settings, быстрое создание доступно из редактора.

## Публикация и public view

- Publish controls видны только пользователю с `editDiagrams`. Диалог предупреждает, что весь canvas станет публичным.
- Диалог выдаёт URL и iframe, показывает preview и позволяет unpublish/rotate ссылку и менять допустимые public settings.
- Public viewer использует тот же canvas в read-only режиме, не содержит editor controls и приватных workspace/project данных.
- App запрещает embedding по умолчанию; public route получает отдельную CSP `frame-ancestors`.
- Просмотры считаются агрегированно; preview автора не увеличивает аналитику.

## Проверка и future scope

- Изменённая логика editor store, geometry, permissions UX и route composition должна сопровождаться релевантными тестами.
- Launch-проверки перечислены в [launch-plan.md](launch-plan.md).
- После MVP подтверждены group/ungroup, экспорт PNG/SVG/PDF/clipboard и выбранной области, расширенный routing и публичный flow presentation.
