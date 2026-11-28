import { createHash } from 'node:crypto';
import { estimarTokens } from './costo';
import { MARCA_EXTRACCION, extraerHeuristico } from './extraccion';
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
    const texto = extraccion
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
