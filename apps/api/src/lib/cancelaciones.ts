/**
 * Cancelación de preguntas en curso. El navegador identifica cada pregunta con un `peticionId`; «Detener» llama a un
 * endpoint de cancelación. Se usa un registro explícito (y no solo detectar que la conexión se cerró) porque los proxys
 * y balanceadores no siempre avisan al servidor cuando el cliente se va.
 */
interface Entrada { controller: AbortController; usuarioId: string; expira: number }

const activas = new Map<string, Entrada>();
const VIDA_PREGUNTA_MS = 5 * 60_000;
const VIDA_CANCELACION_ANTICIPADA_MS = 60_000;

function depurar() {
  const ahora = Date.now();
  for (const [k, e] of activas) if (e.expira < ahora) activas.delete(k);
}

/** Registra una pregunta en curso y devuelve su controlador. Si la cancelación llegó antes que la pregunta, ya viene cancelado. */
export function registrar(id: string | undefined, usuarioId: string): AbortController {
  depurar();
  const previa = id ? activas.get(id) : undefined;
  if (id && previa && previa.usuarioId === usuarioId) return previa.controller;
  const controller = new AbortController();
  if (id) activas.set(id, { controller, usuarioId, expira: Date.now() + VIDA_PREGUNTA_MS });
  return controller;
}

/** Cancela la pregunta `id` de ese usuario (nadie puede cancelar la de otro). */
export function cancelar(id: string, usuarioId: string): void {
  depurar();
  const e = activas.get(id);
  if (e) {
    if (e.usuarioId === usuarioId) e.controller.abort();
    return;
  }
  // La pregunta aún no llegó al servidor: la cancelación queda anotada para cuando llegue.
  const controller = new AbortController();
  controller.abort();
  activas.set(id, { controller, usuarioId, expira: Date.now() + VIDA_CANCELACION_ANTICIPADA_MS });
}

export const liberar = (id: string | undefined) => { if (id) activas.delete(id); };
