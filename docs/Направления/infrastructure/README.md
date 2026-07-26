<!-- Описывает границы будущего направления infrastructure. -->

# infrastructure

Будущее направление для описания deployment и runtime-контекста: environments, servers, containers, pipelines, networks и связи сервисов с инфраструктурой.

## Статус

Направление не входит в текущий MVP. Возможный первый шаг — infrastructure layer поверх system map со связью `service → deployment → server/container`.

Self-hosted или private infrastructure deployment самого System Atlas остаётся важным будущим сценарием для клиентов с чувствительными схемами, но не означает активацию этого продуктового направления.

## Границы

- Это модель инфраструктуры, а не monitoring или Kubernetes dashboard.
- Автоматический импорт Terraform/Kubernetes/Docker и runtime sync остаются future scope.
- Публичные схемы не должны раскрывать приватные infrastructure details.

## Открытые вопросы

1. Что проверять первым: environments, deployments или servers?
2. Нужен ли ручной ввод до автоматического импорта?
3. Как связать infrastructure с system map без прямой зависимости модулей?
