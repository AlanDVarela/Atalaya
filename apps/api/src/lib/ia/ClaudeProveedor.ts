import Anthropic from '@anthropic-ai/sdk';
import { HttpError } from '../errors';
import type { ProveedorIA, RespuestaIA, SolicitudIA } from './ProveedorIA';

/** Cliente real. La llave solo vive aquí (backend): no se registra en logs ni sale al front. */
export class ClaudeProveedor implements ProveedorIA {
  private readonly client: Anthropic;
  constructor(apiKey: string | undefined) {
    if (!apiKey) throw new HttpError(503, 'La IA no está configurada: falta ANTHROPIC_API_KEY en el servidor');
    // Un solo reintento ante fallos de red o 5xx; los fallos no se cobran.
    this.client = new Anthropic({ apiKey, maxRetries: 1 });
  }

  async responder(s: SolicitudIA, opciones: { signal?: AbortSignal } = {}): Promise<RespuestaIA> {
    const r = await this.client.messages.create({
      model: s.modelo,
      max_tokens: s.maxTokens,
      // Respuestas cortas y baratas: sin razonamiento extendido y con esfuerzo bajo. Sin temperature (400 en Haiku 5.5).
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
      system: [
        // La marca MODO_* es solo para elegir la respuesta de prueba; no se envía a Claude.
        { type: 'text', text: s.sistemaBase.replace(/^MODO_[A-Z]+\n/, '') },
        // Bloque grande y estable: se cachea. Una pregunta repetida en 5 min lee de caché.
        { type: 'text', text: s.documentos, cache_control: { type: 'ephemeral' } },
      ],
      messages: s.mensajes.map((m) => ({ role: m.rol, content: m.contenido })),
    }, { signal: opciones.signal });

    // Se lee por tipo de bloque, no por posición.
    const texto = r.content
      .filter((b): b is Extract<typeof b, { type: 'text' }> => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();

    return {
      texto,
      modelo: r.model,
      detenidoPor: r.stop_reason === 'end_turn' ? 'fin' : r.stop_reason === 'max_tokens' ? 'max_tokens' : r.stop_reason === 'refusal' ? 'rechazo' : 'otro',
      uso: {
        inputTokens: r.usage.input_tokens ?? 0,
        outputTokens: r.usage.output_tokens ?? 0,
        cacheWriteTokens: r.usage.cache_creation_input_tokens ?? 0,
        cacheReadTokens: r.usage.cache_read_input_tokens ?? 0,
      },
    };
  }
}
