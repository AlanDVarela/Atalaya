import { createHash } from 'node:crypto';
import { estimarTokens } from './costo';
import { MARCA_ENTREVISTA } from './entrevista';
import { MARCA_EXTRACCION, extraerHeuristico } from './extraccion';
import { MARCA_RAG, terminos } from './rag';
import type { ProveedorIA, RespuestaIA, SolicitudIA } from './ProveedorIA';

/**
 * Respuestas fijas, sin red. Simula la caché de prompts: la primera vez que ve un bloque de
 * documentos lo cuenta como escritura de caché y las siguientes como lectura.
 */
export class MockProveedor implements ProveedorIA {
  private vistos = new Set<string>();

  async responder(s: SolicitudIA): Promise<RespuestaIA> {
    const clave = createHash('sha256').update(s.documentos).digest('hex');
    const enCache = this.vistos.has(clave);
    this.vistos.add(clave);

    const tokensDocs = estimarTokens(s.documentos);
    const tokensResto = estimarTokens(s.sistemaBase + s.mensajes.map((m) => m.contenido).join(' '));
    const extraccion = s.sistemaBase.startsWith(MARCA_EXTRACCION);
    const marca = /\[(?:D\d+ )?p\. \d+\]/.exec(s.documentos)?.[0] ?? '[p. 1]';
    const pregunta = s.mensajes[s.mensajes.length - 1]?.contenido ?? '';
    const texto = s.sistemaBase.startsWith(MARCA_ENTREVISTA)
      ? respuestaEntrevistaDePrueba(s.documentos, pregunta)
      : s.sistemaBase.startsWith(MARCA_RAG)
      ? respuestaRagDePrueba(s.documentos, pregunta)
      : extraccion
      ? JSON.stringify(extraerHeuristico(s.documentos))
      : `[MOCK] Respuesta de prueba a «${pregunta.slice(0, 80)}». Según el documento ${marca}. Respuesta orientativa: POR VERIFICAR con Derecho.`;

    return {
      texto,
      modelo: `${s.modelo}`,
      detenidoPor: 'fin',
      uso: {
        inputTokens: tokensResto,
        cacheWriteTokens: enCache ? 0 : tokensDocs,
        cacheReadTokens: enCache ? tokensDocs : 0,
        outputTokens: estimarTokens(texto),
      },
    };
  }
}

/** Entrevista de prueba: saca lo que pueda del mensaje con las mismas expresiones regulares y pregunta por lo primero que falta. */
function respuestaEntrevistaDePrueba(contexto: string, mensaje: string): string {
  const primero = /Lo que aún falta, en orden:\n1\. ([^\n]+)/.exec(contexto)?.[1];
  return JSON.stringify({ datos: extraerHeuristico(mensaje), respuesta: primero ? `[MOCK] ¿Me puedes decir: ${primero.toLowerCase()}?` : 'Ya tengo todo.' });
}

/** Respuesta de prueba del asistente general: devuelve el fragmento que más coincide con la pregunta, con su cita. */
function respuestaRagDePrueba(contexto: string, pregunta: string): string {
  const quitar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const claves = terminos(pregunta);
  const frags = [...contexto.matchAll(/\[F(\d+)\] ([^\n]+)\n([^\n]+)/g)].filter((m) => !/^Procedimientos de la dependencia/.test(m[2]!));
  const puntaje = (m: RegExpMatchArray) => claves.filter((c) => quitar(`${m[2]} ${m[3]}`).includes(c.replace(/s$/, ''))).length;
  const mejor = frags.map((m) => ({ m, p: puntaje(m) })).sort((a, b) => b.p - a.p)[0];
  if (!mejor || mejor.p === 0) return 'No tengo esa información en Atalaya.';
  const f = mejor.m;
  return `[MOCK] Según los datos de Atalaya (${f[2]}): ${f[3]!.slice(0, 400)} [F${f[1]}]`;
}
