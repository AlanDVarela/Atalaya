import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, FileText, Loader2, RotateCw, Sparkles, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useRef, useState, type DragEvent } from 'react';
import { api, type ArchivoResumen } from '../lib/api';
import { useAuth } from '../lib/auth';
import { VisorPaginas } from './VisorPaginas';
import { Button, Card, EmptyState, ErrorMsg, StatusBadge } from './ui';

const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);

/** Archivos PDF del procedimiento: texto nativo por página y OCR (Tesseract) para páginas escaneadas. */
export function TabArchivos({ procedimientoId }: { procedimientoId: string }) {
  const { puede } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [ver, setVer] = useState<ArchivoResumen | null>(null);

  const { data, error, isLoading } = useQuery({
    queryKey: ['archivos', procedimientoId],
    queryFn: () => api<ArchivoResumen[]>(`/procedimientos/${procedimientoId}/archivos`),
    // Mientras algún archivo se procesa, se consulta cada 2 s.
    refetchInterval: (q) => (q.state.data?.some((a) => a.estado === 'PROCESANDO') ? 2000 : false),
  });
  const refrescar = () => qc.invalidateQueries({ queryKey: ['archivos', procedimientoId] });

  const subir = useMutation({
    mutationFn: (f: File) => {
      const fd = new FormData();
      fd.append('archivo', f);
      return api<{ archivo: ArchivoResumen; reutilizado: boolean }>(`/procedimientos/${procedimientoId}/archivos`, { body: fd });
    },
    onSuccess: refrescar,
  });
  const importar = useMutation({
    mutationFn: (archivoId: string) => api<{ archivoNombre: string; datos: Record<string, any> }>(`/procedimientos/${procedimientoId}/importacion`, { body: { archivoId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['procedimiento', procedimientoId] }),
  });
  const reintentar = useMutation({ mutationFn: (id: string) => api(`/archivos/${id}/ocr`, { method: 'POST', body: {} }), onSuccess: refrescar });

  const elegir = (fs: FileList | null) => {
    const f = fs?.[0];
    if (f) subir.mutate(f);
    if (input.current) input.current.value = '';
  };
  const soltar = (e: DragEvent) => {
    e.preventDefault();
    setArrastrando(false);
    elegir(e.dataTransfer.files);
  };
  const puedeSubir = puede('archivo:subir');

  return (
    <div className="fade-in space-y-5">
      <details className="rounded-xl border border-sep bg-card p-4 text-[13px] text-ink-2 shadow-card">
        <summary className="cursor-pointer text-[14px] font-medium text-ink">¿Para qué sirve esta pestaña?</summary>
        <p className="mt-2">Aquí guardas los <strong>PDF del procedimiento</strong> (por ejemplo las bases publicadas, un oficio o un anexo escaneado). Atalaya lee cada página y guarda su texto; si la página es una imagen, la lee con <strong>OCR</strong>.</p>
        <p className="mt-2">Con eso puedes <strong>ver cada página junto a su texto</strong> y usar el <strong>Asistente</strong> para preguntar «¿cuál es el calendario?» o «¿qué partidas se licitan?» y obtener la respuesta con la página donde aparece.</p>
        <p className="mt-2">Con <strong>Importar a la captura</strong>, la IA lee el PDF y <strong>precarga los datos</strong> (partidas, fechas, portada…) para que no los teclees; tú los revisas y guardas. La IA solo propone: <strong>no genera, valida ni aprueba</strong> las bases.</p>
      </details>
      {puedeSubir && (
        <div
          onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }} onDragLeave={() => setArrastrando(false)} onDrop={soltar}
          className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition ${arrastrando ? 'border-accent bg-accent-soft' : 'border-line-strong bg-card'}`}
        >
          <Upload size={22} className="text-muted" aria-hidden />
          <p className="text-[14px]"><strong>Arrastra un PDF aquí</strong> o</p>
          <input ref={input} type="file" accept="application/pdf,.pdf" className="sr-only" id="subir-pdf" onChange={(e) => elegir(e.target.files)} />
          <Button variante="secondary" disabled={subir.isPending} onClick={() => input.current?.click()}>
            {subir.isPending ? <><Loader2 size={14} className="animate-spin" aria-hidden />Subiendo…</> : 'Elegir archivo'}
          </Button>
          <p className="text-[12px] text-muted">PDF de bases, anexos u oficios (hasta 25 MB). Las páginas escaneadas se leen con OCR en español.</p>
        </div>
      )}
      <ErrorMsg error={subir.error ?? reintentar.error ?? importar.error ?? error} />
      {importar.data && (() => {
        const d = importar.data.datos;
        const partes = [d.partidas?.length && `${d.partidas.length} partidas`, d.fechas && Object.keys(d.fechas).length && `${Object.keys(d.fechas).length} fechas`, d.obligaciones?.length && `${d.obligaciones.length} obligaciones`, d.experiencia?.length && `${d.experiencia.length} requisitos de experiencia`, d.portada && 'datos de la portada'].filter(Boolean);
        return (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-accent/30 bg-accent-soft p-4 text-[13px] text-accent">
            <Sparkles size={16} aria-hidden />
            <span className="min-w-0 flex-1"><strong>La IA encontró:</strong> {partes.join(', ') || 'pocos datos'}. Son <strong>sugerencias</strong>: aparecerán precargadas en la captura y no se guarda nada hasta que las revises.</span>
            <Button onClick={() => nav(`/procedimientos/${procedimientoId}/cuestionario/generales`)}>Revisar en la captura</Button>
          </div>
        );
      })()}
      {subir.data?.reutilizado && <p role="status" className="rounded-lg bg-accent-soft px-4 py-3 text-[13px] text-accent">Este archivo ya se había procesado: se reutilizó su texto, sin repetir el OCR.</p>}

      {isLoading && <p className="text-muted">Cargando…</p>}
      {data && data.length === 0 && (
        <Card><EmptyState titulo="Aún no hay archivos" texto={puedeSubir ? 'Sube el PDF de las bases para poder revisarlo y consultarlo con el asistente.' : 'El área requirente o la técnica subirá los documentos.'} /></Card>
      )}
      {data && data.length > 0 && (
        <Card className="divide-y divide-sep overflow-hidden">
          {data.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted"><FileText size={18} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{a.nombre}</div>
                <div className="text-[12px] text-muted">
                  {kb(a.tamano)}
                  {a.estado === 'LISTO' && <> · {a.totalPaginas} páginas · {a.paginasNativas ?? 0} con texto · {a.paginasOcr ?? 0} por OCR</>}
                  {a.estado === 'PROCESANDO' && ' · leyendo páginas…'}
                </div>
                {a.estado === 'ERROR' && <div className="mt-1 flex items-start gap-1 text-[12px] text-err"><AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />{a.error ?? 'No se pudo procesar el archivo'}</div>}
              </div>
              <span className="flex items-center gap-1.5">
                {a.estado === 'PROCESANDO' && <Loader2 size={14} className="animate-spin text-muted" aria-hidden />}
                <StatusBadge estado={a.estado} />
              </span>
              {a.estado === 'LISTO' && puede('ia:importar') && (
                <Button variante="secondary" disabled={importar.isPending} onClick={() => importar.mutate(a.id)} title="La IA lee el PDF y propone los datos de la captura; tú los revisas">
                  {importar.isPending && importar.variables === a.id ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Sparkles size={14} aria-hidden />}Importar a la captura
                </Button>
              )}
              {a.estado === 'LISTO' && <Button variante="secondary" onClick={() => setVer(a)}>Ver páginas</Button>}
              {a.estado === 'ERROR' && puedeSubir && <Button variante="secondary" disabled={reintentar.isPending} onClick={() => reintentar.mutate(a.id)}><RotateCw size={14} aria-hidden />Reintentar</Button>}
            </div>
          ))}
        </Card>
      )}
      <VisorPaginas archivoId={ver?.id ?? null} nombre={ver?.nombre} onClose={() => setVer(null)} />
    </div>
  );
}
