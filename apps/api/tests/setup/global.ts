import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

/** Crea la base de pruebas si falta, aplica migraciones y los triggers de la bitácora. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://licitaia:licitaia_dev@localhost:5433/licitaia_test';
  const nombre = new URL(url).pathname.slice(1);
  if (!/^[a-z0-9_]+$/.test(nombre) || !nombre.includes('test')) throw new Error(`La base de pruebas debe llamarse *test*: ${nombre}`);

  const admin = new PrismaClient({ datasourceUrl: url.replace(`/${nombre}`, '/postgres') });
  try {
    const existe = await admin.$queryRawUnsafe<unknown[]>(`SELECT 1 FROM pg_database WHERE datname = '${nombre}'`);
    if (existe.length === 0) await admin.$executeRawUnsafe(`CREATE DATABASE "${nombre}"`);
  } finally {
    await admin.$disconnect();
  }

  const env = { ...process.env, DATABASE_URL: url };
  execSync('npx prisma migrate deploy', { env, stdio: 'pipe' });
  execSync('npx prisma db execute --schema prisma/schema.prisma --file prisma/triggers.sql', { env, stdio: 'pipe' });
}
