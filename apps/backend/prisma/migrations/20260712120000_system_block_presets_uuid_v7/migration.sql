-- Приводит id системных категорий и пресетов блоков к UUIDv7.
-- Ранее сид создавал системные записи через gen_random_uuid()/ручные литералы с версией 4,
-- из-за чего route-параметры ловились валидатором UuidV7Param (favorite/update/delete ломались).
-- Перезаписываем ниббл версии (15-й символ) на '7'; FK везде ON UPDATE CASCADE,
-- поэтому categoryId/presetId в дочерних таблицах обновляются автоматически.

-- Категории: сначала родитель, чтобы CASCADE протянул новый id в BlockPreset.categoryId.
UPDATE "diagrams"."BlockPresetCategory"
SET "id" = overlay("id"::text placing '7' from 15 for 1)::uuid
WHERE "workspaceId" IS NULL
  AND "isSystem" = true
  AND substring("id"::text from 15 for 1) <> '7';

-- Пресеты: CASCADE протянет новый id в BlockPresetField, DiagramNode.presetId, BlockPresetFavorite.
UPDATE "diagrams"."BlockPreset"
SET "id" = overlay("id"::text placing '7' from 15 for 1)::uuid
WHERE "workspaceId" IS NULL
  AND "isSystem" = true
  AND substring("id"::text from 15 for 1) <> '7';
