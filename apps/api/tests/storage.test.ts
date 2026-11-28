import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DiskStorage, S3Storage } from '../src/lib/storage';

const contenido = Buffer.from('contenido de prueba ñ áéí');

describe('StorageService en disco', () => {
  it('guarda y lee, y rechaza llaves que no sean UUID', async () => {
    const s = new DiskStorage(await mkdtemp(join(tmpdir(), 'licitaia-')));
    const key = await s.guardar(contenido);
    expect(await s.leer(key)).toEqual(contenido);
    await expect(s.leer('../../etc/passwd')).rejects.toThrow('Llave');
  });
});

// Contra s3mock del docker compose (localhost:9090). Si no está levantado, se omite.
const ENDPOINT = process.env.TEST_S3_ENDPOINT ?? 'http://localhost:9090';
const hayS3 = await fetch(ENDPOINT, { signal: AbortSignal.timeout(1500) }).then(() => true, () => false);

describe.skipIf(!hayS3)('StorageService en S3 (s3mock)', () => {
  it('guarda y lee con el mismo contrato que el disco', async () => {
    const s = new S3Storage({ bucket: process.env.S3_BUCKET ?? 'licitaia-docs', region: 'us-east-1', endpoint: ENDPOINT });
    const key = await s.guardar(contenido);
    expect(await s.leer(key)).toEqual(contenido);
    await expect(s.leer('no-es-uuid')).rejects.toThrow('Llave');
  });
});
