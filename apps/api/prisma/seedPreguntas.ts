import type { PrismaClient } from '@prisma/client';
import preguntas from './seed-data/preguntas-sugeridas.json';

/** Las preguntas sugeridas son datos (prisma/seed-data/preguntas-sugeridas.json), no código. */
export async function sembrarPreguntas(prisma: PrismaClient) {
  for (const p of preguntas) {
    await prisma.preguntaSugerida.upsert({ where: { id: p.id }, update: { orden: p.orden, texto: p.texto, orientativa: p.orientativa }, create: p });
  }
  return preguntas.length;
}
