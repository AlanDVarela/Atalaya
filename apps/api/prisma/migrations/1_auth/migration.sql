-- CreateEnum
CREATE TYPE "ProveedorAuth" AS ENUM ('LOCAL');

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "creadoPorId" TEXT,
ADD COLUMN     "debeCambiarPassword" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "proveedor" "ProveedorAuth" NOT NULL DEFAULT 'LOCAL',
ADD COLUMN     "tokenVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ultimoAcceso" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "SesionRefresh" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "expiraEn" TIMESTAMP(3) NOT NULL,
    "revocadoEn" TIMESTAMP(3),
    "reemplazadoPorId" TEXT,
    "agente" TEXT,
    "ip" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SesionRefresh_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntentoLogin" (
    "clave" TEXT NOT NULL,
    "fallos" INTEGER NOT NULL DEFAULT 0,
    "ventanaInicio" TIMESTAMP(3) NOT NULL,
    "bloqueadoHasta" TIMESTAMP(3),

    CONSTRAINT "IntentoLogin_pkey" PRIMARY KEY ("clave")
);

-- CreateIndex
CREATE UNIQUE INDEX "SesionRefresh_hash_key" ON "SesionRefresh"("hash");

-- CreateIndex
CREATE INDEX "SesionRefresh_usuarioId_idx" ON "SesionRefresh"("usuarioId");

-- AddForeignKey
ALTER TABLE "SesionRefresh" ADD CONSTRAINT "SesionRefresh_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

