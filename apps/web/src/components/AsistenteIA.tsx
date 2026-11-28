import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, CornerDownLeft, FileText, Loader2, RefreshCw, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { ApiError, api, type ArchivoResumen, type ChatRespuesta, type MensajeIA, type PreguntaSugerida } from '../lib/api';
import { Markdown } from './chat/Markdown';
import { BurbujaAsistente, BurbujaUsuario, Escribiendo, hora } from './chat/piezas';
import { VisorPaginas } from './VisorPaginas';
import { Button, EmptyState } from './ui';

export const AVISO_IA = 'Respuesta orientativa generada con IA. No sustituye la revisión de Derecho ni de la persona competente.';

interface Props { procedimientoId: string; abierto: boolean; onClose: () => void; onIrAArchivos: () => void }
type Problema = { codigo?: string; mensaje: string; documentos?: { id: string; nombre: string; tokens: number }[] };

export function AsistenteIA({ procedimientoId, abierto, onClose, onIrAArchivos }: Props) {
  const qc = useQueryClient();
  const [texto, setTexto] = useState('');
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [problema, setProblema] = useState<Problema | null>(null);
  const [archivoElegido, setArchivoElegido] = useState<string | undefined>();
  const [preguntaDe, setPreguntaDe] = useState<Record<string, string>>({}); // id de mensaje → pregunta sugerida
  const [visor, setVisor] = useState<{ archivoId: string; pagina: number } | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const [confirmando, setConfirmando] = useState(false);

  const preguntas = useQuery({ queryKey: ['ia-preguntas'], queryFn: () => api<PreguntaSugerida[]>('/ia/preguntas'), enabled: abierto });
  const historial = useQuery({ queryKey: ['ia-mensajes', procedimientoId], queryFn: () => api<MensajeIA[]>(`/ia/mensajes?procedimientoId=${procedimientoId}`), enabled: abierto });
  const archivos = useQuery({
    queryKey: ['archivos', procedimientoId], queryFn: () => api<ArchivoResumen[]>(`/procedimientos/${procedimientoId}/archivos`), enabled: abierto,
    refetchInterval: (q) => (q.state.data?.some((a) => a.estado === 'PROCESANDO') ? 2000 : false),
  });

  // Documentos en el mismo orden en que el servidor los numera (D1, D2…): por fecha de subida, solo los LISTO.
  const listos = useMemo(
    () => (archivos.data ?? []).filter((a) => a.estado === 'LISTO' && (!archivoElegido || a.id === archivoElegido)).sort((a, b) => a.creadoEn.localeCompare(b.creadoEn)),
    [archivos.data, archivoElegido],
  );
  const procesando = (archivos.data ?? []).some((a) => a.estado === 'PROCESANDO');

  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [historial.data?.length, pendiente, problema]);
  useEffect(() => {
    if (!abierto) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && !visor && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [abierto, onClose, visor]);

  const enviar = useMutation({
    mutationFn: (b: { preguntaId?: string; mensaje?: string; regenerar?: boolean }) =>
      api<ChatRespuesta>('/ia/chat', { body: { procedimientoId, archivoId: archivoElegido, ...b } }),
    onMutate: (b) => { setProblema(null); setPendiente(b.preguntaId ? (preguntas.data?.find((q) => q.id === b.preguntaId)?.texto ?? '') : (b.mensaje ?? '')); },
    onSuccess: async (r, b) => {
      if (b.preguntaId) setPreguntaDe((m) => ({ ...m, [r.mensaje.id]: b.preguntaId! }));
      await qc.invalidateQueries({ queryKey: ['ia-mensajes', procedimientoId] });
      setPendiente(null);
    },
    onError: (e) => {
      setPendiente(null);
      const a = e as ApiError;
      setProblema({ codigo: a.codigo, mensaje: a.message, documentos: a.codigo === 'DOCUMENTO_GRANDE' ? (a.detalle as unknown as Problema['documentos']) : undefined });
    },
  });

  const limpiar = useMutation({
    mutationFn: () => api(`/ia/mensajes?procedimientoId=${procedimientoId}`, { method: 'DELETE' }),
    onSuccess: async () => { setConfirmando(false); setProblema(null); setPreguntaDe({}); await qc.invalidateQueries({ queryKey: ['ia-mensajes', procedimientoId] }); },
  });

  function enviarTexto(e: FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t || enviar.isPending) return;
    setTexto('');
    enviar.mutate({ mensaje: t });
  }

  const abrirCita = (marca: string) => {
    const m = /\[(?:D(\d+)\s+)?p\.\s*(\d+)\]/.exec(marca);
    if (!m) return;
    const doc = listos[m[1] ? Number(m[1]) - 1 : 0];
    if (doc) setVisor({ archivoId: doc.id, pagina: Number(m[2]) });
  };

  const topeAlcanzado = problema?.codigo === 'IA_TOPE';
  const mensajes = historial.data ?? [];
  const ultimoAsistente = [...mensajes].reverse().find((m) => m.rol === 'assistant');
  const sinDocumentos = archivos.data && listos.length === 0;

  if (!abierto) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Asistente de IA">
      <div className="absolute inset-0 bg-[rgba(10,10,14,.4)]" onClick={onClose} />
      <div className="fade-in relative flex h-full w-full max-w-[480px] flex-col border-l border-sep bg-card text-ink shadow-2xl">
        <header className="flex items-center gap-3 border-b border-sep px-5 py-4">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-white"><Bot size={18} aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold leading-tight">Asistente</h2>
            <p className="truncate text-[12px] text-muted">
              {archivoElegido ? `Consultando: ${listos[0]?.nombre ?? '…'}` : listos.length ? `${listos.length} documento${listos.length === 1 ? '' : 's'} del procedimiento` : 'Sin documentos'}
            </p>
          </div>
          {confirmando ? (
            <div className="flex items-center gap-1.5 text-[12px]" role="alertdialog" aria-label="Confirmar el borrado de la conversación">
              <span className="text-ink-2">¿Borrar?</span>
              <Button variante="secondary" className="!min-h-8 !px-2.5 text-[12px]" onClick={() => setConfirmando(false)}>No</Button>
              <Button variante="danger" className="!min-h-8 !px-2.5 text-[12px]" disabled={limpiar.isPending} onClick={() => limpiar.mutate()}>Sí</Button>
            </div>
          ) : (
            <button onClick={() => setConfirmando(true)} disabled={!(historial.data?.length) || enviar.isPending} title="Borrar la conversación" aria-label="Borrar la conversación"
              className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-30"><Trash2 size={15} aria-hidden /></button>
          )}
          <button onClick={onClose} aria-label="Cerrar asistente" className="grid size-9 place-items-center rounded-full bg-surface-2 text-muted hover:text-ink"><X size={16} /></button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4" aria-live="polite">
          {sinDocumentos && (
            <EmptyState
              titulo={procesando ? 'Procesando documentos…' : 'Aún no hay documentos'}
              texto={procesando ? 'El OCR está leyendo las páginas. Esto toma unos momentos.' : 'Sube un PDF a este procedimiento para poder consultarlo.'}
              accion={!procesando ? <Button onClick={() => { onClose(); onIrAArchivos(); }}>Ir a Archivos</Button> : <Loader2 className="animate-spin text-muted" aria-hidden />}
            />
          )}
          {!sinDocumentos && mensajes.length === 0 && !pendiente && (
            <p className="rounded-xl bg-surface-2 p-4 text-[13px] text-ink-2">
              Pregúntame sobre los documentos de este procedimiento. Respondo solo con lo que dicen y cito la página. <strong>No decido</strong> si algo cumple: eso lo validan las reglas y la persona competente.
            </p>
          )}

          {mensajes.map((m) => (
            <Burbuja key={m.id} m={m} onCita={abrirCita}
              regenerar={m.id === ultimoAsistente?.id && preguntaDe[m.id] ? () => enviar.mutate({ preguntaId: preguntaDe[m.id]!, regenerar: true }) : undefined}
              ocupado={enviar.isPending} />
          ))}
          {pendiente && (
            <>
              <BurbujaUsuario texto={pendiente} hora={hora(new Date())} />
              <Escribiendo fases={['Revisando los documentos…', 'Leyendo las páginas relevantes…', 'Redactando la respuesta…']} />
            </>
          )}

          {problema && (
            <div role="alert" className="space-y-2 rounded-xl border border-err/30 bg-err/10 p-4 text-[13px] text-err">
              <p>{problema.mensaje}</p>
              {problema.documentos && (
                <ul className="space-y-1.5 text-ink">
                  {problema.documentos.map((d) => (
                    <li key={d.id}>
                      <button className="flex w-full items-center gap-2 rounded-lg border border-sep bg-card px-3 py-2 text-left hover:bg-surface-2"
                        onClick={() => { setArchivoElegido(d.id); setProblema(null); }}>
                        <FileText size={14} aria-hidden /><span className="min-w-0 flex-1 truncate">{d.nombre}</span><span className="text-[11px] text-muted">≈ {d.tokens.toLocaleString('es-MX')} tokens</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div ref={fin} />
        </div>

        <footer className="border-t border-sep px-5 pb-4 pt-3">
          {!sinDocumentos && (
            <div className="mb-3 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto" aria-label="Preguntas sugeridas">
              {(preguntas.data ?? []).map((q) => (
                <button key={q.id} disabled={enviar.isPending || topeAlcanzado} onClick={() => enviar.mutate({ preguntaId: q.id })}
                  className="rounded-full border border-line-strong bg-card px-3 py-1.5 text-left text-[12px] leading-tight transition hover:bg-surface-2 disabled:opacity-40"
                  title={q.orientativa ? 'Respuesta orientativa: la regla V-xx es la que valida' : undefined}>
                  {q.texto}{q.orientativa && <span className="ml-1 text-muted">(orientativa)</span>}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={enviarTexto} className="flex items-end gap-2">
            <label className="sr-only" htmlFor="pregunta-ia">Tu pregunta</label>
            <textarea id="pregunta-ia" rows={2} maxLength={1000} value={texto} disabled={!!sinDocumentos || topeAlcanzado}
              onChange={(e) => setTexto(e.target.value)} placeholder={topeAlcanzado ? 'Límite de uso alcanzado' : 'Escribe tu pregunta…'}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviarTexto(e as unknown as FormEvent); } }}
              className="min-h-10 flex-1 resize-none rounded-lg border border-line-strong bg-card px-3 py-2 text-[14px] outline-none focus:border-accent focus:ring-4 focus:ring-accent/25 disabled:opacity-50" />
            <Button type="submit" disabled={!texto.trim() || enviar.isPending || !!sinDocumentos || topeAlcanzado} aria-label="Enviar pregunta"><CornerDownLeft size={16} aria-hidden /></Button>
          </form>
          <p className="mt-2 text-[11px] leading-snug text-muted">{AVISO_IA}</p>
        </footer>
      </div>
      <VisorPaginas archivoId={visor?.archivoId ?? null} pagina={visor?.pagina} onClose={() => setVisor(null)} />
    </div>,
    document.body,
  );
}

function Burbuja({ m, onCita, regenerar, ocupado }: { m: MensajeIA; onCita: (marca: string) => void; regenerar?: () => void; ocupado: boolean }) {
  if (m.rol === 'user') return <BurbujaUsuario texto={m.contenido} hora={hora(m.creadoEn)} />;
  return (
    <BurbujaAsistente
      hora={hora(m.creadoEn)} copiable={m.contenido}
      pie={(m.desdeCache || regenerar) && (
        <>
          {m.desdeCache && <span className="text-[11px] text-muted">Respuesta guardada</span>}
          {regenerar && <button disabled={ocupado} onClick={regenerar} className="inline-flex items-center gap-1 text-[11px] text-accent hover:underline disabled:opacity-40"><RefreshCw size={11} aria-hidden />Volver a generar</button>}
        </>
      )}
    >
      <Markdown texto={m.contenido} cita={(marca, clave) => (
        <button key={clave} onClick={() => onCita(marca)} className="mx-0.5 rounded bg-accent-soft px-1 text-[12px] font-medium text-accent hover:underline" title="Abrir esa página del documento">{marca}</button>
      )} />
    </BurbujaAsistente>
  );
}
