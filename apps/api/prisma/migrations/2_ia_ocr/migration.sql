-- CreateEnum
CREATE TYPE "EstadoArchivo" AS ENUM ('PROCESANDO', 'LISTO', 'ERROR');

-- CreateEnum
CREATE TYPE "OrigenTexto" AS ENUM ('NATIVO', 'OCR');

-- CreateTable
CREATE TABLE "ArchivoProcedimiento" (
    "id" TEXT NOT NULL,
    "procedimientoId" TEXT NOT NULL,
    "dependenciaId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tamano" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "estado" "EstadoArchivo" NOT NULL DEFAULT 'PROCESANDO',
    "totalPaginas" INTEGER,
    "error" TEXT,
    "subidoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArchivoProcedimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TextoPagina" (
    "id" TEXT NOT NULL,
    "archivoId" TEXT NOT NULL,
    "pagina" INTEGER NOT NULL,
    "texto" TEXT NOT NULL,
    "origen" "OrigenTexto" NOT NULL,
    "confianza" DOUBLE PRECISION,

    CONSTRAINT "TextoPagina_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrabajoOcr" (
    "id" TEXT NOT NULL,
    "archivoId" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "bloqueadoHasta" TIMESTAMP(3),
    "error" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrabajoOcr_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsoIA" (
    "id" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usuarioId" TEXT NOT NULL,
    "dependenciaId" TEXT NOT NULL,
    "procedimientoId" TEXT,
    "funcion" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "cacheWriteTokens" INTEGER NOT NULL DEFAULT 0,
    "cacheReadTokens" INTEGER NOT NULL DEFAULT 0,
    "costoUsd" DECIMAL(12,6) NOT NULL DEFAULT 0,
    "desdeCacheRespuesta" BOOLEAN NOT NULL DEFAULT false,
    "estado" TEXT NOT NULL DEFAULT 'OK',

    CONSTRAINT "UsoIA_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RespuestaCache" (
    "id" TEXT NOT NULL,
    "dependenciaId" TEXT NOT NULL,
    "contextoHash" TEXT NOT NULL,
    "preguntaId" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "respuesta" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RespuestaCache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PreguntaSugerida" (
    "id" TEXT NOT NULL,
    "orden" INTEGER NOT NULL,
    "texto" TEXT NOT NULL,
    "orientativa" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PreguntaSugerida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MensajeIA" (
    "id" TEXT NOT NULL,
    "procedimientoId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "rol" TEXT NOT NULL,
    "contenido" TEXT NOT NULL,
    "desdeCache" BOOLEAN NOT NULL DEFAULT false,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MensajeIA_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ArchivoProcedimiento_procedimientoId_idx" ON "ArchivoProcedimiento"("procedimientoId");

-- CreateIndex
CREATE INDEX "ArchivoProcedimiento_dependenciaId_sha256_idx" ON "ArchivoProcedimiento"("dependenciaId", "sha256");

-- CreateIndex
CREATE UNIQUE INDEX "TextoPagina_archivoId_pagina_key" ON "TextoPagina"("archivoId", "pagina");

-- CreateIndex
CREATE INDEX "TrabajoOcr_estado_creadoEn_idx" ON "TrabajoOcr"("estado", "creadoEn");

-- CreateIndex
CREATE INDEX "UsoIA_creadoEn_idx" ON "UsoIA"("creadoEn");

-- CreateIndex
CREATE INDEX "UsoIA_usuarioId_creadoEn_idx" ON "UsoIA"("usuarioId", "creadoEn");

-- CreateIndex
CREATE UNIQUE INDEX "RespuestaCache_dependenciaId_contextoHash_preguntaId_modelo_key" ON "RespuestaCache"("dependenciaId", "contextoHash", "preguntaId", "modelo");

-- CreateIndex
CREATE INDEX "MensajeIA_procedimientoId_usuarioId_creadoEn_idx" ON "MensajeIA"("procedimientoId", "usuarioId", "creadoEn");

-- AddForeignKey
ALTER TABLE "ArchivoProcedimiento" ADD CONSTRAINT "ArchivoProcedimiento_procedimientoId_fkey" FOREIGN KEY ("procedimientoId") REFERENCES "Procedimiento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TextoPagina" ADD CONSTRAINT "TextoPagina_archivoId_fkey" FOREIGN KEY ("archivoId") REFERENCES "ArchivoProcedimiento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrabajoOcr" ADD CONSTRAINT "TrabajoOcr_archivoId_fkey" FOREIGN KEY ("archivoId") REFERENCES "ArchivoProcedimiento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

