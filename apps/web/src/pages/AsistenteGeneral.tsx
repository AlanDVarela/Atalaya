import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, FlaskConical, RotateCw, Square, SquarePen } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Markdown } from '../components/chat/Markdown';
import { ModalNuevoChat } from '../components/chat/ModalNuevoChat';
import { BurbujaAsistente, BurbujaUsuario, Escribiendo } from '../components/chat/piezas';
import { VisorPaginas } from '../components/VisorPaginas';
import { Button, ErrorMsg, LargeTitle, Select } from '../components/ui';
import { ApiError, api, type FuenteRag, type MensajeRag, type ProcedimientoResumen, type RespuestaRag } from '../lib/api';
import { useAuth } from '../lib/auth';

const SUGERENCIAS = [
  '¿Qué solicitudes hay y en qué estado están?',
  '¿Qué documentos están en revisión y en qué etapa?',
  '¿Qué le falta por capturar a mis solicitudes?',
  '¿Quién aprobó el anexo técnico y cuándo?',
  '¿Cuál es el calendario de la solicitud de cómputo?',
  '¿Qué garantías se piden en las partidas?',
  '¿Cómo genero la portada y el calendario?',
  '¿Cómo importo los datos de un PDF a la captura?',
];
const ALTO_MAX = 160;
const MARGEN = 12;
const MAX_CARACTERES = 1000;
const AVISAR_DESDE = 800;
const BORRADOR = 'atalaya.asistente.borrador';

/** Mensaje claro para la persona, sea cual sea el fallo (red, servidor, sesión, límite). */
function textoDeError(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return typeof navigator !== 'undefined' && !navigator.onLine ? 'No hay conexión a internet. Revísala e intenta de nuevo.' : 'No se pudo conectar con el servidor. Intenta de nuevo.';
}
/** Identificador único de cada pregunta (crypto.randomUUID solo existe en contextos seguros: localhost y https). */
const uuid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16)));
const esCancelacion = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

/** Pantalla completa del asistente (la misma conversación que el botón flotante). */
export function AsistenteGeneral() {
  return <ChatAsistente />;
}

export interface ContextoPantalla { pantalla: 'panel' | 'solicitudes' | 'solicitud' | 'captura' | 'documentos' | 'otra'; paso?: string }
const PASO_ETIQUETA: Record<string, string> = { generales: 'datos generales', partidas: 'partidas', requisitos: 'requisitos', fechas: 'fechas', portada: 'portada y calendario' };
/** Preguntas rápidas según la pantalla en la que está la persona. */
function sugerenciasPara(c?: ContextoPantalla, hayAlcance?: boolean): string[] {
  if (c?.pantalla === 'captura' && c.paso) {
    const p = PASO_ETIQUETA[c.paso] ?? c.paso;
    return [`¿Qué debo poner en ${p}?`, `¿Qué falta en ${p}?`, '¿Qué me falta por capturar en esta solicitud?', '¿Cómo uso la captura con IA?'];
  }
  if (hayAlcance) return ['¿Cómo va esta solicitud?', '¿Qué le falta por capturar?', '¿Qué documentos tiene y en qué etapa?', '¿Qué dicen las bases cargadas?'];
  return SUGERENCIAS;
}

export function ChatAsistente({ panel = false, solicitudId, contexto, onNavegar }: { panel?: boolean; solicitudId?: string; contexto?: ContextoPantalla; onNavegar?: () => void }) {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { puede } = useAuth();
  // El borrador sobrevive a una recarga o a cambiar de pantalla.
  const [texto, setTexto] = useState(() => sessionStorage.getItem(BORRADOR) ?? '');
  const [sp] = useSearchParams();
  // Desde una solicitud se llega con ?solicitud=<id>: la búsqueda queda limitada a ella.
  const [alcance, setAlcance] = useState(panel ? (solicitudId ?? '') : (sp.get('solicitud') ?? ''));
  // En el panel, el alcance sigue a la solicitud que se está viendo.
  useEffect(() => { if (panel) setAlcance(solicitudId ?? ''); }, [panel, solicitudId]);
  const [pendiente, setPendiente] = useState<string | null>(null);
  /** Pregunta que no se pudo contestar: se queda a la vista con su error y un botón para reintentar. */
  const [fallida, setFallida] = useState<{ texto: string; error: unknown } | null>(null);
  const [visor, setVisor] = useState<{ archivoId: string; pagina: number } | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [relleno, setRelleno] = useState(0);
  const [hayAbajo, setHayAbajo] = useState(false);
  const listaRef = useRef<HTMLDivElement>(null);
  const ultimoRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const peticionRef = useRef<string | null>(null);
  /** Candado: aunque se pulse dos veces muy rápido, solo sale una pregunta a la vez. */
  const enVuelo = useRef(false);
  const bajarAlAnclar = useRef(false);
  const cargadoUnaVez = useRef(false);

  const historial = useQuery({ queryKey: ['rag-mensajes'], queryFn: () => api<MensajeRag[]>('/ia/asistente/mensajes') });
  const estado = useQuery({ queryKey: ['ia-estado'], queryFn: () => api<{ modo: 'real' | 'mock' }>('/ia/estado'), staleTime: 60_000 });
  const procs = useQuery({ queryKey: ['procedimientos'], queryFn: () => api<ProcedimientoResumen[]>('/procedimientos'), enabled: puede('procedimiento:ver') });
  const mensajes = historial.data ?? [];

  useEffect(() => { if (texto) sessionStorage.setItem(BORRADOR, texto); else sessionStorage.removeItem(BORRADOR); }, [texto]);

  // La última pregunta y todo lo que sigue forman un bloque. Al enviar, ESE bloque sube al borde superior: la pregunta
  // queda a la vista mientras llega la respuesta, que se despliega debajo sin mover nada.
  const iniciosUltimo = (() => { for (let i = mensajes.length - 1; i >= 0; i--) if (mensajes[i]!.rol === 'user') return i; return -1; })();
  const hayBloqueLocal = !!pendiente || !!fallida;
  const previos = hayBloqueLocal ? mensajes : mensajes.slice(0, Math.max(iniciosUltimo, 0));
  const ultimos = hayBloqueLocal ? [] : iniciosUltimo >= 0 ? mensajes.slice(iniciosUltimo) : [];

  useLayoutEffect(() => {
    const lista = listaRef.current;
    const bloque = ultimoRef.current;
    if (!lista || !bloque) { setRelleno(0); return; }
    const calcular = () => setRelleno(Math.max(0, lista.clientHeight - bloque.offsetHeight - MARGEN * 2));
    calcular();
    const ro = new ResizeObserver(calcular);
    ro.observe(bloque);
    ro.observe(lista);
    return () => ro.disconnect();
  }, [pendiente, fallida, historial.data?.length]);

  useLayoutEffect(() => {
    const lista = listaRef.current;
    if (!lista) return;
    if (bajarAlAnclar.current && ultimoRef.current) {
      bajarAlAnclar.current = false;
      lista.scrollTo({ top: Math.max(0, ultimoRef.current.offsetTop - MARGEN), behavior: 'smooth' });
    } else if (!cargadoUnaVez.current && historial.isSuccess) {
      cargadoUnaVez.current = true; // al abrir con una conversación guardada, se muestra lo último
      lista.scrollTop = lista.scrollHeight;
    }
  }, [pendiente, fallida, historial.isSuccess, historial.data?.length]);

  const alDesplazar = () => {
    const el = listaRef.current;
    if (el) setHayAbajo(el.scrollHeight - el.scrollTop - el.clientHeight > 80);
  };
  const irAlFinal = () => listaRef.current?.scrollTo({ top: listaRef.current.scrollHeight, behavior: 'smooth' });

  const preguntar = useMutation({
    mutationFn: (mensaje: string) => {
      const ac = new AbortController();
      abortRef.current = ac;
      const peticionId = uuid();
      peticionRef.current = peticionId;
      return api<RespuestaRag>('/ia/asistente', { body: { mensaje, procedimientoId: alcance || undefined, peticionId, contexto: panel ? contexto : undefined }, signal: ac.signal });
    },
    onMutate: (m) => { bajarAlAnclar.current = true; setFallida(null); setConfirmando(false); setPendiente(m); },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['rag-mensajes'] }); },
    onError: (e, m) => {
      if (esCancelacion(e)) setTexto((t) => t || m); // «Detener»: la pregunta vuelve a la caja para editarla o reenviarla
      else setFallida({ texto: m, error: e });
    },
    onSettled: () => { enVuelo.current = false; abortRef.current = null; peticionRef.current = null; setPendiente(null); areaRef.current?.focus({ preventScroll: true }); },
  });
  const limpiar = useMutation({
    mutationFn: () => api('/ia/asistente/mensajes', { method: 'DELETE' }),
    onSuccess: async () => { setFallida(null); setConfirmando(false); await qc.invalidateQueries({ queryKey: ['rag-mensajes'] }); areaRef.current?.focus({ preventScroll: true }); },
  });

  /** Único punto de entrada para enviar una pregunta (caja, preguntas rápidas y reintento). */
  const lanzar = (m: string) => {
    const t = m.trim();
    if (!t || enVuelo.current) return;
    enVuelo.current = true;
    preguntar.mutate(t);
  };
  /** «Detener»: avisa al servidor (para que no llame al modelo ni guarde nada) y corta la espera en el navegador. */
  const detener = () => {
    if (peticionRef.current) void api('/ia/asistente/cancelar', { body: { peticionId: peticionRef.current } }).catch(() => undefined);
    abortRef.current?.abort();
  };

  const ajustarAlto = () => { const a = areaRef.current; if (a) { a.style.height = 'auto'; a.style.height = `${Math.min(a.scrollHeight, ALTO_MAX)}px`; } };
  useEffect(ajustarAlto, [texto]);

  function enviar(e?: FormEvent) {
    e?.preventDefault();
    if (!texto.trim() || enVuelo.current) return;
    const t = texto;
    setTexto('');
    lanzar(t);
  }

  const abrir = (f: FuenteRag) => {
    if (f.fuente === 'ARCHIVO' && f.archivoId) setVisor({ archivoId: f.archivoId, pagina: f.pagina ?? 1 });
    else if (f.fuente === 'AYUDA') { nav('/ayuda'); onNavegar?.(); }
    else if (f.procedimientoId) { nav(`/solicitudes/${f.procedimientoId}`); onNavegar?.(); }
  };

  const topeAlcanzado = fallida?.error instanceof ApiError && fallida.error.codigo === 'IA_TOPE';
  const cargando = historial.isLoading;
  const vacio = !cargando && mensajes.length === 0 && !hayBloqueLocal;
  const respuesta = (m: MensajeRag) => <BurbujaRespuesta key={m.id} m={m} onFuente={abrir} />;
  const pregunta = (m: MensajeRag) => <BurbujaUsuario key={m.id} texto={m.contenido} fecha={m.creadoEn} />;

  const sugerencias = sugerenciasPara(panel ? contexto : undefined, panel && !!solicitudId && !!alcance);
  const nuevoChat = (
    <Button variante="secondary" className="shrink-0 whitespace-nowrap" disabled={!mensajes.length || !!pendiente} onClick={() => setConfirmando(true)} title="Empezar una conversación nueva">
      <SquarePen size={14} aria-hidden />Nuevo chat
    </Button>
  );
  const selectorAlcance = panel && solicitudId ? (
    <button type="button" aria-pressed={!!alcance} onClick={() => setAlcance((a) => (a ? '' : solicitudId))}
      className={`rounded-full border px-3 py-1.5 text-[12px] transition ${alcance ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong text-ink-2 hover:bg-surface-2'}`}>
      {alcance ? 'Solo esta solicitud' : 'Todas las solicitudes'}
    </button>
  ) : (procs.data?.length ?? 0) > 0 ? (
    <Select aria-label="Limitar la búsqueda a una solicitud" className="!w-48 !min-h-9 text-[13px]" value={alcance} onChange={(e) => setAlcance(e.target.value)}>
      <option value="">Todas las solicitudes</option>
      {procs.data!.map((p) => <option key={p.id} value={p.id}>{p.folio}</option>)}
    </Select>
  ) : null;

  return (
    <div className={panel ? 'flex h-full min-h-0 flex-col' : 'mx-auto max-w-3xl'}>
      {panel ? (
        <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
          {selectorAlcance}
          {nuevoChat}
        </div>
      ) : (
        <div className="flex items-start justify-between gap-4">
          <LargeTitle sub={estado.data?.modo === 'mock' ? undefined : 'Pregunta sobre los datos de tu dependencia o sobre cómo usar Atalaya'}>
            Asistente
            {estado.data?.modo === 'mock' && <span title="Las respuestas son de ejemplo; para respuestas reales el servidor debe correr con IA_MODO=real" className="ml-3 inline-flex items-center gap-1 rounded-full bg-warn/10 px-2.5 py-0.5 align-middle text-[11px] font-medium text-warn"><FlaskConical size={11} aria-hidden />Modo de prueba</span>}
          </LargeTitle>
          <div className="flex items-center gap-2 pt-1">{selectorAlcance}{nuevoChat}</div>
        </div>
      )}

      <div className={panel ? 'flex min-h-0 flex-1 flex-col' : 'flex h-[calc(100dvh-230px)] min-h-[440px] flex-col'}>
        <div className="relative min-h-0 flex-1">
          <div ref={listaRef} onScroll={alDesplazar} className="absolute inset-0 overflow-y-auto overscroll-contain pr-1" aria-live="polite" aria-busy={!!pendiente} role="log" aria-label="Conversación">
            {cargando ? (
              <div className="space-y-4 pt-2" aria-label="Cargando la conversación">
                {[60, 85, 45].map((w, i) => <div key={i} className={`h-9 animate-pulse rounded-2xl bg-surface-2 ${i % 2 ? 'mr-auto' : 'ml-auto'}`} style={{ width: `${w}%` }} />)}
              </div>
            ) : vacio ? (
              <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
                <p className="text-[22px] font-semibold tracking-[-0.02em]">¿Qué quieres saber?</p>
                <div className="flex max-w-xl flex-wrap justify-center gap-2">
                  {sugerencias.slice(0, 4).map((s) => (
                    <button key={s} disabled={!!pendiente} onClick={() => lanzar(s)}
                      className="rounded-full border border-line-strong bg-card px-3.5 py-2 text-[13px] transition hover:border-primary disabled:opacity-40">{s}</button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6 pb-2 pt-1">
                {previos.map((m) => (m.rol === 'user' ? pregunta(m) : respuesta(m)))}
                <div ref={ultimoRef} className="space-y-6">
                  {pendiente ? (
                    <>
                      <BurbujaUsuario texto={pendiente} />
                      <Escribiendo />
                    </>
                  ) : fallida ? (
                    <>
                      <BurbujaUsuario texto={fallida.texto} />
                      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-err/30 bg-err/10 px-4 py-3 text-[13px] text-err">
                        <span className="min-w-0 flex-1">{textoDeError(fallida.error)}</span>
                        {!topeAlcanzado && <Button variante="secondary" className="!min-h-8 !px-3 text-[12px]" onClick={() => lanzar(fallida.texto)}><RotateCw size={13} aria-hidden />Reintentar</Button>}
                        <button onClick={() => { setTexto((t) => t || fallida.texto); setFallida(null); areaRef.current?.focus(); }} className="text-[12px] text-ink-2 underline">Editar</button>
                      </div>
                    </>
                  ) : (
                    ultimos.map((m) => (m.rol === 'user' ? pregunta(m) : respuesta(m)))
                  )}
                </div>
                <div style={{ height: relleno }} aria-hidden />
              </div>
            )}
          </div>
          {hayAbajo && (
            <button onClick={irAlFinal} aria-label="Ir al final de la conversación" title="Ir al final"
              className="absolute bottom-3 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-line-strong bg-card text-ink-2 shadow-card-hover transition hover:bg-surface-2"><ArrowDown size={16} aria-hidden /></button>
          )}
        </div>

        <form onSubmit={enviar} className="mt-3 shrink-0">
          {!vacio && !cargando && (
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1" aria-label="Preguntas rápidas">
              {sugerencias.map((s) => (
                <button key={s} type="button" disabled={!!pendiente || topeAlcanzado} onClick={() => lanzar(s)}
                  className="shrink-0 rounded-full border border-line-strong bg-card px-3 py-1.5 text-[12px] leading-tight transition hover:bg-surface-2 disabled:opacity-40">{s}</button>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2 rounded-2xl border border-line-strong bg-card p-1.5 shadow-card transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/20">
            <label className="sr-only" htmlFor="pregunta-general">Tu pregunta</label>
            <textarea id="pregunta-general" ref={areaRef} rows={1} maxLength={MAX_CARACTERES} value={texto} disabled={topeAlcanzado}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={topeAlcanzado ? 'Límite de uso alcanzado' : 'Pregunta lo que quieras…'}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); }
                if (e.key === 'Escape' && pendiente) { e.preventDefault(); detener(); }
              }}
              className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-[14px] outline-none placeholder:text-muted disabled:opacity-50" />
            {texto.length >= AVISAR_DESDE && <span className={`tabular self-center text-[11px] ${texto.length >= MAX_CARACTERES ? 'text-err' : 'text-muted'}`} aria-live="polite">{texto.length}/{MAX_CARACTERES}</span>}
            {/* Cada botón lleva su propia «key»: si React reutilizara el mismo elemento (button → submit), el clic en «Detener» enviaría el formulario. */}
            {pendiente ? (
              <button key="detener" type="button" onClick={detener} aria-label="Detener la respuesta" title="Detener (Esc)"
                className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-white transition hover:bg-primary-hover"><Square size={13} fill="currentColor" aria-hidden /></button>
            ) : (
              <button key="enviar" type="submit" disabled={!texto.trim() || topeAlcanzado} aria-label="Enviar pregunta" title="Enviar (Enter)"
                className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-white transition hover:bg-primary-hover disabled:bg-line-strong"><ArrowUp size={16} aria-hidden /></button>
            )}
          </div>
          <p className="mt-2 text-center text-[11px] text-muted">Respuestas orientativas generadas con IA, solo con datos de Atalaya. Revisa las fuentes.</p>
        </form>
      </div>
      <ErrorMsg error={historial.error} />
      <ModalNuevoChat abierto={confirmando} mensajes={mensajes.length} ocupado={limpiar.isPending} onCancelar={() => setConfirmando(false)} onConfirmar={() => limpiar.mutate()} />
      <VisorPaginas archivoId={visor?.archivoId ?? null} pagina={visor?.pagina} onClose={() => setVisor(null)} />
    </div>
  );
}

function BurbujaRespuesta({ m, onFuente }: { m: MensajeRag; onFuente: (f: FuenteRag) => void }) {
  const porN = new Map(m.fuentes.map((f) => [f.n, f]));
  const ordenadas = [...m.fuentes].sort((a, b) => a.n - b.n);
  return (
    <BurbujaAsistente
      copiable={m.contenido}
      pie={ordenadas.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Fuentes">
          {ordenadas.map((f) => (
            <button key={f.n} onClick={() => onFuente(f)} title={f.titulo}
              className="flex max-w-[260px] items-center gap-1.5 rounded-full border border-sep px-2 py-0.5 text-[11px] text-ink-2 transition hover:border-line-strong hover:bg-card">
              <span className="grid size-4 shrink-0 place-items-center rounded-full bg-accent-soft text-[9px] font-semibold text-accent">{f.n}</span>
              <span className="truncate">{corto(f)}</span>
            </button>
          ))}
        </div>
      )}
    >
      <Markdown texto={m.contenido} cita={(marca, clave) => {
        const f = porN.get(Number(/\d+/.exec(marca)![0]));
        return f ? (
          <button key={clave} onClick={() => onFuente(f)} title={f.titulo} className="mx-0.5 inline-grid size-[18px] translate-y-[-1px] place-items-center rounded-full bg-accent-soft align-middle text-[10px] font-semibold text-accent transition hover:bg-accent hover:text-white">{f.n}</button>
        ) : (
          <span key={clave} className="text-muted">{marca}</span>
        );
      }} />
    </BurbujaAsistente>
  );
}

/** Título breve de una fuente: «LPL-001 · Partida 1», «LPL-001 · p. 5», «Ayuda · …». */
function corto(f: FuenteRag): string {
  const partes = f.titulo.split(' · ');
  const folio = f.folio?.replace('/2026', '') ?? partes[0];
  if (f.fuente === 'ARCHIVO') return `${folio}, p. ${f.pagina ?? ''}`.trim();
  if (f.fuente === 'AYUDA') return partes.slice(1).join(', ') || 'Ayuda';
  if (f.fuente === 'GENERAL') return 'Resumen general';
  return `${folio}, ${partes[partes.length - 1]}`;
}
