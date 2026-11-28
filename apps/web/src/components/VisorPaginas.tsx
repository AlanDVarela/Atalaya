import { useQuery } from '@tanstack/react-query';
import { ExternalLink, ScanText } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { api, type ArchivoResumen, type PaginaTexto } from '../lib/api';
import { ErrorMsg, Sheet } from './ui';

export const AVISO_OCR = 'Texto leído por OCR: puede tener errores. Verifica contra el original.';

/** Texto extraído de un PDF, página por página, con la marca NATIVO / OCR. Abre en `pagina` si se indica. */
export function VisorPaginas({ archivoId, pagina, nombre, onClose }: { archivoId: string | null; pagina?: number; nombre?: string; onClose: () => void }) {
  const { data, error, isLoading } = useQuery({
    queryKey: ['paginas', archivoId],
    queryFn: () => api<{ archivo: ArchivoResumen; paginas: PaginaTexto[] }>(`/archivos/${archivoId}/paginas`),
    enabled: !!archivoId,
  });
  const refs = useRef<Record<number, HTMLElement | null>>({});
  useEffect(() => {
    if (data && pagina) refs.current[pagina]?.scrollIntoView({ block: 'start' });
  }, [data, pagina]);

  return (
    <Sheet abierto={!!archivoId} titulo={nombre ?? data?.archivo.nombre ?? 'Documento'} onClose={onClose}>
      <ErrorMsg error={error} />
      {isLoading && <p className="text-muted">Cargando…</p>}
      {data && (
        <div className="space-y-4">
          <p className="text-[12px] text-muted">
            {data.archivo.totalPaginas} páginas · {data.archivo.paginasNativas ?? 0} con texto · {data.archivo.paginasOcr ?? 0} leídas por OCR
          </p>
          {data.paginas.map((p) => (
            <section key={p.pagina} ref={(el) => { refs.current[p.pagina] = el; }}
              className={`rounded-xl border p-4 ${p.pagina === pagina ? 'border-accent ring-2 ring-accent/20' : 'border-sep'}`}>
              <header className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-semibold">Página {p.pagina}</h3>
                <span className="flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${p.origen === 'OCR' ? 'bg-warn/10 text-warn' : 'bg-surface-2 text-ink-2'}`}>
                    {p.origen === 'OCR' && <ScanText size={12} aria-hidden />}{p.origen === 'OCR' ? 'OCR' : 'Texto'}
                  </span>
                  <a href={`/api/archivos/${archivoId}/descargar#page=${p.pagina}`} target="_blank" rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] text-accent hover:underline" aria-label={`Abrir el original en la página ${p.pagina}`}>
                    Original <ExternalLink size={12} aria-hidden />
                  </a>
                </span>
              </header>
              {p.origen === 'OCR' && (
                <p role="note" className="mb-2 rounded-lg bg-warn/10 px-3 py-2 text-[12px] text-warn">
                  {AVISO_OCR}{p.confianza != null && <> Confianza media: {Math.round(p.confianza)} %.</>}
                </p>
              )}
              <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-relaxed text-ink-2">{p.texto || '(Página sin texto)'}</pre>
            </section>
          ))}
        </div>
      )}
    </Sheet>
  );
}
