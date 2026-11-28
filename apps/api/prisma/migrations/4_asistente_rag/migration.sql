-- Búsqueda de texto completo en español, sin acentos, para el asistente general (RAG).
CREATE EXTENSION IF NOT EXISTS unaccent;
DROP TEXT SEARCH CONFIGURATION IF EXISTS es_unaccent;
CREATE TEXT SEARCH CONFIGURATION es_unaccent (COPY = spanish);
ALTER TEXT SEARCH CONFIGURATION es_unaccent
  ALTER MAPPING FOR hword, hword_part, word WITH unaccent, spanish_stem;

-- AlterTable
ALTER TABLE "Procedimiento" ADD COLUMN     "indiceHuella" TEXT;

-- CreateTable
CREATE TABLE "FragmentoIA" (
    "id" TEXT NOT NULL,
    "dependenciaId" TEXT,
    "procedimientoId" TEXT,
    "archivoId" TEXT,
    "pagina" INTEGER,
    "fuente" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "actualizadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Columna generada: se mantiene sola a partir del título y el texto.
    "tsv" tsvector GENERATED ALWAYS AS (to_tsvector('es_unaccent', coalesce("titulo", '') || ' ' || coalesce("texto", ''))) STORED,

    CONSTRAINT "FragmentoIA_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FragmentoIA_dependenciaId_procedimientoId_idx" ON "FragmentoIA"("dependenciaId", "procedimientoId");


-- CreateIndex (texto completo)
CREATE INDEX "FragmentoIA_tsv_idx" ON "FragmentoIA" USING GIN ("tsv");
