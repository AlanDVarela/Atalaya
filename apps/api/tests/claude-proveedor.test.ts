import { describe, expect, it, vi } from 'vitest';
import { ClaudeProveedor } from '../src/lib/ia/ClaudeProveedor';
import { sinInicioAsistente } from '../src/lib/ia/prompt';

const respuesta = { model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hola [F1]' }], usage: { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } };

describe('ClaudeProveedor (modo real, sin red)', () => {
  it('arma la llamada con razonamiento apagado, esfuerzo bajo, caché de documentos y sin la marca interna', async () => {
    const p = new ClaudeProveedor('sk-ant-prueba-no-real-0000000000');
    const create = vi.fn().mockResolvedValue(respuesta);
    (p as unknown as { client: { messages: { create: unknown } } }).client.messages.create = create;
    const r = await p.responder({ modelo: 'claude-haiku-5-5', sistemaBase: 'MODO_RAG\nReglas', documentos: 'Fragmentos', mensajes: [{ rol: 'user', contenido: 'hola' }], maxTokens: 700 });
    const args = create.mock.calls[0]![0];
    expect(args.model).toBe('claude-haiku-5-5');
    expect(args.thinking).toEqual({ type: 'disabled' });
    expect(args.output_config).toEqual({ effort: 'low' });
    expect(args.temperature).toBeUndefined();
    expect(args.system[0].text).toBe('Reglas');
    expect(args.system[1].cache_control).toEqual({ type: 'ephemeral' });
    expect(args.messages[0]).toEqual({ role: 'user', content: 'hola' });
    expect(r.texto).toBe('Hola [F1]');
    expect(r.detenidoPor).toBe('fin');
  });
  it('sin llave falla con un mensaje claro', () => {
    expect(() => new ClaudeProveedor(undefined)).toThrow(/ANTHROPIC_API_KEY/);
  });
  it('el historial nunca empieza con una respuesta del asistente', () => {
    const ms = sinInicioAsistente([{ rol: 'assistant', c: 'a' }, { rol: 'user', c: 'u' }, { rol: 'assistant', c: 'b' }]);
    expect(ms.map((m) => m.rol)).toEqual(['user', 'assistant']);
  });
});
