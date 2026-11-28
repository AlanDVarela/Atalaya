-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('REQUIRENTE', 'TECNICO', 'JURIDICO', 'AUTORIDAD', 'CONTROL_INTERNO', 'ADMIN');

-- CreateEnum
CREATE TYPE "TipoDocumento" AS ENUM ('ANEXO_TECNICO', 'MATRIZ', 'DICTAMEN');

-- CreateEnum
CREATE TYPE "EstadoDocumento" AS ENUM ('BORRADOR', 'EN_REVISION_TECNICA', 'EN_REVISION_JURIDICA', 'PENDIENTE_AUTORIZACION', 'AUTORIZADO');

-- CreateEnum
CREATE TYPE "EstadoEvaluacion" AS ENUM ('PENDIENTE', 'CUMPLE', 'NO_CUMPLE', 'FALTA');

-- CreateTable
CREATE TABLE "Dependencia" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "municipio" TEXT,

    CONSTRAINT "Dependencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "dependenciaId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Procedimiento" (
    "id" TEXT NOT NULL,
    "dependenciaId" TEXT NOT NULL,
    "folio" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'CAPTURA',
    "datos" JSONB NOT NULL DEFAULT '{}',
    "creadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Procedimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Documento" (
    "id" TEXT NOT NULL,
    "procedimientoId" TEXT NOT NULL,
    "tipo" "TipoDocumento" NOT NULL,
    "estado" "EstadoDocumento" NOT NULL DEFAULT 'BORRADOR',
    "versionActual" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Documento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentoVersion" (
    "id" TEXT NOT NULL,
    "documentoId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "contexto" JSONB NOT NULL,
    "alertas" JSONB NOT NULL,
    "generadoPorId" TEXT NOT NULL,
    "usoIA" JSONB,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentoVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bitacora" (
    "id" SERIAL NOT NULL,
    "dependenciaId" TEXT NOT NULL,
    "usuarioId" TEXT,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidadId" TEXT NOT NULL,
    "datos" JSONB NOT NULL,
    "hashPrevio" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bitacora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Licitante" (
    "id" TEXT NOT NULL,
    "procedimientoId" TEXT NOT NULL,
    "razonSocial" TEXT NOT NULL,
    "rfc" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Licitante_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Propuesta" (
    "id" TEXT NOT NULL,
    "licitanteId" TEXT NOT NULL,
    "nombreArchivo" TEXT NOT NULL,
    "formato" TEXT NOT NULL,
    "tamano" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "estadoExtraccion" TEXT NOT NULL,
    "subidoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Propuesta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evaluacion" (
    "id" TEXT NOT NULL,
    "procedimientoId" TEXT NOT NULL,
    "requisitoId" TEXT NOT NULL,
    "licitanteId" TEXT NOT NULL,
    "estado" "EstadoEvaluacion" NOT NULL DEFAULT 'PENDIENTE',
    "sugerido" "EstadoEvaluacion",
    "evidencia" TEXT,
    "propuestaId" TEXT,
    "comentario" TEXT,
    "confirmadoPorId" TEXT,
    "confirmadoEn" TIMESTAMP(3),

    CONSTRAINT "Evaluacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Procedimiento_dependenciaId_folio_key" ON "Procedimiento"("dependenciaId", "folio");

-- CreateIndex
CREATE UNIQUE INDEX "Documento_procedimientoId_tipo_key" ON "Documento"("procedimientoId", "tipo");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentoVersion_documentoId_version_key" ON "DocumentoVersion"("documentoId", "version");

-- CreateIndex
CREATE INDEX "Bitacora_dependenciaId_id_idx" ON "Bitacora"("dependenciaId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Licitante_procedimientoId_razonSocial_key" ON "Licitante"("procedimientoId", "razonSocial");

-- CreateIndex
CREATE INDEX "Evaluacion_procedimientoId_idx" ON "Evaluacion"("procedimientoId");

-- CreateIndex
CREATE UNIQUE INDEX "Evaluacion_licitanteId_requisitoId_key" ON "Evaluacion"("licitanteId", "requisitoId");

-- AddForeignKey
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_dependenciaId_fkey" FOREIGN KEY ("dependenciaId") REFERENCES "Dependencia"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Procedimiento" ADD CONSTRAINT "Procedimiento_dependenciaId_fkey" FOREIGN KEY ("dependenciaId") REFERENCES "Dependencia"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_procedimientoId_fkey" FOREIGN KEY ("procedimientoId") REFERENCES "Procedimiento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoVersion" ADD CONSTRAINT "DocumentoVersion_documentoId_fkey" FOREIGN KEY ("documentoId") REFERENCES "Documento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Licitante" ADD CONSTRAINT "Licitante_procedimientoId_fkey" FOREIGN KEY ("procedimientoId") REFERENCES "Procedimiento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Propuesta" ADD CONSTRAINT "Propuesta_licitanteId_fkey" FOREIGN KEY ("licitanteId") REFERENCES "Licitante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evaluacion" ADD CONSTRAINT "Evaluacion_licitanteId_fkey" FOREIGN KEY ("licitanteId") REFERENCES "Licitante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

