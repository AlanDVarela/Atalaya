-- Perfil y preferencias de la persona
ALTER TABLE "Usuario" ADD COLUMN "cargo" TEXT, ADD COLUMN "preferencias" JSONB NOT NULL DEFAULT '{}';

-- Clasificación de la información de cada solicitud
CREATE TYPE "Clasificacion" AS ENUM ('PUBLICA', 'RESERVADA', 'CONFIDENCIAL');
ALTER TABLE "Procedimiento" ADD COLUMN "clasificacion" "Clasificacion" NOT NULL DEFAULT 'RESERVADA';

-- Aceptación de los términos de uso y del aviso de privacidad (por versión)
CREATE TABLE "AceptacionLegal" (
  "id" TEXT NOT NULL,
  "usuarioId" TEXT NOT NULL,
  "documento" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "ip" TEXT,
  "aceptadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AceptacionLegal_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AceptacionLegal_usuarioId_documento_version_key" ON "AceptacionLegal"("usuarioId", "documento", "version");
ALTER TABLE "AceptacionLegal" ADD CONSTRAINT "AceptacionLegal_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Trámites de la persona: derechos ARCO, reportes de incidente y soporte
CREATE TABLE "TramiteUsuario" (
  "id" TEXT NOT NULL,
  "folio" TEXT NOT NULL,
  "usuarioId" TEXT NOT NULL,
  "tipo" TEXT NOT NULL,
  "detalle" TEXT NOT NULL,
  "estado" TEXT NOT NULL DEFAULT 'RECIBIDO',
  "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TramiteUsuario_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TramiteUsuario_folio_key" ON "TramiteUsuario"("folio");
CREATE INDEX "TramiteUsuario_usuarioId_idx" ON "TramiteUsuario"("usuarioId");
ALTER TABLE "TramiteUsuario" ADD CONSTRAINT "TramiteUsuario_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
