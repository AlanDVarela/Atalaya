import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, BookOpen, Bot, CornerDownLeft, FileText, FlaskConical, History, ScanText, Trash2 } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Markdown } from '../components/chat/Markdown';
import { BurbujaAsistente, BurbujaUsuario, Escribiendo, hora } from '../components/chat/piezas';
import { VisorPaginas } from '../components/VisorPaginas';
import { Button, Card, ErrorMsg, LargeTitle, Select } from '../components/ui';
import { ApiError, api, type FuenteRag, type MensajeRag, type ProcedimientoResumen, type RespuestaRag } from '../lib/api';
import { useAuth } from '../lib/auth';

const AVISO = 'Responde solo con datos de Atalaya de tu dependencia. Respuesta orientativa generada con IA: no sustituye la revisión de Derecho ni de la persona competente.';
const SUGERENCIAS = [
  '¿Qué procedimientos hay y en qué estado están?',
  '¿Qué documentos están en revisión y en qué etapa?',
  '¿Qué alertas tienen mis procedimientos?',
  '¿Quién aprobó el anexo técnico y cuándo?',
  '¿Cuál es el calendario del procedimiento de cómputo?',
  '¿Qué garantías se piden en las partidas?',
  '¿Cómo genero la portada y el calendario?',
  '¿Cómo importo los datos de un PDF a la captura?',
];
const FASES = ['Buscando en Atalaya…', 'Leyendo los fragmentos encontrados…', 'Redactando la respuesta…'];
const ETIQUETA: Record<string, string> = { GENERAL: 'Resumen general', RESUMEN: 'Estado del procedimiento', DATOS: 'Datos capturados', ARCHIVO: 'Archivo PDF', HISTORIAL: 'Historial', AYUDA: 'Ayuda de Atalaya' };
const ICONO = { GENERAL: FileText, RESUMEN: FileText, DATOS: FileText, ARCHIVO: ScanText, HISTORIAL: History, AYUDA: BookOpen } as const;
/** Píxeles de tolerancia para considerar que la persona está «al final» del chat. */
const UMBRAL_FINAL = 120;
const ALTO_MAX = 160;

export function AsistenteGeneral() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { puede } = useAuth();
  const [texto, setTexto] = useState('');
  const [alcance, setAlcance] = useState('');
  const [pendiente, setPendiente] = useState<{ texto: string; hora: string } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [visor, setVisor] = useState<{ archivoId: string; pagina: number } | null>(null);
  const [ultimaConsulta, setUltimaConsulta] = useState<number | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [hayNuevos, setHayNuevos] = useState(false);
  const listaRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  /** true mientras la persona está al final del chat: solo entonces las respuestas nuevas lo llevan abajo. */
  const alFinal = useRef(true);

  const historial = useQuery({ queryKey: ['rag-mensajes'], queryFn: () => api<MensajeRag[]>('/ia/asistente/mensajes') });
  const estado = useQuery({ queryKey: ['ia-estado'], queryFn: () => api<{ modo: 'real' | 'mock'; modelo: string }>('/ia/estado'), staleTime: 60_000 });
  const procs = useQuery({ queryKey: ['procedimientos'], queryFn: () => api<ProcedimientoResumen[]>('/procedimientos'), enabled: puede('procedimiento:ver') });

  const irAlFinal = () => { const el = listaRef.current; if (el) { el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); alFinal.current = true; setHayNuevos(false); } };
  // Solo dentro del chat: nunca se mueve la página entera. Si la persona está leyendo arriba, no se le interrumpe.
  useLayoutEffect(() => {
    const el = listaRef.current;
    if (!el) return;
    if (alFinal.current) el.scrollTop = el.scrollHeight;
    else setHayNuevos(true);
  }, [historial.data?.length, pendiente, error]);
  const alDesplazar = () => {
    const el = listaRef.current;
    if (!el) return;
    alFinal.current = el.scrollHeight - el.scrollTop - el.clientHeight < UMBRAL_FINAL;
    if (alFinal.current) setHayNuevos(false);
  };

  const preguntar = useMutation({
    mutationFn: (mensaje: string) => api<RespuestaRag>('/ia/asistente', { body: { mensaje, procedimientoId: alcance || undefined } }),
    // El mensaje aparece al instante, antes de que responda el servidor.
    onMutate: (m) => { alFinal.current = true; setError(null); setConfirmando(false); setPendiente({ texto: m, hora: hora(new Date()) }); },
    onSuccess: async (r) => { setUltimaConsulta(r.consultados); await qc.invalidateQueries({ queryKey: ['rag-mensajes'] }); },
    onError: (e) => setError(e as ApiError),
    onSettled: () => { setPendiente(null); areaRef.current?.focus({ preventScroll: true }); },
  });
  const limpiar = useMutation({
    mutationFn: () => api('/ia/asistente/mensajes', { method: 'DELETE' }),
    onSuccess: async () => { setUltimaConsulta(null); setError(null); setConfirmando(false); await qc.invalidateQueries({ queryKey: ['rag-mensajes'] }); areaRef.current?.focus({ preventScroll: true }); },
  });

  /** La caja crece con lo que se escribe (hasta un máximo) para no escribir en un renglón diminuto. */
  const ajustarAlto = () => { const a = areaRef.current; if (a) { a.style.height = 'auto'; a.style.height = `${Math.min(a.scrollHeight, ALTO_MAX)}px`; } };

  function enviar(e?: FormEvent) {
    e?.preventDefault();
    const t = texto.trim();
    // Se puede seguir escribiendo mientras responde; solo se espera una pregunta a la vez.
    if (!t || preguntar.isPending) return;
    setTexto('');
    requestAnimationFrame(ajustarAlto);
    preguntar.mutate(t);
  }

  const abrir = (f: FuenteRag) => {
    if (f.fuente === 'ARCHIVO' && f.archivoId) setVisor({ archivoId: f.archivoId, pagina: f.pagina ?? 1 });
    else if (f.fuente === 'AYUDA') nav('/guia');
    else if (f.procedimientoId) nav(`/procedimientos/${f.procedimientoId}`);
  };

  const mensajes = historial.data ?? [];
  const topeAlcanzado = error?.codigo === 'IA_TOPE';
  const enPrueba = estado.data?.modo === 'mock';
  const vacio = mensajes.length === 0 && !pendiente;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <LargeTitle sub="Pregunta sobre cualquier dato de tu dependencia en Atalaya, o sobre cómo usarla">Asistente</LargeTitle>
        {(procs.data?.length ?? 0) > 0 && (
          <Select aria-label="Limitar la búsqueda a un procedimiento" className="!w-72" value={alcance} onChange={(e) => setAlcance(e.target.value)}>
            <option value="">Buscar en todos los procedimientos</option>
            {procs.data!.map((p) => <option key={p.id} value={p.id}>{p.folio} · {p.titulo.slice(0, 40)}</option>)}
          </Select>
        )}
      </div>

      {/* Altura fija dentro de la pantalla: la caja de texto siempre queda visible y la página no se mueve. */}
      <Card className="relative flex h-[calc(100dvh-215px)] min-h-[480px] flex-col overflow-hidden">
        <header className="flex shrink-0 items-center gap-2 border-b border-sep px-5 py-2.5">
          <span className="relative flex size-2"><span className="absolute inline-flex size-full rounded-full bg-ok opacity-60 motion-safe:animate-ping" /><span className="relative inline-flex size-2 rounded-full bg-ok" /></span>
          <span className="text-[13px] font-medium">Atalaya</span>
          <span className="text-[12px] text-muted">{alcance ? 'enfocado en un procedimiento' : 'todos tus procedimientos'}</span>
          <div className="ml-auto">
            {confirmando ? (
              <div className="flex items-center gap-2 text-[12px]" role="alertdialog" aria-label="Confirmar el borrado de la conversación">
                <span className="text-ink-2">¿Borrar la conversación?</span>
                <Button variante="secondary" className="!min-h-8 !px-3 text-[12px]" onClick={() => setConfirmando(false)}>Cancelar</Button>
                <Button variante="danger" className="!min-h-8 !px-3 text-[12px]" disabled={limpiar.isPending} onClick={() => limpiar.mutate()}>Borrar</Button>
              </div>
            ) : (
              <Button variante="plain" className="!min-h-8 !px-3 text-[12px]" disabled={!mensajes.length || preguntar.isPending} onClick={() => setConfirmando(true)} title="Borra esta conversación para empezar de cero">
                <Trash2 size={13} aria-hidden />Nueva conversación
              </Button>
            )}
          </div>
        </header>

        {enPrueba && (
          <div role="note" className="flex shrink-0 items-start gap-2 border-b border-sep bg-warn/10 px-5 py-2 text-[12px] text-warn">
            <FlaskConical size={14} className="mt-0.5 shrink-0" aria-hidden />
            <span>Modo de prueba: las respuestas son de ejemplo y no las redacta Claude. Para respuestas reales, el servidor debe correr con <code className="font-mono">IA_MODO=real</code>.</span>
          </div>
        )}

        <div ref={listaRef} onScroll={alDesplazar} className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-5" aria-live="polite">
          {vacio && (
            <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center py-6 text-center">
              <span className="grid size-14 place-items-center rounded-2xl bg-primary text-white"><Bot size={26} aria-hidden /></span>
              <h2 className="mt-4 text-[18px] font-semibold tracking-[-0.01em]">¿Qué quieres saber?</h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">Busco en los procedimientos, documentos, archivos e historial de tu dependencia y te contesto citando de dónde sale cada dato. Si no lo encuentro, te lo digo.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {SUGERENCIAS.slice(0, 4).map((s) => (
                  <button key={s} disabled={preguntar.isPending} onClick={() => preguntar.mutate(s)}
                    className="rounded-xl border border-line-strong bg-card px-3.5 py-2 text-left text-[13px] leading-snug shadow-card transition hover:border-primary disabled:opacity-40">{s}</button>
                ))}
              </div>
            </div>
          )}

          {mensajes.map((m) =>
            m.rol === 'user' ? (
              <BurbujaUsuario key={m.id} texto={m.contenido} hora={hora(m.creadoEn)} />
            ) : (
              <BurbujaRespuesta key={m.id} m={m} onFuente={abrir} />
            ),
          )}
          {pendiente && (
            <>
              <BurbujaUsuario texto={pendiente.texto} hora={pendiente.hora} />
              <Escribiendo fases={FASES} />
            </>
          )}
          {error && <p role="alert" className="rounded-xl border border-err/30 bg-err/10 p-4 text-[13px] text-err">{error.message}</p>}
        </div>

        {hayNuevos && (
          <button onClick={irAlFinal} className="absolute bottom-44 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-[12px] font-medium text-white shadow-card-hover">
            <ArrowDown size={13} aria-hidden />Mensajes nuevos
          </button>
        )}

        <div className="shrink-0 border-t border-sep bg-card p-4">
          {!vacio && (
            <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1" aria-label="Preguntas sugeridas">
              {SUGERENCIAS.map((s) => (
                <button key={s} disabled={preguntar.isPending || topeAlcanzado} onClick={() => preguntar.mutate(s)}
                  className="shrink-0 rounded-full border border-line-strong bg-card px-3 py-1.5 text-[12px] leading-tight transition hover:bg-surface-2 disabled:opacity-40">{s}</button>
              ))}
            </div>
          )}
          <form onSubmit={enviar} className="flex items-end gap-2 rounded-2xl border border-line-strong bg-card p-1.5 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/25">
            <label className="sr-only" htmlFor="pregunta-general">Tu pregunta</label>
            <textarea id="pregunta-general" ref={areaRef} rows={1} maxLength={1000} value={texto} disabled={topeAlcanzado}
              onChange={(e) => { setTexto(e.target.value); requestAnimationFrame(ajustarAlto); }}
              placeholder={topeAlcanzado ? 'Límite de uso alcanzado' : 'Escribe tu pregunta…'}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }}
              className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-[14px] outline-none placeholder:text-muted disabled:opacity-50" />
            <Button type="submit" className="!size-10 !min-h-10 shrink-0 !rounded-xl !p-0" disabled={!texto.trim() || preguntar.isPending || topeAlcanzado} aria-label="Enviar pregunta"><CornerDownLeft size={16} aria-hidden /></Button>
          </form>
          <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-[11px] leading-snug text-muted">
            <span>{AVISO}</span>
            <span>Enter envía · Shift+Enter nueva línea{ultimaConsulta != null && ` · ${ultimaConsulta} fragmentos revisados`}</span>
          </p>
        </div>
      </Card>
      <ErrorMsg error={historial.error} />
      <VisorPaginas archivoId={visor?.archivoId ?? null} pagina={visor?.pagina} onClose={() => setVisor(null)} />
    </>
  );
}

function BurbujaRespuesta({ m, onFuente }: { m: MensajeRag; onFuente: (f: FuenteRag) => void }) {
  const porN = new Map(m.fuentes.map((f) => [f.n, f]));
  return (
    <BurbujaAsistente
      hora={hora(m.creadoEn)} copiable={m.contenido}
      pie={m.fuentes.length > 0 && (
        <div className="mt-1.5 w-full" aria-label="Fuentes">
          <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted">Fuentes</div>
          <div className="flex flex-wrap gap-1.5">
            {[...m.fuentes].sort((x, y) => x.n - y.n).map((f) => {
              const Icono = ICONO[f.fuente] ?? FileText;
              return (
                <button key={f.n} onClick={() => onFuente(f)} className="flex max-w-full items-center gap-2 rounded-lg border border-sep bg-card px-2.5 py-1.5 text-left text-[12px] transition hover:border-line-strong hover:bg-surface-2">
                  <span className="grid size-5 shrink-0 place-items-center rounded-md bg-accent-soft text-[10px] font-semibold text-accent">{f.n}</span>
                  <Icono size={13} className="shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0"><span className="block truncate font-medium">{f.titulo}</span><span className="block text-[11px] text-muted">{ETIQUETA[f.fuente] ?? f.fuente}</span></span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    >
      <Markdown texto={m.contenido} cita={(marca, clave) => {
        const f = porN.get(Number(/\d+/.exec(marca)![0]));
        return f ? (
          <button key={clave} onClick={() => onFuente(f)} title={f.titulo} className="mx-0.5 inline-grid size-[18px] translate-y-[-1px] place-items-center rounded-md bg-accent-soft align-middle text-[10px] font-semibold text-accent transition hover:bg-accent hover:text-white">{f.n}</button>
        ) : (
          <span key={clave} className="text-muted">{marca}</span>
        );
      }} />
    </BurbujaAsistente>
  );
}
