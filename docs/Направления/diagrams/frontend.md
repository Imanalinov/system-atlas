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
- Frontend отвечает за editor UI, canvas, auth flow и основные пользовательские сценарии.
- Share modal и public diagram viewer временно убраны с фронта (код и публичный роут `/d/:publicId` удалены). Продуктовый фокус публичных схем/embed при этом не меняется — см. [business.md](business.md); это техническое временное состояние, реализацию share нужно будет вернуть.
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

## Editor screen

Принятое решение:

> `diagrams` использует общий canvas/editor component System Atlas, но экран редактора схемы остается отдельным frontend-экраном направления `diagrams`.

Общий canvas отвечает за базовые механики рабочей области: отображение схемы, перемещение, масштабирование и общие canvas-взаимодействия. Экран редактора `diagrams` отвечает за продуктовый layout вокруг canvas: панели, действия, настройки, сценарии, share/embed flow и инструменты, специфичные для схем документации.

Это решение важно для будущих продуктов: `system-map`, `infrastructure`, `entity-details` и `ai-assistant` смогут использовать тот же общий canvas, но собирать собственные editor screens со своей логикой и UX.

Уточнение (единый экран): редактор и просмотр диаграммы — это один экран `pages/EditorPage`, а не два. Доступ к редактированию определяется ролью workspace: `VIEWER` получает read-only режим (без палитры блоков, без Save, ноды/подписи не двигаются), остальные роли (`canCreateDiagram`) — полноценное редактирование. Отдельной read-only страницы нет; старые ссылки `/diagrams/:diagramId` редиректят на `/diagrams/editor/:diagramId`.

Каноничная модель данных canvas едина: типы в `types/editor.ts` (`CanvasFlowNode`, `CanvasFlowEdge`, `EditorDiagram`), маппинг backend ↔ React Flow в `api/diagrams.ts` (`fromDetail`/`toUpdatePayload`), один компонент ноды `components/DiagramNode` и edge `components/LabeledEdge`. Payment-специфичные типы и компоненты удалены.

Таксономия типов нод генеричная (`DiagramNodeKind`: `service / database / external / component / queue / actor`) — общая для палитры, отрисовки и хранения; payment-виды (actor/merchant/bank/...) убраны вместе с payment-пресетом. См. [business.md](business.md).

## Canvas rendering (почему React Flow, а не нативный canvas/WebGL)

Принятое решение:

> Полотно строим на React Flow (`@xyflow/react`, общий `shared/canvas/AtlasCanvas`). Это DOM/SVG-рендер: ноды — HTML-элементы, связи — SVG-пути; «canvas» здесь в смысле бесконечного pan/zoom-полотна, а не HTML5 `<canvas>`/WebGL. Переход на нативный canvas/WebGL отложен и делается только по триггерам ниже.

Почему отказались от нативного `<canvas>`/WebGL сейчас:

- Ноды — богатые интерактивные React-компоненты (`DiagramNode`: иконки, handles, инпуты, кастомные поля). На DOM мы бесплатно получаем рендер текста, обработку событий, фокус, доступность, стилизацию Tailwind/shadcn и тёмную тему. На `<canvas>` всё это (текст, hit-testing, выделение, a11y) пришлось бы реализовывать вручную.
- React Flow даёт готовые pan/zoom, выделение, minimap, controls и модель nodes/edges — меньше кода и быстрее разработка MVP.
- Минус DOM/SVG — хуже масштабируется на очень больших графах; для нашего масштаба (архитектурные/payment-схемы, десятки–сотни нод) это приемлемо.

Триггеры пересмотреть решение в пользу canvas/WebGL:

- очень большие графы (тысячи нод) с реальными проблемами производительности;
- тяжёлая анимация (будущая «симуляция запросов»/packet-tracer, см. [business.md](business.md));
- дешёвый рендер множества preview/thumbnail — но для превью выбран статический снапшот, а не живой React Flow в каждой карточке (реализовано, см. «Preview карточки проекта» ниже).

## Canvas navigation

Принятое решение:

> Общий canvas System Atlas использует Figma-подобную модель навигации по полотну. Это поведение по умолчанию для всех направлений и задаётся в `shared/canvas/AtlasCanvas`, направление может переопределить его пропами.

Модель управления:

- два пальца по тачпаду — панорамирование (pan);
- pinch и `Cmd/Ctrl + scroll` — масштабирование (zoom);
- пробел + drag, средняя или правая кнопка мыши — панорамирование;
- drag по пустому месту — рамка выделения;
- drag по ноде — перемещение ноды.

## Edge label

Принятое решение:

> Подпись связи (edge label) независима от геометрии линии и перемещается вдоль неё мышкой. Позиция подписи сохраняется на backend.

Детали:

- Связь рисует кастомный edge `components/LabeledEdge`: линия (`BaseEdge`) и подпись (`EdgeLabelRenderer`) — отдельные сущности, подпись больше не привязана к центру линии.
- Позиция подписи хранится во фронте как `edge.data.labelPosition` (0..1 вдоль пути), drag проецирует курсор на ближайшую точку линии.
- В read-only режиме (`VIEWER`) подпись не перетаскивается: `edge.data.editable=false` отключает drag-хендлеры.
- При сохранении `labelPosition` уходит в `DiagramEdge.metadata.labelPosition` на backend через `PUT /diagrams/:diagramId` — см. [backend.md](backend.md).
- `EditorPage` сохраняет диаграмму через `api/diagrams.ts` (`apiRequest` с авторизацией) с маппингом canvas-модели фронта в backend DTO; localStorage остаётся offline-fallback.

## Preview карточки проекта

> Карточка проекта в `WorkspaceProjectsPage` показывает снапшот-тамбнейл его первой диаграммы; при отсутствии превью — fallback на иконку типа.

- Подход — **статический снапшот** (не живой React Flow в каждой карточке): при сохранении в `EditorPage` `utils/diagramSnapshot.captureDiagramPreview` снимает текущие ноды в PNG (`html-to-image` + `getNodesBounds`/`getViewportForBounds`, fitView, фикс. размер) и отправляет как `previewImage` в `PUT /diagrams/:diagramId`. Ошибка генерации не срывает save.
- `previewImage` хранится на backend (`Diagram.previewImage`) и возвращается в `DiagramSummary`, поэтому карточке хватает `getDiagrams(projectId)` без дочитывания полной диаграммы.
- У существующих диаграмм превью появляется после первого пересохранения; до этого карточка показывает иконку типа.

## Block presets

Принятое решение:

> Блоки редактора задаются пресетами (системные + workspace), а не хардкодом. Палитра и рендер нод data-driven; кастомные поля пресета редактируются в Properties.

Детали:

- Пресеты грузятся в `EditorPage` по workspace через `api/blockPresets.ts` и раздаются нодам через `presets/presetsContext` (`PresetsProvider`/`usePreset`) — live-reference по `presetId`.
- Иконка пресета/поля — имя из курируемого реестра `presets/icons.ts` (имя строкой в БД → lucide-компонент), цвет — токен из `presets/accents.ts`. Компонент в БД не хранится.
- Нода (`CanvasNodeData`) хранит `presetId`, ключ пресета `type`, `title`, `description` и значения полей `fields`; `presetId` и `metadata.fields` проходят через `fromDetail`/`toUpdatePayload` (см. [backend.md](backend.md)).
- Кастомные поля рисует `components/BlockFieldsForm` по схеме пресета (типы `text / long-text / link / number / date / boolean / select`); значения пишутся в `node.data.fields`.
- Менеджер пресетов — страница направления `pages/WorkspaceBlockPresetsPage` (CRUD пресета и полей, `components/BlockPresetEditor`, `components/IconPicker`). Доступ — роли `canCreateDiagram`; системные пресеты read-only.
- Пресеты группируются по сегментам (`BlockPresetCategory`): менеджер показывает вкладки (All + сегменты + «Other» для пресетов без категории) и поиск по названию; в редакторе пресета — селект Segment. Палитра редактора тоже группирует блоки по сегментам и имеет поиск. Категории грузятся через `getBlockPresetCategories`, у пресета — `categoryId`.
- Страница менеджера встроена в settings-шелл `core`: маршрут `/main/workspaces/:id/settings/block-presets` и пункт сайдбара объявлены в `modules/core` и импортируют страницу из `directions/diagrams` (единичная composition-связь в роутере, не бизнес-логика в core).

## Workspace product launcher

Принятое решение:

> Главная страница workspace — это список проектов как основной контент. Создание нового проекта `diagrams` запускается одним primary-действием `New diagram` в шапке страницы и сразу переводит пользователя в редактор.

UX создания diagram project должен быть похож на быстрый старт в Figma: минимум действий, без обязательной формы перед попаданием в редактор. Название project генерируется автоматически, остальные поля при создании должны быть optional.

Заголовок workspace page не должен перекрывать aside. Layout должен учитывать sidebar и сохранять читаемую область для названия workspace и сетки проектов.

Главная страница workspace показывает существующие проекты карточками (превью первой диаграммы или иконка типа + относительное время последнего изменения, например «Updated 2h ago»). Клик по проекту открывает сразу canvas: фронт резолвит первую диаграмму проекта и переходит на `/diagrams/editor/:diagramId`, а если диаграмм нет — создаёт пустую. Промежуточный экран со списком диаграмм проекта из этого потока убран. При пустом workspace показывается empty-state с primary-CTA `New diagram`.

Уточнение (UX-проход редизайна #7, 2026-06-24): пока продукт один (`diagrams`), отдельная секция-лаунчер «Products» карточками убрана — проекты сделаны героем страницы, а создание свёрнуто в одну кнопку `New diagram`. Секцию-лаунчер вернём, когда появится второе направление.
