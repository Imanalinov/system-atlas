# infrastructure

Коротко о ситуации: это направление System Atlas отвечает за описание инфраструктуры, деплоя и runtime-среды: где запущены сервисы, через какие pipelines они доставляются и как application layer связан с серверами, контейнерами и окружениями.

Связанные файлы:

- [../../README.md](../../README.md) - главная навигация и история принятых решений.
- [../system-map/README.md](../system-map/README.md) - внутренняя карта системы.
- [../diagrams/README.md](../diagrams/README.md) - публичные схемы для документаций.

---

# 1. Суть направления

`infrastructure` показывает не только логическое взаимодействие сервисов, но и то, где и как система развернута.

Направление отвечает на вопросы:

- на каких серверах запущен сервис;
- через какой pipeline он деплоится;
- какие Docker image, containers, registry или Kubernetes resources используются;
- какие окружения существуют: dev, staging, production;
- какие домены, load balancers, nginx, volumes и сети участвуют в работе системы.

---

# 2. Возможные модули приложения

- `environments` - окружения dev/staging/production.
- `servers` - VPS, VM, bare metal, managed nodes.
- `containers` - Docker containers, images, registries.
- `deployments` - связь сервиса с runtime/deployment.
- `pipelines` - CI/CD pipelines.
- `networks` - networks, subnets, firewalls, load balancers.
- `domains` - domains, DNS, CDN, routing.

---

# 3. Пользователь

Возможные пользователи:

- CTO;
- DevOps;
- platform engineers;
- backend developers;
- тимлиды;
- архитекторы.

---

# 4. MVP

Это направление не входит в текущий MVP публичных payment flow схем.

Первый возможный MVP этого направления позже:

- добавить infrastructure layer к существующей system map;
- связать service -> deployment -> server/container;
- показать окружения;
- показать pipeline для сервиса.

Отдельный важный приоритет после базового MVP:

- сделать удобный деплой System Atlas на серверы клиента или в его private infrastructure, потому что продукт может использоваться как редактор схем для чувствительных технических и бизнес-данных.

---

# 5. Что не делаем сейчас

- не строим полноценный Kubernetes dashboard;
- не делаем мониторинг;
- не синхронизируем runtime-состояние;
- не парсим Terraform/Kubernetes manifests;
- не делаем CI/CD automation.

---

# 6. Открытые вопросы

1. Когда возвращаться к infrastructure как к активному направлению?
2. Что важнее первым: servers, containers, environments или pipelines?
3. Нужно ли это направление строить вручную или через импорт из Docker/Kubernetes/Terraform?
4. Как связать infrastructure layer с public diagrams?
5. Какие данные нельзя показывать в публичных схемах?
