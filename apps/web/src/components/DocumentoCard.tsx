import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Maximize2, Printer, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, type DocumentoDetalle, type ProcedimientoDetalle, type TipoDoc } from '../lib/api';
import { useAuth } from '../lib/auth';
import { BarraEstado, Button, Card, EmptyState, ErrorMsg, Modal, StatusBadge, Textarea } from './ui';

const INFO: Record<TipoDoc, { titulo: string; descripcion: string }> = {
  PORTADA: { titulo: 'Portada', descripcion: 'Los datos de la solicitud: número, carácter, adjudicación, plazos, recursos y contacto. Se genera con la captura.' },
  CALENDARIO: { titulo: 'Calendario', descripcion: 'Cada acto con su fecha, registro, hora y lugar: preguntas, junta aclaratoria, apertura y fallo.' },
  ANEXO_TECNICO: { titulo: 'Anexo técnico', descripcion: 'Describe lo que se va a contratar y los requisitos. Se genera con los datos del cuestionario.' },
};
const ACCION_ETIQUETA: Record<string, string> = {
  ENVIAR_A_REVISION_TECNICA: 'Enviar a revisión técnica', APROBAR_TECNICA: 'Aprobar y pasar a jurídico',
  APROBAR_JURIDICA: 'Aprobar y pasar a autorización', AUTORIZAR: 'Autorizar documento', RECHAZAR: 'Rechazar',
};

export function DocumentoCard({ tipo, p }: { tipo: TipoDoc; p: ProcedimientoDetalle }) {
  const { puede: tienePerm, aiEnabled } = useAuth();
  const qc = useQueryClient();
  const doc = p.documentos.find((d) => d.tipo === tipo);
  const pre = p.precondiciones[tipo];
  const [conIA, setConIA] = useState(false);
  const puedeGenerar = tienePerm('documento:generar');
  const info = INFO[tipo];

  const generar = useMutation({
    mutationFn: () => api(`/procedimientos/${p.id}/documentos/${tipo.toLowerCase()}${tipo === 'ANEXO_TECNICO' && conIA ? '?ia=1' : ''}`, { method: 'POST', body: {} }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['procedimiento', p.id] }); qc.invalidateQueries({ queryKey: ['documento'] }); qc.invalidateQueries({ queryKey: ['preview'] }); },
  });

  if (!doc) {
    return (
      <Card>
        <EmptyState titulo={info.titulo} texto={pre.ok ? info.descripcion : pre.motivo}
          accion={puedeGenerar && (
            <div className="flex flex-col items-center gap-3">
              {tipo === 'ANEXO_TECNICO' && aiEnabled && pre.ok && (
                <label className="flex min-h-11 items-center gap-2 text-[14px] text-muted"><input type="checkbox" className="size-5 accent-[var(--accent)]" checked={conIA} onChange={(e) => setConIA(e.target.checked)} /><Sparkles size={14} aria-hidden />Incluir descripción redactada con IA (modo prueba)</label>
              )}
              <Button disabled={!pre.ok || generar.isPending} onClick={() => generar.mutate()}>{generar.isPending ? 'Generando…' : `Generar ${info.titulo.toLowerCase()}`}</Button>
              <ErrorMsg error={generar.error} />
            </div>
          )} />
      </Card>
    );
  }
  return <Miniatura tipo={tipo} documentoId={doc.id} procedimientoId={p.id} confidencial={p.clasificacion === 'CONFIDENCIAL'} puedeRegenerar={puedeGenerar && pre.ok} motivoNo={!pre.ok ? pre.motivo : undefined} onRegenerar={() => generar.mutate()} regenerando={generar.isPending} errorGen={generar.error} />;
}

interface PropsGenerado {
  tipo: TipoDoc; documentoId: string; procedimientoId: string; confidencial: boolean; puedeRegenerar: boolean; motivoNo?: string; onRegenerar: () => void; regenerando: boolean; errorGen: unknown;
}

const ANCHO_HOJA = 820; // ancho en px con el que se maqueta el documento para la miniatura

/** Vista en cuadrícula: una miniatura del documento y cómo va (etapa). «Ampliar» abre el documento completo para leerlo y trabajarlo. */
function Miniatura(props: PropsGenerado) {
  const { tipo, documentoId } = props;
  const [ampliado, setAmpliado] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(360);
  const { data: doc } = useQuery({ queryKey: ['documento', documentoId], queryFn: () => api<DocumentoDetalle>(`/documentos/${documentoId}`) });
  const { data: prev } = useQuery({
    queryKey: ['preview', documentoId, doc?.versionActual, doc?.estado],
    queryFn: () => api<{ html: string }>(`/documentos/${documentoId}/preview`),
    enabled: !!doc,
  });
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAncho(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [!!doc]);
  useEffect(() => {
    if (!ampliado) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAmpliado(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [ampliado]);

  if (!doc) return <Card className="p-4"><p className="text-muted">Cargando…</p></Card>;
  const escala = ancho / ANCHO_HOJA;
  return (
    <>
      <Card className="flex flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-2 p-4 pb-3">
          <div className="min-w-0"><div className="truncate text-[16px] font-semibold">{INFO[tipo].titulo}</div><div className="mt-1"><StatusBadge estado={doc.estado} /></div></div>
          <button onClick={() => setAmpliado(true)} aria-label={`Ampliar ${INFO[tipo].titulo}`} title="Ampliar" className="grid size-9 shrink-0 place-items-center rounded-lg border border-line-strong text-ink-2 transition hover:bg-surface-2"><Maximize2 size={15} aria-hidden /></button>
        </div>
        <div className="px-4 pb-3"><BarraEstado estado={doc.estado} compacta /></div>
        <button onClick={() => setAmpliado(true)} aria-label={`Ver ${INFO[tipo].titulo} en grande`} className="group relative block border-t border-sep bg-surface-2 text-left">
          <div ref={caja} className="relative h-[280px] w-full overflow-hidden">
            <iframe title={`Miniatura: ${INFO[tipo].titulo}`} srcDoc={prev?.html ?? ''} sandbox="allow-same-origin" tabIndex={-1} aria-hidden
              style={{ width: ANCHO_HOJA, height: 1160, transform: `scale(${escala})`, transformOrigin: 'top left' }} className="pointer-events-none absolute left-0 top-0 border-0 bg-white" />
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface-2 to-transparent" aria-hidden />
            <span className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[12px] font-medium text-white opacity-0 shadow-card-hover transition group-hover:opacity-100 group-focus-visible:opacity-100"><Maximize2 size={12} aria-hidden />Ver en grande</span>
          </div>
        </button>
      </Card>
      {ampliado && createPortal(
        <div className="fixed inset-0 z-50 p-2 sm:p-5" role="dialog" aria-modal="true" aria-label={`${INFO[tipo].titulo} ampliado`}>
          <div className="absolute inset-0 bg-[rgba(10,10,14,.55)]" onClick={() => setAmpliado(false)} />
          <div className="fade-in relative mx-auto flex h-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-bg shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-sep px-4 py-2.5">
              <span className="text-[14px] font-semibold">{INFO[tipo].titulo}</span>
              <button autoFocus onClick={() => setAmpliado(false)} aria-label="Cerrar la vista ampliada" title="Cerrar (Esc)" className="grid size-9 place-items-center rounded-lg text-ink-2 transition hover:bg-surface-2"><X size={18} aria-hidden /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4"><GeneradoCompleto {...props} alto="h-[68vh]" /></div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

function GeneradoCompleto({ tipo, documentoId, procedimientoId, confidencial, puedeRegenerar, motivoNo, onRegenerar, regenerando, errorGen, alto = 'h-[560px]' }: PropsGenerado & { alto?: string }) {
  const qc = useQueryClient();
  const frame = useRef<HTMLIFrameElement>(null);
  const [version, setVersion] = useState<number | undefined>();
  const [motivo, setMotivo] = useState('');
  const [rechazando, setRechazando] = useState(false);
  const [confirmar, setConfirmar] = useState<(() => void) | null>(null);

  const { data: doc } = useQuery({ queryKey: ['documento', documentoId], queryFn: () => api<DocumentoDetalle>(`/documentos/${documentoId}`) });
  const { data: prev } = useQuery({
    queryKey: ['preview', documentoId, version ?? doc?.versionActual, doc?.estado],
    queryFn: () => api<{ html: string }>(`/documentos/${documentoId}/preview${version ? `?version=${version}` : ''}`),
    enabled: !!doc,
  });
  const transicion = useMutation({
    mutationFn: (b: { accion: string; comentario?: string }) => api(`/documentos/${documentoId}/transiciones`, { body: b }),
    onSuccess: () => {
      setRechazando(false); setMotivo('');
      for (const k of [['documento', documentoId], ['procedimiento', procedimientoId], ['procedimientos'], ['matriz', procedimientoId]]) qc.invalidateQueries({ queryKey: k });
    },
  });
  if (!doc) return <p className="text-muted">Cargando…</p>;
  /** En información confidencial, imprimir o descargar pide confirmar: la acción queda en la bitácora. */
  const pedir = (accion: () => void) => (confidencial ? setConfirmar(() => accion) : accion());

  const rechazo = doc.accionesDisponibles.find((a) => a.accion === 'RECHAZAR');
  const avance = doc.accionesDisponibles.filter((a) => a.accion !== 'RECHAZAR');
  const urlDocx = `/api/documentos/${documentoId}/exportar?formato=docx${version ? `&version=${version}` : ''}`;

  return (
    <Card className="overflow-hidden">
      <Modal abierto={!!confirmar} titulo="Información confidencial" onClose={() => setConfirmar(null)}>
        <p className="text-[14px] text-ink-2">Este documento es <strong>confidencial</strong>. Al imprimirlo o descargarlo queda registrado a tu nombre y asumes la responsabilidad de su resguardo.</p>
        <div className="mt-5 flex justify-end gap-2"><Button variante="secondary" onClick={() => setConfirmar(null)}>Cancelar</Button><Button onClick={() => { const a = confirmar; setConfirmar(null); a?.(); }}>Entiendo, continuar</Button></div>
      </Modal>
      <div className="flex flex-wrap items-center gap-3 border-b border-sep p-4">
        <div><div className="text-[17px] font-semibold">{INFO[tipo].titulo}</div><div className="mt-0.5"><StatusBadge estado={doc.estado} /></div></div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {doc.versiones.length > 1 && (
            <select aria-label="Versión" value={version ?? doc.versionActual} onChange={(e) => setVersion(Number(e.target.value))} className="min-h-11 rounded-xl border border-sep bg-card px-3 text-[14px]">
              {doc.versiones.map((v) => <option key={v.version} value={v.version}>Versión {v.version}{v.conIA ? ' (con IA)' : ''}</option>)}
            </select>
          )}
          <Button variante="secondary" onClick={() => pedir(() => frame.current?.contentWindow?.print())}><Printer size={16} aria-hidden />Imprimir / PDF</Button>
          <Button variante="secondary" onClick={() => pedir(() => { window.location.href = urlDocx; })}><Download size={16} aria-hidden />Word</Button>
          {puedeRegenerar && doc.estado === 'BORRADOR' && <Button variante="secondary" disabled={regenerando} onClick={onRegenerar}>Regenerar</Button>}
        </div>
      </div>
      <div className="border-b border-sep px-4 py-3"><BarraEstado estado={doc.estado} /></div>
      {motivoNo && doc.estado === 'BORRADOR' && <p className="border-b border-sep px-4 py-2 text-[13px] text-muted">Para regenerar: {motivoNo}</p>}
      <div className="px-4 pt-3"><ErrorMsg error={errorGen} /></div>

      <iframe ref={frame} title={`Vista previa: ${INFO[tipo].titulo}`} srcDoc={prev?.html ?? ''} sandbox="allow-same-origin allow-modals" className={`${alto} w-full border-0 bg-white`} />

      {(avance.length > 0 || rechazo) && (
        <div className="space-y-3 border-t border-sep p-4">
          {rechazando && <Textarea placeholder="Motivo del rechazo (obligatorio)" value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus />}
          <ErrorMsg error={transicion.error} />
          <div className="flex flex-wrap gap-2">
            {!rechazando && avance.map((a) => <Button key={a.accion} disabled={transicion.isPending} onClick={() => transicion.mutate({ accion: a.accion })}>{ACCION_ETIQUETA[a.accion] ?? a.accion}</Button>)}
            {rechazo && !rechazando && <Button variante="secondary" onClick={() => setRechazando(true)}>Rechazar…</Button>}
            {rechazando && (<>
              <Button variante="danger" disabled={transicion.isPending || !motivo.trim()} onClick={() => transicion.mutate({ accion: 'RECHAZAR', comentario: motivo })}>Confirmar rechazo</Button>
              <Button variante="plain" onClick={() => setRechazando(false)}>Cancelar</Button>
            </>)}
          </div>
        </div>
      )}
    </Card>
  );
}
