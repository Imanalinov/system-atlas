-- Добавляет настройки public view и приватную агрегированную статистику без идентификации посетителей.
ALTER TABLE "diagrams"."Diagram"
ADD COLUMN "publicShowTitle" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "publicAllowPanZoom" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "viewCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "lastViewedAt" TIMESTAMP(3);
