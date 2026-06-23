# connected-docs frontend

Этот файл фиксирует frontend-решения направления `connected-docs`.

---

# 1. Возможный UI

Frontend направления должен помочь пользователю видеть документацию не как плоский список страниц, а как связанную карту знаний внутри workspace.

Возможные экраны:

- список документационных страниц внутри workspace или project;
- страница документа с rich text / markdown содержимым;
- боковая панель связанных объектов;
- вставка схем из `diagrams`;
- ссылки на проекты, сущности, flows и инфраструктуру;
- глобальный поиск по документации и связанным объектам.

---

# 2. Возможные связи в интерфейсе

Документ может ссылаться на:

- workspace;
- project;
- diagram;
- diagram node или edge;
- system-map entity;
- infrastructure resource;
- decision;
- external URL;
- AI-generated explanation.

---

# 3. Ограничение на будущее

Direction modules не должны импортировать друг друга напрямую. Если frontend `connected-docs` должен показывать объект другого направления, связь должна идти через общий contract, API или shared view model без переноса бизнес-логики направления в `shared/`.

---

# 4. Не делаем сейчас

Сейчас не проектируем детальный редактор документации.

До отдельного решения не фиксируем:

- markdown или rich text как основной формат;
- nested pages;
- comments;
- collaborative editing;
- version history;
- public docs portal;
- импорт из внешних систем.
