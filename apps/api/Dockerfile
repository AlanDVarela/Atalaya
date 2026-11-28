FROM node:22-bookworm-slim
# tesseract-ocr + idioma español y poppler-utils: lectura de PDF escaneados (OCR) y texto nativo por página
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    tesseract-ocr tesseract-ocr-spa poppler-utils \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Solo manifiestos: el código se monta como volumen (hot reload) desde docker-compose.
COPY package.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN npm install --workspace=@licitaia/api --workspace=@licitaia/shared --include-workspace-root=false

WORKDIR /app/apps/api
EXPOSE 3000
# migraciones versionadas → triggers de bitácora → semilla → servidor
CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npx prisma db execute --schema prisma/schema.prisma --file prisma/triggers.sql && npx tsx prisma/seed.ts && npx tsx watch src/server.ts"]
