import { Bot, Check, Copy } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

export const hora = (iso: string | Date) => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

export const AvatarAtalaya = () => (
  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary text-white" aria-hidden><Bot size={16} /></span>
);

/** Mensaje de la persona: a la derecha, con su hora. */
export const BurbujaUsuario = ({ texto, hora: h }: { texto: string; hora?: string }) => (
  <div className="fade-in ml-auto flex max-w-[82%] flex-col items-end gap-1">
    <div className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[14px] leading-relaxed text-white">{texto}</div>
    {h && <span className="px-1 text-[11px] text-muted">{h}</span>}
  </div>
);

/** Mensaje del asistente: avatar, nombre, hora, contenido formateado y barra de acciones. */
export function BurbujaAsistente({ hora: h, children, copiable, pie }: { hora?: string; children: ReactNode; copiable?: string; pie?: ReactNode }) {
  const [copiado, setCopiado] = useState(false);
  useEffect(() => { if (!copiado) return; const t = setTimeout(() => setCopiado(false), 1800); return () => clearTimeout(t); }, [copiado]);
  return (
    <div className="fade-in group flex max-w-[94%] gap-2.5">
      <AvatarAtalaya />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2 px-0.5 text-[12px]"><span className="font-semibold text-ink">Atalaya</span>{h && <span className="text-muted">{h}</span>}</div>
        <div className="rounded-2xl rounded-tl-md border border-sep bg-surface-2 px-4 py-3">{children}</div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 px-0.5">
          {copiable && (
            <button onClick={() => { void navigator.clipboard?.writeText(copiable.replace(/\[F\d+\]/g, '').replace(/ +\./g, '.')).then(() => setCopiado(true)); }}
              className="inline-flex items-center gap-1 text-[11px] text-muted transition hover:text-ink" aria-label="Copiar la respuesta">
              {copiado ? <><Check size={12} aria-hidden />Copiado</> : <><Copy size={12} aria-hidden />Copiar</>}
            </button>
          )}
          {pie}
        </div>
      </div>
    </div>
  );
}

/** «Escribiendo…»: tres puntos animados y la fase en la que va. */
export function Escribiendo({ fases }: { fases: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    const t = setInterval(() => setI((x) => Math.min(x + 1, fases.length - 1)), 2200);
    return () => clearInterval(t);
  }, [fases]);
  return (
    <div className="fade-in flex gap-2.5" role="status" aria-label={fases[i]}>
      <AvatarAtalaya />
      <div className="flex items-center gap-3 rounded-2xl rounded-tl-md border border-sep bg-surface-2 px-4 py-3">
        <span className="flex items-center gap-1" aria-hidden>
          {[0, 150, 300].map((d) => <span key={d} className="size-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />)}
        </span>
        <span className="text-[13px] text-muted">{fases[i]}</span>
      </div>
    </div>
  );
}
