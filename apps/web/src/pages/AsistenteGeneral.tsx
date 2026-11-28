import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUp, FlaskConical, SquarePen } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Markdown } from '../components/chat/Markdown';
import { BurbujaAsistente, BurbujaUsuario, Escribiendo } from '../components/chat/piezas';
import { VisorPaginas } from '../components/VisorPaginas';
import { ModalNuevoChat } from '../components/chat/ModalNuevoChat';
import { Button, ErrorMsg, LargeTitle, Select } from '../components/ui';
import { ApiError, api, type FuenteRag, type MensajeRag, type ProcedimientoResumen, type RespuestaRag } from '../lib/api';
import { useAuth } from '../lib/auth';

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
const ALTO_MAX = 160;
const MARGEN = 12;

export function AsistenteGeneral() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { puede } = useAuth();
  const [texto, setTexto] = useState('');
  const [alcance, setAlcance] = useState('');
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [visor, setVisor] = useState<{ archivoId: string; pagina: number } | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [relleno, setRelleno] = useState(0);
  const listaRef = useRef<HTMLDivElement>(null);
  const ultimoRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const bajarAlAnclar = useRef(false);
  const cargadoUnaVez = useRef(false);

  const historial = useQuery({ queryKey: ['rag-mensajes'], queryFn: () => api<MensajeRag[]>('/ia/asistente/mensajes') });
  const estado = useQuery({ queryKey: ['ia-estado'], queryFn: () => api<{ modo: 'real' | 'mock' }>('/ia/estado'), staleTime: 60_000 });
  const procs = useQuery({ queryKey: ['procedimientos'], queryFn: () => api<ProcedimientoResumen[]>('/procedimientos'), enabled: puede('procedimiento:ver') });
  const mensajes = historial.data ?? [];

  // La última pregunta y todo lo que sigue forman un bloque. Al enviar, ESE bloque sube al borde superior: la pregunta
  // queda a la vista mientras llega la respuesta, que se despliega debajo sin mover nada.
  const iniciosUltimo = (() => { for (let i = mensajes.length - 1; i >= 0; i--) if (mensajes[i]!.rol === 'user') return i; return -1; })();
  const previos = pendiente ? mensajes : mensajes.slice(0, Math.max(iniciosUltimo, 0));
  const ultimos = pendiente ? [] : iniciosUltimo >= 0 ? mensajes.slice(iniciosUltimo) : [];

  // Espacio libre debajo del último bloque para que la pregunta pueda llegar arriba aunque la respuesta aún sea corta.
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
  }, [pendiente, historial.data?.length]);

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
  }, [pendiente, historial.isSuccess, historial.data?.length]);

  const preguntar = useMutation({
    mutationFn: (mensaje: string) => api<RespuestaRag>('/ia/asistente', { body: { mensaje, procedimientoId: alcance || undefined } }),
    onMutate: (m) => { bajarAlAnclar.current = true; setError(null); setConfirmando(false); setPendiente(m); },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['rag-mensajes'] }); },
    onError: (e) => setError(e as ApiError),
    onSettled: () => { setPendiente(null); areaRef.current?.focus({ preventScroll: true }); },
  });
  const limpiar = useMutation({
    mutationFn: () => api('/ia/asistente/mensajes', { method: 'DELETE' }),
    onSuccess: async () => { setError(null); setConfirmando(false); await qc.invalidateQueries({ queryKey: ['rag-mensajes'] }); areaRef.current?.focus({ preventScroll: true }); },
  });

  const ajustarAlto = () => { const a = areaRef.current; if (a) { a.style.height = 'auto'; a.style.height = `${Math.min(a.scrollHeight, ALTO_MAX)}px`; } };
  useEffect(ajustarAlto, [texto]);

  function enviar(e?: FormEvent) {
    e?.preventDefault();
    const t = texto.trim();
    if (!t || preguntar.isPending) return;
    setTexto('');
    preguntar.mutate(t);
  }

  const abrir = (f: FuenteRag) => {
    if (f.fuente === 'ARCHIVO' && f.archivoId) setVisor({ archivoId: f.archivoId, pagina: f.pagina ?? 1 });
    else if (f.fuente === 'AYUDA') nav('/guia');
    else if (f.procedimientoId) nav(`/procedimientos/${f.procedimientoId}`);
  };

  const topeAlcanzado = error?.codigo === 'IA_TOPE';
  const vacio = mensajes.length === 0 && !pendiente;
  const respuesta = (m: MensajeRag) => <BurbujaRespuesta key={m.id} m={m} onFuente={abrir} />;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-start justify-between gap-4">
        <LargeTitle sub={estado.data?.modo === 'mock' ? undefined : 'Pregunta sobre los datos de tu dependencia o sobre cómo usar Atalaya'}>
          Asistente
          {estado.data?.modo === 'mock' && <span title="Las respuestas son de ejemplo; para respuestas reales el servidor debe correr con IA_MODO=real" className="ml-3 inline-flex items-center gap-1 rounded-full bg-warn/10 px-2.5 py-0.5 align-middle text-[11px] font-medium text-warn"><FlaskConical size={11} aria-hidden />Modo de prueba</span>}
        </LargeTitle>
        <div className="flex items-center gap-2 pt-1">
          {(procs.data?.length ?? 0) > 0 && (
            <Select aria-label="Limitar la búsqueda a un procedimiento" className="!w-48 !min-h-9 text-[13px]" value={alcance} onChange={(e) => setAlcance(e.target.value)}>
              <option value="">Todos los procedimientos</option>
              {procs.data!.map((p) => <option key={p.id} value={p.id}>{p.folio}</option>)}
            </Select>
          )}
          <Button variante="secondary" className="shrink-0 whitespace-nowrap" disabled={!mensajes.length || preguntar.isPending} onClick={() => setConfirmando(true)} title="Empezar una conversación nueva">
            <SquarePen size={14} aria-hidden />Nuevo chat
          </Button>
        </div>
      </div>

      <div className="flex h-[calc(100dvh-230px)] min-h-[440px] flex-col">
        <div ref={listaRef} className="relative flex-1 overflow-y-auto overscroll-contain pr-1" aria-live="polite">
          {vacio ? (
            <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
              <p className="text-[22px] font-semibold tracking-[-0.02em]">¿Qué quieres saber?</p>
              <div className="flex max-w-xl flex-wrap justify-center gap-2">
                {SUGERENCIAS.slice(0, 4).map((s) => (
                  <button key={s} disabled={preguntar.isPending} onClick={() => preguntar.mutate(s)}
                    className="rounded-full border border-line-strong bg-card px-3.5 py-2 text-[13px] transition hover:border-primary disabled:opacity-40">{s}</button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-2 pt-1">
              {previos.map((m) => (m.rol === 'user' ? <BurbujaUsuario key={m.id} texto={m.contenido} /> : respuesta(m)))}
              <div ref={ultimoRef} className="space-y-6">
                {pendiente ? (
                  <>
                    <BurbujaUsuario texto={pendiente} />
                    <Escribiendo />
                  </>
                ) : (
                  ultimos.map((m) => (m.rol === 'user' ? <BurbujaUsuario key={m.id} texto={m.contenido} /> : respuesta(m)))
                )}
                {error && <p role="alert" className="rounded-xl border border-err/30 bg-err/10 p-3 text-[13px] text-err">{error.message}</p>}
              </div>
              <div style={{ height: relleno }} aria-hidden />
            </div>
          )}
        </div>

        <form onSubmit={enviar} className="mt-3 shrink-0">
          {!vacio && (
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1" aria-label="Preguntas rápidas">
              {SUGERENCIAS.map((s) => (
                <button key={s} type="button" disabled={preguntar.isPending || topeAlcanzado} onClick={() => preguntar.mutate(s)}
                  className="shrink-0 rounded-full border border-line-strong bg-card px-3 py-1.5 text-[12px] leading-tight transition hover:bg-surface-2 disabled:opacity-40">{s}</button>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2 rounded-2xl border border-line-strong bg-card p-1.5 shadow-card transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/20">
            <label className="sr-only" htmlFor="pregunta-general">Tu pregunta</label>
            <textarea id="pregunta-general" ref={areaRef} rows={1} maxLength={1000} value={texto} disabled={topeAlcanzado}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={topeAlcanzado ? 'Límite de uso alcanzado' : 'Pregunta lo que quieras…'}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }}
              className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-[14px] outline-none placeholder:text-muted disabled:opacity-50" />
            <button type="submit" disabled={!texto.trim() || preguntar.isPending || topeAlcanzado} aria-label="Enviar pregunta"
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-white transition hover:bg-primary-hover disabled:bg-line-strong"><ArrowUp size={16} aria-hidden /></button>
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
              className="flex max-w-[260px] items-center gap-1.5 rounded-full border border-sep px-2 py-0.5 text-[11px] text-ink-2 transition hover:border-line-strong hover:bg-surface-2">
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

/** Título breve de una fuente: «LPL-001 · Partida 1», «Archivo.pdf · p. 5», «Ayuda · …». */
function corto(f: FuenteRag): string {
  const partes = f.titulo.split(' · ');
  const folio = f.folio?.replace('/2026', '') ?? partes[0];
  if (f.fuente === 'ARCHIVO') return `${folio} · p. ${f.pagina ?? ''}`.trim();
  if (f.fuente === 'AYUDA') return partes.slice(1).join(' · ') || 'Ayuda';
  if (f.fuente === 'GENERAL') return 'Resumen general';
  return `${folio} · ${partes[partes.length - 1]}`;
}
