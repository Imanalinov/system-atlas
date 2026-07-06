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
- Дизайн-токены бренда и light/dark тема описаны в `src/styles.css` (CSS-переменные + oklch); тему переключает `ThemeProvider`/`ThemeToggle` через класс `dark` на `html`. Тема **dark-first**: дефолт — тёмная (выставляется инлайн-скриптом в `index.html` до первой отрисовки), light остаётся переключателем. Визуальный язык — см. раздел «Визуальный язык» ниже.
- Иконки — `lucide-react`. Новые компоненты добавлять через `npx shadcn add <name>` (ляжет в `src/shared/ui`).
- Направление diagrams живёт в `apps/frontend/src/directions/diagrams` (pages, components, api, data, types).
- Базовые модули `auth` и `core` (`apps/frontend/src/modules/`) и общий слой `shared/` не относятся к направлению, общая frontend-структура описана в корневом `AGENTS.md`.
- Frontend отвечает за editor UI, canvas, auth flow и основные пользовательские сценарии.
- Share modal и public diagram viewer временно убраны с фронта (код и публичный роут `/d/:publicId` удалены). Продуктовый фокус публичных схем/embed при этом не меняется — см. [business.md](business.md); это техническое временное состояние, реализацию share нужно будет вернуть.
- Backend-логику, хранение данных и правила доступа не реализовывать на frontend как источник истины.
- Если frontend-изменение меняет пользовательский сценарий, роли, доступы, публичность схем, share/embed поведение или бизнес-логику направления diagrams, обновлять `business.md` или другой связанный документ направления.

## Визуальный язык

Принятое решение (редизайн #7, зафиксировано 2026-06-24, реализовано):

> Визуальный язык System Atlas — **технический / Linear-like**: сдержанный хром, нейтральные холодные серые, тонкие границы (1px), плоские контролы без теней, малый радиус, плотные осмысленные отступы; акцент на содержимом полотна, а не на декоре.

- **Тема**: dark-first (см. выше), light — полноценный переключатель.
- **Акцент**: сине-голубой (oklch hue ~250), а не дефолтный shadcn-фиолетовый. Задан токеном `--primary`/`--ring` в `styles.css`.
- **Радиус**: `--radius: 0.5rem`.
- **Типографика**: основной шрифт Inter (`--font-sans`); моноширинный стек `--font-mono` (JetBrains Mono + системный fallback, без новых зависимостей) используется для технических меток — eyebrow в `PageHeader`, метка Workspace и секционные подписи редактора (Blocks / Properties / группы палитры).
- **Примитивы `shared/ui`**: плоские (без `shadow-xs`), карточки уплотнены (`gap`/`padding` 5, `rounded-lg`, без тени); у диалога — `backdrop-blur` оверлея.
- **Сайдбар**: активный пункт навигации помечается тонким акцентным левым индикатором, а не плотной заливкой.
- **Полотно**: `AtlasCanvas` передаёт `colorMode` из темы в React Flow — встроенные Controls/MiniMap/Background синхронизированы с light/dark. Ноды (`DiagramNode`) и подписи связей (`LabeledEdge`) — плоские, на бордерах, с акцентным выделением.
- **Auth**: общий `AuthShell` использует сдержанную техническую сетку с радиальным затуханием + одно мягкое акцентное свечение (вместо цветных градиентных блобов).

При добавлении новых экранов держаться этого языка: общие токены и примитивы `shared/ui`, без хардкода цветов/теней.

## Интеграция с backend

- При работе с backend-контрактами сверяться с актуальной OpenAPI-документацией.
- Swagger UI: `http://localhost:8000/api/docs`.
- OpenAPI JSON: `http://localhost:8000/api/docs-json`.
- Не придумывать frontend-типы ответов API отдельно от backend-контракта.
- Если API-контракт меняется, обновлять backend DTO/OpenAPI и frontend-клиент вместе с документацией.

## Auth runtime

Принятое security-решение:

> Access token хранится только в памяти текущей вкладки. `localStorage` и другие persistent browser storage для auth token не используются.

`modules/auth/token-runtime.ts` является единственной frontend-точкой чтения и записи access token. Legacy-ключ `system-atlas:access-token` удаляется при bootstrap. После перезагрузки страницы `AuthProvider` восстанавливает сессию через `POST /auth/refresh` по `httpOnly` refresh cookie, затем загружает пользователя через `GET /auth/me`.

HTTP-слой использует single-flight refresh: все параллельные ответы `401` ожидают один общий `refreshPromise`, после успешной ротации повторяют свои исходные запросы, а promise очищается в `finally`. Если refresh неуспешен, access token очищается и пользователь переводится на login. React auth context не отдаёт сам token; authenticated state определяется наличием загруженного `currentUser`.

## Локализация (i18n)

Принятое решение:

> Интерфейс локализуется через **react-i18next**; языки **en/ru**, по умолчанию **English**. Текст в UI не хардкодится, а берётся из словарей через `t()`.

Детали:

- Инфраструктура — `shared/i18n`: `index.ts` инициализирует i18next (+ `i18next-browser-languagedetector`), словари `locales/en.ts` и `locales/ru.ts` по неймспейсам (`common`, `auth`, далее по модулям), аугментация типов `i18next.d.ts` (`t()` проверяется по ключам словаря `en`). Init подключается сайд-эффектом в `main.tsx`.
- Дефолт всегда EN: в detection только `localStorage` (без `navigator`), первый визит = `fallbackLng`; выбор сохраняется и переживает перезагрузку. Переключатель — `shared/ui/language-toggle` (рядом с `ThemeToggle`).
- `useTranslation(['auth', 'common'])` — первый неймспейс дефолтный (`t('login.title')`), к остальным обращаемся с префиксом (`t('common:field.email')`).
- `en.ts` — источник типов (без `as const`, иначе `ru` пришлось бы дублировать литералы); `ru.ts` типизирован как `typeof en`, что гарантирует одинаковый набор ключей.
- Неймспейсы по модулям: `common` (общие поля/действия/валидация), `auth`, `core`, `diagrams`. Плюрализация и интерполяция — средствами i18next (например, `core.projects.diagrams` с `count`, «Updated …» с `count`/`date`).
- Серверные ошибки переводятся вне React: `shared/api/errors.ts` (`getFriendlyErrorMessage`) использует инстанс i18n напрямую (`i18n.t('common:errors.*')`) для 401/403/404 и fallback; сигнатура функции не менялась, поэтому все вызовы остались прежними.
- Прогресс (см. [backlog #9](../../backlog.md)) — завершено по всем модулям: фаза 1 — `auth`; фаза 2 — `core`; фаза 3 — `directions/diagrams` (`EditorPage` + менеджер пресетов `BlockPresetEditor`/`BlockFieldsForm`/`WorkspaceBlockPresetsPage`, метки маркеров) и серверные ошибки. Новые строки добавлять сразу через `t()`.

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

Панель Diagrams: в левой части `EditorPage` есть секция «Diagrams» (`components/DiagramsPanel`) — список диаграмм текущего проекта (query `diagramsKeys.list(projectId)`). Клик по элементу переключает диаграмму (`navigate('/diagrams/editor/:id')`), кнопка `+` создаёт новую диаграмму проекта (`Untitled N`) и открывает её. Активная диаграмма подсвечена. Секция доступна и в read-only (переключение доступно `VIEWER`, создание — только ролям `canCreateDiagram`); правый клик по диаграмме даёт rename/delete (см. [Контекстное меню](#контекстное-меню-проект-и-диаграмма)). Переключение диаграмм и любая внутренняя навигация при несохранённых изменениях проходят через confirm-диалог (см. «Защита от потери работы» ниже). Rename открытой диаграммы синхронизирует и заголовок шапки, и optimistic-lock мету (`updatedAt`), чтобы следующий save не получил ложный 409. Diagrams и Blocks больше не стекаются вместе — они переключаются через rail-панель (ниже).

Rail-панель редактора: слева от aside есть тонкий icon-rail (`w-11`) с кнопкой сворачивания aside (`PanelLeftClose`/`PanelLeftOpen`) и иконками секций — **Diagrams** (`Files`, при наличии `projectId`) и **Blocks** (`Shapes`, в режиме `editable`). Rail и aside реализованы компонентом `components/EditorAside` (composition: содержимое секций приходит снаружи как ReactNode). Aside показывает только активную секцию; клик по иконке переключает секцию и разворачивает свёрнутый aside. Активная секция и свёрнутость сохраняются между сессиями в `localStorage` (`editor:aside:panel`, `editor:aside:collapsed`), дефолт — `diagrams` при наличии панели диаграмм, иначе `blocks`. Свёрнутый aside оставляет на экране только rail, освобождая место под полотно.

### Структура редактора (декомпозиция EditorPage, 2026-07-06)

`pages/EditorPage.tsx` — только композиция экрана (~450 строк вместо ~1700): собирает хуки и компоненты, держит минимум локального состояния (контекст-меню, диалоги, error). Логика вынесена:

- `hooks/useEditorData.ts` — загрузка диаграммы/доступа/списка диаграмм/пресетов через TanStack Query и одноразовая синхронизация доски в `editorStore`;
- `hooks/useEditorSave.ts` — мутация save (optimistic lock, без сброса истории), фоновая генерация preview;
- `hooks/useBoardActions.ts` — все действия над каноном доски (создание/дублирование/удаление, правки свойств, выбор, направление связей, flow);
- `hooks/useEditorHotkeys.ts` — хоткеи инструментов и undo/redo;
- `hooks/useUnsavedChangesGuard.ts` — beforeunload + `useBlocker`;
- `components/EditorHeader`, `EditorAside`, `DiagramsPanel`, `BlocksPalette`, `PropertiesPanel`, `CanvasContextMenuOverlay` — секции UI.

### Защита от потери работы (dirty + guard)

Принятое решение (2026-07-06, аудит fable fixing п.22–23):

> Редактор отслеживает несохранённые изменения (`dirty` в `editorStore`) и не даёт потерять работу молча: закрытие/перезагрузка вкладки — нативное `beforeunload`-предупреждение, внутренняя навигация (переключение диаграмм, уход на главную) — confirm-диалог через `useBlocker`.

- `dirty` ставится при любом изменении контента доски (снимок истории, drag/resize, add/remove, undo/redo) и правке заголовка; селект-изменения и measurement-события React Flow dirty не трогают.
- `markSaved()` снимает флаг после успешного save (история undo/redo при этом сохраняется); `replaceBoard`/`resetBoard` тоже сбрасывают dirty.
- Сохранение больше **не** заменяет доску: id узлов/рёбер стабильны, поэтому после save обновляется только мета (`updatedAt`, title) — undo/redo-история и выбор переживают сохранение.
- Удаление открытой диаграммы/проекта снимает dirty перед навигацией (контент удалён на сервере, блокировать уход бессмысленно).
- Статус в шапке выводится из состояния (`Loading/Saving/Unsaved changes/Saved/Ready`), а не через императивный `setStatus`.
- Автосохранение не реализовано (следующий шаг после dirty-защиты).

### Server-state (TanStack Query)

Принятое решение (2026-07-06, аудит fable fixing п.25):

> Server-state уходит на **TanStack Query** (`QueryClientProvider` в `app/providers.tsx`; `refetchOnWindowFocus` выключен глобально). Первым мигрирован экран редактора; страницы `core` (`WorkspaceProjectsPage`, members и т.д.) остаются на ручных `fetch` и мигрируются по мере работы с зоной.

- Ключи запросов направления — `api/queryKeys.ts` (`diagramsKeys`): detail/list/project/workspace/blockPresets/blockPresetCategories.
- Контент диаграммы не кэшируется (`gcTime: 0`): канон доски живёт в `editorStore`, открытие всегда тянет свежую версию; доска синхронизируется в стор один раз на диаграмму, фоновые refetch канон не трогают.
- Мутации (create/rename/delete диаграммы) инвалидируют `diagramsKeys.list(projectId)`; «избранное» пресетов — optimistic-обновление кэша с откатом при ошибке (`BlocksPalette`).

### Тесты frontend

Тест-раннер — **vitest** (конфиг в `vite.config.ts`, node-окружение); `pnpm test` в `apps/frontend` и корневой `pnpm test` (через `pnpm -r test`) гоняют его вместе с backend-тестами. Покрыт `editorStore` (история undo/redo, группировка жестов, dirty-флаг, replaceBoard/resetBoard). Чистую логику (сторы, утилиты, маппинги) покрывать тестами при изменениях; компонентных тестов пока нет.

### Code splitting

Роуты всех модулей ленивые (route-level `lazy` в `routes.tsx`): auth-страницы, `MainOutlet` + страницы core и направление diagrams грузятся отдельными чанками. `ReactFlowProvider` вынесен в `directions/diagrams/DiagramsShell.tsx` (lazy-layout), поэтому React Flow и редактор не попадают в eager-чанк — страница логина грузит ~360 КБ JS вместо ~772 КБ.

Уточнение (единый экран): редактор и просмотр диаграммы — это один экран `pages/EditorPage`, а не два. Доступ к редактированию определяется ролью workspace: `VIEWER` получает read-only режим (без палитры блоков, без Save, ноды/подписи не двигаются), остальные роли (`canCreateDiagram`) — полноценное редактирование. Отдельной read-only страницы нет; старые ссылки `/diagrams/:diagramId` редиректят на `/diagrams/editor/:diagramId`.

Каноничная модель данных canvas едина: типы в `types/editor.ts` (`CanvasFlowNode`, `CanvasFlowEdge`, `EditorDiagram`), маппинг backend ↔ React Flow в `api/diagrams.ts` (`fromDetail`/`toUpdatePayload`), один компонент ноды `components/DiagramNode` и edge `components/LabeledEdge`. Payment-специфичные типы и компоненты удалены.

Таксономия типов нод генеричная (`DiagramNodeKind`: `service / database / external / component / queue / actor`) — общая для палитры, отрисовки и хранения; payment-виды (actor/merchant/bank/...) убраны вместе с payment-пресетом. См. [business.md](business.md).

### Progressive flow

Принятое продуктовое UX-решение:

> Пользователь сначала создает обычную диаграмму из блоков, связей и подписей. Flow является необязательным слоем поверх существующих связей и не усложняет базовое создание диаграммы.

Минимальный flow использует уже нарисованные связи. Для каждого включенного шага задаются только:

- порядок;
- название;
- необязательное описание.

Создание flow не должно требовать перерисовки схемы, заполнения технических полей или перехода в отдельный сложный редактор. Детальная модель с ветками, payload, endpoint, retry, типами взаимодействий и анимацией откладывается до проверки минимального сценария.

Техническое решение реализовано:

- в rail редактора есть авторская секция **Flow**, доступная только ролям с правом редактирования;
- пользователь выбирает существующую связь на canvas и добавляет ее во flow;
- панель показывает упорядоченный список шагов, позволяет менять порядок, название и необязательное описание, а также удалять связь из flow;
- клик по шагу выбирает соответствующую связь на canvas;
- обычные связи без `flowOrder` не входят во flow и продолжают работать как раньше;
- состояние flow входит в общий `editorStore` как часть `edges`, поэтому изменения участвуют в undo/redo и сохраняются общим действием Save;
- отдельного step-by-step просмотра, анимации и интерактивности iframe пока нет.

Хранение не требует нового API или миграции: `api/diagrams.ts` маппит `flowOrder`, `flowTitle` и `flowDescription` между `CanvasEdgeData` и `DiagramEdge.metadata`. В первой версии у диаграммы один линейный flow; сложные ветки и несколько сценариев отложены.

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

Чувствительность навигации (заданы в `figmaNavigationDefaults`, переопределяются пропами):

- `panOnScrollSpeed = 0.8` — панорамирование тачпадом/колесом чуть отзывчивее дефолта (0.5);
- `minZoom = 0.2`, `maxZoom = 3` — расширенный диапазон зума (дефолт 0.5–2), ближе к FigJam; зум идёт к курсору.

## Edge label

Принятое решение:

> Подпись связи (edge label) независима от геометрии линии и перемещается вдоль неё мышкой. Позиция подписи сохраняется на backend.

Детали:

- Связь рисует кастомный edge `components/LabeledEdge`: линия (`BaseEdge`) и подпись (`EdgeLabelRenderer`) — отдельные сущности, подпись больше не привязана к центру линии.
- Позиция подписи хранится во фронте как `edge.data.labelPosition` (0..1 вдоль пути), drag проецирует курсор на ближайшую точку линии.
- В read-only режиме (`VIEWER`) подпись не перетаскивается: `edge.data.editable=false` отключает drag-хендлеры.
- При сохранении `labelPosition` уходит в `DiagramEdge.metadata.labelPosition` на backend через `PUT /diagrams/:diagramId` — см. [backend.md](backend.md).
- `EditorPage` сохраняет диаграмму через `api/diagrams.ts` (`apiRequest` с авторизацией) с маппингом canvas-модели фронта в backend DTO.

Предыдущее техническое решение (отменено 2026-07-01): использовать `localStorage` как offline-fallback для содержимого диаграмм.

Новое принятое security-решение:

> Содержимое диаграмм не сохраняется и не читается из `localStorage`; ошибки backend или сети всегда возвращаются пользователю без показа локальной копии.

Старые ключи `system-atlas:diagram:*` удаляются при загрузке frontend-модуля diagrams. `localStorage` можно использовать для нечувствительных UI-настроек (например, языка, темы и состояния rail-панели), но не для nodes, edges, metadata или preview диаграмм. Полноценный offline mode не входит в текущий scope: перед его реализацией требуется отдельное продуктовое и security-решение с user-scoped хранением, шифрованием, lifecycle очистки и моделью конфликтов с backend.

## Edge: стороны привязки и маркеры

Принятое решение:

> У связи можно менять сторону привязки (top/right/bottom/left) для начала и конца и иконку маркера каждого конца — без удаления и пересоздания связи. Атрибуты сохраняются на backend.

Детали:

- Нода `components/DiagramNode` рендерит хэндл на каждой из 4 сторон (id = `top|right|bottom|left`); `AtlasCanvas` работает в `connectionMode="loose"`, поэтому любой хэндл служит и source, и target.
- **Хэндлы по hover** (2026-07-06, редизайн UX связей): точки привязки скрыты и появляются при hover блока, при выбранном блоке и во время активной протяжки связи (`useConnection` — хэндлы видны на всех блоках как цели дропа). Хит-зона хэндла 20px при видимой точке 8px (точка рисуется псевдоэлементом). В read-only хэндлы остаются в DOM для якорения рёбер, но невидимы и не интерактивны. Предыдущее решение (постоянно видимые хэндлы 8px) отменено.
- **Создание связи**: drag от хэндла к хэндлу; `connectionRadius={40}` снапит дроп к ближайшему хэндлу, а дроп на тело блока (мимо хэндлов) тоже создаёт связь — `onConnectEnd` находит ноду под курсором (`getIntersectingNodes`) и выбирает ближайшую к точке дропа сторону (`utils/floatingEdge.closestSideToPoint`). Реконнект при этом не затрагивается (guard по `onReconnectStart/End`, т.к. `onConnectEnd` React Flow срабатывает и для реконнекта).
- **Новая связь создаётся без подписи** — подпись добавляется через Properties (позже — дабл-кликом по линии). Предыдущее решение (дефолтная подпись «Next») отменено.
- Сторона привязки хранится в `edge.sourceHandle`/`edge.targetHandle` (id стороны), маркеры — в `edge.markerStart`/`edge.markerEnd`. Базовый набор маркеров: `none | arrow | arrowclosed` (см. `utils/edgeMarkers.ts`); кастомные SVG-маркеры — в [бэклоге](../../backlog.md).
- **Авто-привязка по умолчанию** (2026-07-06, редизайн UX связей): у новой связи оба конца «магнитные» (`edge.data.sourceAuto`/`targetAuto`) — сторона вычисляется на лету при рендере: `LabeledEdge` берёт геометрию нод через `useInternalNode`, а `utils/floatingEdge.autoEdgeSides` тянет конец к соседнему waypoint (если есть) или к центру противоположной ноды. При перемещении блоков линия сама перескакивает на подходящую сторону. `sourceHandle`/`targetHandle` при этом остаются фолбэк-якорем и хранят последнюю фиксированную сторону. Предыдущее решение (сторона всегда фиксируется при создании) отменено; старые связи без auto-ключей в metadata остаются фиксированными.
- **Фиксация стороны**: реконнект DnD (конец связи на другой хэндл/сторону/ноду через `onReconnect` + `reconnectEdge`) фиксирует перетащенный конец — его auto-флаг снимается. Реконнект сохраняет id связи (`shouldReplaceId: false`): стабильные client-id важны для backend и undo-истории. В read-only реконнект выключен (`edgesReconnectable={editable}`).
- В панели свойств `EditorPage` для выбранной связи: селект **Attachment** (`Auto (follows blocks)` / `Fixed sides`; включение делает оба конца авто, выключение фиксирует текущие вычисленные стороны), селекты **Start/End** (маркеры) + кнопка **Swap direction** (меняет местами начало и конец вместе со сторонами, auto-флагами и маркерами) + подсказка про DnD. Отдельных селектов стороны нет — сторона задаётся перетаскиванием.
- Панель свойств (правый aside) рендерится только когда выбран блок или связь; без выбора она скрыта.
- `LabeledEdge` рисует и `markerStart`, и `markerEnd` на `BaseEdge`.
- При сохранении эти атрибуты уходят в `DiagramEdge.metadata` (`sourceHandle`, `targetHandle`, `markerStart`, `markerEnd`) рядом с `labelPosition` — маппинг в `api/diagrams.ts` (`fromDetail`/`toUpdatePayload`); старые связи без этих ключей берут дефолты (source `right`, target `left`, end `arrowclosed`). См. [backend.md](backend.md).

## Точки перегиба связи (waypoints)

Принятое решение:

> Линию связи можно гнуть: добавлять и удалять углы (waypoints) и таскать их, как при редактировании кривой в Figma. Точки сохраняются на backend.

Детали:

- Пока у связи нет точек перегиба, `LabeledEdge` рисует привычный `getSmoothStepPath`. Как только добавлен хотя бы один угол — путь становится ломаной через точки перегиба **со скруглёнными углами** (2026-07-06): каждый угол скругляется квадратичной кривой `Q` с радиусом 8, кламп к половине короткого соседнего сегмента (`utils/edgePath.toRoundedPolyline`, чистая функция с тестами). Прежняя острая ломаная отменена — визуальный язык линии единый со smoothstep.
- Точки хранятся как `edge.data.waypoints` (массив `{ x, y }` в координатах полотна; тип `CanvasEdgePoint`).
- Редактирование доступно только когда связь выбрана и `editable`: точки-углы тащатся (`screenToFlowPosition`), двойной клик по углу удаляет его, клик по «+» на середине сегмента добавляет новый угол в этот сегмент. В read-only ручки не рендерятся.
- **Осевой снап** (2026-07-06): при перетаскивании точка прилипает по x/y к соседним точкам пути (включая концы связи) в пределах порога 6 экранных пикселей (делится на zoom) — сегменты легко выравниваются в горизонталь/вертикаль (`utils/edgePath.snapPointToNeighbors`).
- Удаление выбранной точки: одиночный клик по углу (без сдвига — отличаем от драга по порогу `WAYPOINT_CLICK_SLOP`) фокусирует точку, подсвечивает её и показывает рядом мини-меню «Удалить точку»; та же точка удаляется клавишей `Delete`/`Backspace`. Клавиатурный хендлер навешен на `window` в **capture-фазе** и `stopPropagation`, чтобы опередить глобальный delete React Flow (иначе удалилась бы вся связь); ввод в полях (`input`/`textarea`/`contentEditable`) хендлер пропускает. Фокус точки снимается, когда связь перестаёт быть выбранной.
- При сохранении `waypoints` уходят в `DiagramEdge.metadata.waypoints` (маппинг в `api/diagrams.ts`); связи без точек остаются на smoothstep. См. [backend.md](backend.md).

## Контекстное меню (проект и диаграмма)

Меню по правому клику в двух местах, через общий примитив `shared/ui/context-menu` (обёртка над Radix `@radix-ui/react-context-menu`, стиль как у остальных `shared/ui`):

- карточка проекта на главной (`WorkspaceProjectsPage`): пункты **Rename** / **Delete project**, видны только OWNER/ADMIN (`canCreateProject`);
- диаграмма в панели Diagrams редактора (`EditorPage`): пункты **Rename** / **Delete diagram**, видны только в режиме `editable`.

Действия используют переиспользуемые лёгкие диалоги `shared/ui/RenameDialog` (одно поле имени) и `shared/ui/ConfirmDialog` (подтверждение, в т.ч. деструктивное) — а не точечные реализации. Удаление всегда через подтверждение. Проект: `mainApi.updateProject`/`deleteProject` (как у шестерёнки настроек). Диаграмма: `mainApi.renameDiagram` (`PATCH /diagrams/:id`) и `mainApi.deleteDiagram` (`DELETE /diagrams/:id`, см. [backend.md](backend.md)); после удаления открытой диаграммы редактор переключается на соседнюю или уходит на главную, переименование открытой синхронизирует заголовок шапки.

## Контекстное меню элементов на полотне

Правый клик по элементу на canvas (`EditorPage`) открывает лёгкое контекстное меню по координатам курсора. Меню доступно только в `editable` режиме; в read-only оно не перехватывает взаимодействие. Правый клик по пустому месту остаётся частью Figma-like навигации (`panOnDrag: [1, 2]`) и не открывает меню.

- Правый клик по ноде (`diagramNode`, `textNode`, `stickyNode`; старые `shapeNode` тоже поддерживаются при открытии существующих данных) выбирает её, если она не входила в текущий выбор, и показывает действия **Duplicate** / **Delete**.
- Правый клик по связи выбирает её, если она не входила в текущий выбор, и показывает **Swap direction** / **Delete**.
- Если элемент уже входит в групповой выбор, delete из меню удаляет весь текущий выбор через общий `deleteSelected()`.
- Все действия пишут в историю изменений через `takeSnapshot()`, поэтому откатываются через undo/redo.

## Размер блока на полотне

Принятое решение:

> Блок можно ресайзить прямо на полотне за углы/края; заданный размер сохраняется на backend.

Детали:

- `components/DiagramNode` рендерит `NodeResizer` (React Flow), видимый только когда нода выбрана и доступно редактирование; корневой div ноды тянется на 100% (`h-full w-full`) с минимумами `min-w-[160px]`/`min-h`.
- Флаг редактируемости приходит нодам через контекст `presets/editableContext` (`EditableProvider value={editable}` в `EditorPage`), а не через данные каждой ноды — поэтому в read-only ресайз скрыт.
- Размер сохраняется только при явном ресайзе: `node.width`/`node.height` → `DiagramNode.metadata.width`/`height` (не measured-габариты, иначе блок перестал бы расти под контент). Маппинг — `api/diagrams.ts`; ноды без размера остаются по контенту. См. [backend.md](backend.md).

## Preview карточки проекта

> Карточка проекта в `WorkspaceProjectsPage` показывает снапшот-тамбнейл его первой диаграммы как обложку; при отсутствии превью — fallback на иконку типа.

- Подход — **статический снапшот** (не живой React Flow в каждой карточке): `utils/diagramSnapshot.captureDiagramPreview` снимает текущие ноды в PNG (`html-to-image` + `getNodesBounds`/`getViewportForBounds`, fitView, фикс. размер). Ошибка генерации не срывает save.
- Тайминг (2026-07-06, аудит п.24): генерация вынесена из критического пути save. Снапшот снимается **в фоне после успешного сохранения** и отправляется полем `previewImage` со **следующим** `PUT /diagrams/:diagramId`; PUT без поля `previewImage` сохраняет прежний тамбнейл на backend. Пауза перед сохранением исчезла ценой отставания превью на одно сохранение.
- Технический контракт preview: PNG data URL, не более `400 × 300` пикселей и `512 KiB` после base64-декодирования. Frontend генерирует снапшот ровно `400 × 300` с `pixelRatio: 1`.
- `previewImage` хранится на backend (`Diagram.previewImage`) и возвращается в `DiagramSummary`, поэтому карточке хватает `getDiagrams(projectId)` без дочитывания полной диаграммы.
- У существующих диаграмм превью появляется после первого пересохранения; до этого карточка показывает иконку типа.

## Архитектура редактора-доски (FigJam-направление, #18/#20)

Это целевой дизайн редактора как доски (FigJam/Figma whiteboard), к которому идём отдельными пунктами под зонтиком [#18]. Спроектировано в [backlog #20](../../backlog.md); часть уже реализована (#1, #12, #15, #16, #17).

Принятое решение (архитектура состояния):

> Канон состояния редактора живёт в **отдельном editor-store** (Zustand), а React Flow — это **контролируемый слой рендера**, а не источник правды.

Шаг 1 сделан (#18): канон доски (ноды, связи, выбор) вынесен из локального `useState`/`useNodesState`/`useEdgesState` `EditorPage` в `store/editorStore.ts` (Zustand). Сеттеры стора повторяют сигнатуру React-сеттеров (`value | updater`), а `onNodesChange`/`onEdgesChange` реализованы через `applyNodeChanges`/`applyEdgeChanges` — поэтому контролируемый режим React Flow продолжает эмитить правки (в т.ч. `replace` от `useReactFlow().setEdges` в `LabeledEdge`) через `onEdgesChange`, и поведение не изменилось. Стор глобальный (один редактор открыт за раз); `resetBoard()` чистит доску при открытии другой диаграммы.

Шаг 2 сделан (#18): в стор добавлены `tool: EditorTool` и `setTool` (`resetBoard()` возвращает инструмент в `select`). Тип `EditorTool` — юнион `select/hand/text/sticky/connector`; активны `select/hand/text/sticky`, а `connector` остаётся handle-based без отдельного режима. Плавающий `Toolbar` (`components/Toolbar.tsx`) рендерится поверх канвы только при `editable` и задаёт инструмент; есть хоткеи `V`/`H`/`T`/`S`. Из инструмента `EditorPage` выводит пропсы навигации React Flow: `hand` — `panOnDrag: true` (pan левой кнопкой по всему холсту), `selectionOnDrag: false`, `nodesDraggable`/`elementsSelectable: false`, курсор `grab`; `select` — дефолтное поведение канвы (`nodesDraggable` по роли, рамка выделения). `AtlasCanvas` остаётся generic — пропсы инструмента переопределяют `figmaNavigationDefaults`, т.к. спредятся после них.

Шаг 3 сделан (#18): выбор обобщён до групп. В сторе вместо одиночных `selectedNodeId/selectedEdgeId` — массивы `selectedNodeIds/selectedEdgeIds` с `setSelection`/`clearSelection`; `onSelectionChange` React Flow синхронизирует их в канон. Properties-панель `EditorPage` показывает один элемент только при ровно одном выбранном (нода или связь); при группе (`>1`) — заголовок «Выбор» и счётчик, а кнопка удаления в шапке (`deleteSelected`) чистит весь выбор: ноды + связи, привязанные к ним по `source`/`target`, + явно выбранные связи. Групповой bbox рисует `components/SelectionBounds.tsx` — пунктирный прямоугольник вокруг нод (показывается от 2 нод), позиционируется в координатах полотна через `ViewportPortal`, а размеры берёт из internal-стора RF (`useStore` → `nodeLookup`, `internals.positionAbsolute` + `measured`), поэтому автоматически трекает pan/zoom. Рамка выделения по drag и shift-клик — встроенное поведение React Flow (включено в навигации #15).

Шаг 4 сделан (#18): добавлен первый небоковый тип элемента — `text`. Каноничная нода доски стала дискриминированным объединением `CanvasFlowNode = CanvasBlockNode | CanvasTextNode` по `nodeType` (`'diagramNode' | 'textNode'`); блок рендерит `DiagramNode` (типизирован `CanvasBlockNode`), текст — `components/TextNode.tsx`. Инструмент `text` в Toolbar (иконка `Type`, хоткей `T`): клик по пустому холсту (`onPaneClick` + `screenToFlowPosition` через инстанс из `onInit`) ставит пустую текст-ноду в точке клика и возвращает инструмент в `select`. `TextNode` сам пишет правки своего текста в стор по `id` (инлайн-`textarea` с классами `nodrag`/`nowheel`; новая пустая нода сразу в режиме ввода, дабл-клик открывает редактирование, Esc/блюр фиксируют). Properties для текста — размер шрифта и выравнивание (`updateSelectedTextNode`), выбор ноды узко проецируется по типу (`selectedBlockNode`/`selectedTextNode`). Хранение — `DiagramNode` с `metadata.kind='text'`, маппинг в `api/diagrams.ts` (`fromDetail`/`toNodePayload`), см. [backend.md](backend.md).

Шаг 5 сделан (#18): добавлен элемент `sticky` (цветной стикер). Объединение нод расширено до `CanvasBlockNode | CanvasTextNode | CanvasStickyNode`; рендер — `components/StickyNode.tsx` (инлайн-`textarea` как у текста, плюс цветной фон и ресайз через `NodeResizer` с сохранением размера в metadata). Палитра цветов вынесена в data-модуль `presets/stickyColors.ts` (`STICKY_COLORS`/`STICKY_COLOR_KEYS`/`DEFAULT_STICKY_COLOR`) — по аналогии с `accents.ts`/`icons.ts`. Инструмент `sticky` в Toolbar (иконка `StickyNote`, хоткей `S`): click-to-place ставит стикер дефолтного размера (`handlePaneClick` обобщён на text+sticky) и возвращает `select`. Properties стикера — выбор цвета свотчами (`updateSelectedStickyNode`). Хранение — `DiagramNode` c `metadata.kind='sticky'` (текст в `metadata.text`, цвет/размер в metadata), маппинг там же, см. [backend.md](backend.md).

Предыдущий шаг 6 (#18): элемент `shape` (фигуры `rectangle`/`ellipse`/`diamond`/`arrow`) был добавлен в редактор, но текущим решением инструмент фигур убран из UI. Новые фигуры больше нельзя создать через Toolbar, хоткей `R` отключён, а Properties-панель больше не показывает настройки shape. Совместимость чтения старых `shapeNode` оставлена: `ShapeNode` и маппинг `metadata.kind='shape'` остаются, чтобы ранее сохранённые диаграммы открывались без потери данных.

Инструмент `connector` решено отдельным режимом не вводить: связи между блоками создаются перетаскиванием от хэндла к хэндлу (#1/#17), этого достаточно. Значение `'connector'` остаётся в типе `EditorTool` как задел, но в Toolbar не выводится. На этом последовательность шагов #18 завершена.

Состояние (`editorStore`):

- Элементы доски в текущем editor UI — **blocks / lines / stickers / text**. Shape-элементы оставлены только как backward-compatible отображение старых данных.
- Выбор — `selectedIds: ElementId[]` (обобщение текущих `selectedNodeId`/`selectedEdgeId` до групп).
- Инструмент — `tool: 'select' | 'hand' | 'text' | 'sticky' | 'connector'`.
- Вьюпорт — `{ x, y, zoom }`.
- История изменений — `past/future` стек в `editorStore` для undo/redo. Снимок хранит канон доски (`nodes/edges`) без выбора и инструмента; загрузка диаграммы сбрасывает историю, **сохранение — нет** (id стабильны, доска после save не заменяется). Drag/resize и перетаскивание подписи/точек связи группируются в один шаг, property-панель создаёт один шаг на редактирование поля. Measurement-события `dimensions` React Flow (без `resizing`) в историю не пишутся. Хоткеи: `Cmd/Ctrl+Z` — undo, `Cmd/Ctrl+Shift+Z` или `Ctrl+Y` — redo; в полях ввода остаётся нативный undo.
- Dirty-флаг — `dirty` в `editorStore` (см. «Защита от потери работы» выше).
- Действия — `addElement`/`updateElement`/`removeElement`/`moveElement`, `select`/`clearSelection`, `setTool`, `setViewport`.

React Flow как слой рендера:

- Store → производные `nodes` (blocks/stickers/text, плюс legacy shapes) и `edges` (lines) через мемо-селекторы; типы доски — это разные `nodeType`-компоненты (`DiagramNode` для блока, `StickyNode`, `TextNode`, legacy `ShapeNode`), связи — `LabeledEdge`.
- Колбэки React Flow (`onNodesChange`/`onConnect`/`onSelectionChange`/`onMoveEnd`) диспатчат изменения обратно в store (позиции, размеры, выбор, вьюпорт). Линии остаются подключёнными к блокам, т.к. ссылаются на их `id` — геометрия пересчитывается при перемещении блока.

Инструменты (`tool`):

- `select` — выбор/перетаскивание (дефолт); `hand` — pan везде, выбор выключен; `text`/`sticky` — click-to-place (создание элемента в точке клика и возврат в `select`); `connector` — drag от блока к блоку создаёт линию.
- Плавающий `Toolbar` (новый компонент) задаёт `tool`; курсор и интерактивные флаги React Flow зависят от `tool`.

Выбор и control points (правило FigJam):

- Control points показываются **только у выбранного** элемента и рисуются его компонентом по типу: блок — `NodeResizer` (#16), линия — концы привязки + точки перегиба (#12, #17). У невыбранных скрыты; при выборе линии видны только её control points.
- Одиночный выбор → Properties панель элемента; групповой (`selectedIds.length > 1`) → общий bounding box и групповые действия (выравнивание/распределение — позже). Клик по пустому месту сбрасывает выбор (дефолт React Flow).

Хранение: новые типы (sticky/text; legacy shape только для совместимости) ложатся в существующий `DiagramNode` с дискриминатором `type` и спецификой в `metadata` (Json, без миграции для MVP — как уже сделано для размеров и waypoints); линии — `DiagramEdge`. См. [backend.md](backend.md).

Последовательность работ (отдельные пункты под #18): (1) вынести editor-store, RF — контролируемый; (2) `tool` + `Toolbar` (`select`/`hand`); (3) групповой выбор (`selectedIds`) + bbox/действия; (4) `text`; (5) `sticky`; (6) `shape` был добавлен, затем убран из текущего editor UI; `connector` остаётся handle-based. Zustand — новая зависимость, вводится на шаге 1.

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
- Палитра: избранное. Каждый элемент палитры имеет звёздочку-тогл (`Star`); избранные пресеты собираются в отдельную группу **Favorites** сверху палитры (пресет остаётся и в своём сегменте). Избранное **per-user** на backend (`isFavorite` в ответе пресетов; `addBlockPresetFavorite`/`removeBlockPresetFavorite` в `api/blockPresets.ts`, см. [backend.md](backend.md)); тогл оптимистичный, откатывается при ошибке. Звезда видна всегда у избранного и по hover у остальных.
- Страница менеджера встроена в settings-шелл `core`: маршрут `/main/workspaces/:id/settings/block-presets` и пункт сайдбара объявлены в `modules/core` и импортируют страницу из `directions/diagrams` (единичная composition-связь в роутере, не бизнес-логика в core).

## Workspace product launcher

Принятое решение:

> Главная страница workspace — это список проектов как основной контент. Создание нового проекта `diagrams` запускается одним primary-действием `New diagram` в шапке страницы и сразу переводит пользователя в редактор.

UX создания diagram project должен быть похож на быстрый старт в Figma: минимум действий, без обязательной формы перед попаданием в редактор. Название project генерируется автоматически, остальные поля при создании должны быть optional.

Заголовок workspace page не должен перекрывать aside. Layout должен учитывать sidebar и сохранять читаемую область для названия workspace и сетки проектов.

Главная страница workspace показывает существующие проекты карточками (обложка = превью первой диаграммы или иконка типа + относительное время последнего изменения и счётчик диаграмм). Клик по проекту открывает сразу редактор: фронт резолвит первую диаграмму проекта и переходит на `/diagrams/editor/:diagramId`, а если диаграмм нет — создаёт пустую. Промежуточной страницы со списком диаграмм проекта нет — этим управляет aside редактора (см. ниже). При пустом workspace показывается empty-state с primary-CTA `New diagram`.

Создание свёрнуто в одну кнопку `New diagram` (создаёт проект + диаграмму и сразу уводит в редактор). Остальные диаграммы проекта добавляются из панели Diagrams внутри редактора, см. [business.md → Несколько диаграмм в проекте](business.md).

Уточнение (UX-проход редизайна #7, 2026-06-24): пока продукт один (`diagrams`), отдельная секция-лаунчер «Products» карточками убрана — проекты сделаны героем страницы. Секцию-лаунчер вернём, когда появится второе направление.

## Командная палитра (⌘K)

Принятое решение:

> Шелл `/main` (`MainOutlet`) предоставляет командную палитру по `⌘K` / `Ctrl+K` (и кнопке «Search…» в сайдбаре) для быстрой навигации без мыши.

- Компонент `modules/core/components/CommandPalette.tsx` на Radix Dialog (без новых зависимостей); клавиатура: стрелки/Enter/Esc, фильтр по названию.
- Команды: `New diagram` (по роли), навигация Projects / Block presets / Members (по роли), открытие проектов (резолв первой диаграммы → редактор), переключение между workspace. Проекты догружаются при открытии палитры.
- Палитра живёт в общем шелле `/main`; экран редактора (`/diagrams/editor/:id`) — отдельный, там палитры пока нет (кандидат на расширение).
