-- Diagram.updatedAt становится версией контента: Prisma больше не меняет его при каждой записи,
-- поэтому начальное значение новой диаграммы задаёт база.
ALTER TABLE "diagrams"."Diagram" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
