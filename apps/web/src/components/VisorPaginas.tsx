import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, ExternalLink, Loader2, ScanText, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, type ArchivoResumen, type PaginaTexto } from '../lib/api';
import { ErrorMsg } from './ui';

export const AVISO_OCR = 'Texto leído por OCR: puede tener errores. Verifica contra el original.';

interface Props { archivoId: string | null; pagina?: number; nombre?: string; onClose: () => void }

/**
 * Visor de un PDF: la página original (imagen) junto al texto que el sistema extrajo de ella, con navegación
 * entre páginas, zoom y un botón para abrir el PDF completo en otra pestaña.
 */
export function VisorPaginas({ archivoId, pagina: inicial, nombre, onClose }: Props) {
  const [actual, setActual] = useState(inicial ?? 1);
  const [zoom, setZoom] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState(false);
  const lista = useRef<HTMLOListElement>(null);

  const { data, error, isLoading } = useQuery({
    queryKey: ['paginas', archivoId],
    queryFn: () => api<{ archivo: ArchivoResumen; paginas: PaginaTexto[] }>(`/archivos/${archivoId}/paginas`),
    enabled: !!archivoId,
  });

  // Al abrir (o al citar otra página) se va a esa página.
  useEffect(() => { if (archivoId) setActual(inicial ?? 1); }, [archivoId, inicial]);
  useEffect(() => { setCargando(true); setFallo(false); }, [archivoId, actual]);
  useEffect(() => { lista.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' }); }, [actual, data]);

  const total = data?.paginas.length ?? 0;
  const pagina = data?.paginas.find((p) => p.pagina === actual);
  const ir = (n: number) => total && setActual(Math.min(total, Math.max(1, n)));

  useEffect(() => {
    if (!archivoId) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') ir(actual + 1);
      if (e.key === 'ArrowLeft') ir(actual - 1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }); // se re-registra en cada render: usa siempre `actual` y `total` vigentes

  if (!archivoId) return null;
  const titulo = nombre ?? data?.archivo.nombre ?? 'Documento';
  const pdfUrl = `/api/archivos/${archivoId}/descargar#page=${actual}`;

  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center p-3 md:p-6" role="dialog" aria-modal="true" aria-label={`Visor de ${titulo}`}>
      <div className="absolute inset-0 bg-[rgba(10,10,14,.55)]" onClick={onClose} />
      <div className="fade-in relative flex h-full max-h-[920px] w-full max-w-[1240px] flex-col overflow-hidden rounded-2xl bg-card text-ink shadow-2xl">
        <header className="flex flex-wrap items-center gap-3 border-b border-sep px-4 py-3">
          <h2 className="min-w-0 flex-1 basis-48 truncate text-[15px] font-semibold">{titulo}</h2>
          <div className="flex items-center gap-1">
            <button onClick={() => ir(actual - 1)} disabled={actual <= 1} aria-label="Página anterior" className="grid size-9 place-items-center rounded-lg border border-line-strong hover:bg-surface-2 disabled:opacity-30"><ChevronLeft size={16} aria-hidden /></button>
            <span className="tabular min-w-24 text-center text-[13px]" aria-live="polite">Página {actual}{total ? ` de ${total}` : ''}</span>
            <button onClick={() => ir(actual + 1)} disabled={!total || actual >= total} aria-label="Página siguiente" className="grid size-9 place-items-center rounded-lg border border-line-strong hover:bg-surface-2 disabled:opacity-30"><ChevronRight size={16} aria-hidden /></button>
          </div>
          <button onClick={() => setZoom((z) => !z)} aria-pressed={zoom} aria-label={zoom ? 'Ajustar a la ventana' : 'Ampliar'} className="grid size-9 place-items-center rounded-lg border border-line-strong hover:bg-surface-2">{zoom ? <ZoomOut size={16} aria-hidden /> : <ZoomIn size={16} aria-hidden />}</button>
          <a href={pdfUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line-strong px-3 text-[13px] font-medium hover:bg-surface-2">
            Abrir PDF en otra pestaña <ExternalLink size={14} aria-hidden />
          </a>
          <button onClick={onClose} aria-label="Cerrar visor" className="grid size-9 place-items-center rounded-full bg-surface-2 text-muted hover:text-ink"><X size={16} aria-hidden /></button>
        </header>

        <div className="grid min-h-0 flex-1 md:grid-cols-[88px_minmax(0,1.25fr)_minmax(0,1fr)]">
          <nav aria-label="Páginas" className="hidden overflow-y-auto border-r border-sep bg-surface-2 p-2 md:block">
            <ol ref={lista} className="space-y-1.5">
              {(data?.paginas ?? []).map((p) => (
                <li key={p.pagina}>
                  <button onClick={() => setActual(p.pagina)} aria-current={p.pagina === actual ? 'page' : undefined}
                    className={`flex w-full flex-col items-center rounded-lg border px-1 py-2 text-[12px] transition ${p.pagina === actual ? 'border-primary bg-card font-semibold' : 'border-transparent text-ink-2 hover:bg-card'}`}>
                    <span className="tabular">{p.pagina}</span>
                    {p.origen === 'OCR' && <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-semibold text-warn"><ScanText size={10} aria-hidden />OCR</span>}
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <div className="relative min-h-0 overflow-auto bg-[#e9e9ec] p-4">
            {cargando && !fallo && <div className="absolute inset-0 grid place-items-center text-muted"><Loader2 className="animate-spin" aria-label="Cargando la página" /></div>}
            {fallo ? (
              <p role="alert" className="mx-auto mt-10 max-w-xs rounded-lg bg-card p-4 text-center text-[13px] text-muted">No se pudo mostrar la página original. Puedes abrir el PDF completo en otra pestaña.</p>
            ) : (
              <img key={`${archivoId}-${actual}`} src={`/api/archivos/${archivoId}/paginas/${actual}/imagen`} alt={`Página ${actual} del documento original`}
                onLoad={() => setCargando(false)} onError={() => { setCargando(false); setFallo(true); }}
                className={`mx-auto rounded bg-white shadow-card ${zoom ? 'w-[190%] max-w-none' : 'max-h-full max-w-full'} ${cargando ? 'opacity-0' : ''}`} />
            )}
          </div>

          <section className="min-h-0 overflow-y-auto border-t border-sep p-4 md:border-l md:border-t-0" aria-label={`Texto de la página ${actual}`}>
            <ErrorMsg error={error} />
            {isLoading && <p className="text-muted">Cargando…</p>}
            {pagina && (
              <>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-semibold">Texto extraído</h3>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${pagina.origen === 'OCR' ? 'bg-warn/10 text-warn' : 'bg-surface-2 text-ink-2'}`}>
                    {pagina.origen === 'OCR' && <ScanText size={12} aria-hidden />}{pagina.origen === 'OCR' ? 'Leído por OCR' : 'Texto del PDF'}
                  </span>
                </div>
                {pagina.origen === 'OCR' && (
                  <p role="note" className="mb-3 rounded-lg bg-warn/10 px-3 py-2 text-[12px] text-warn">{AVISO_OCR}{pagina.confianza != null && <> Confianza media: {Math.round(pagina.confianza)} %.</>}</p>
                )}
                <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-relaxed text-ink-2">{pagina.texto || '(Esta página no tiene texto)'}</pre>
              </>
            )}
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}
