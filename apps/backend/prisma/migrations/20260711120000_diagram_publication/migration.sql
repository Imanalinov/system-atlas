-- Добавляет явную публикацию диаграмм по непредсказуемому public id.
CREATE TYPE "diagrams"."DiagramPublicationStatus" AS ENUM ('DRAFT', 'PUBLISHED');

ALTER TABLE "diagrams"."Diagram"
ADD COLUMN "publicationStatus" "diagrams"."DiagramPublicationStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN "publicId" TEXT,
ADD COLUMN "publishedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Diagram_publicId_key" ON "diagrams"."Diagram"("publicId");
