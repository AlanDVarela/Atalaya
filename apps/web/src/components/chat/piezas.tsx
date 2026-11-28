import { Bot, Check, Copy } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

export const hora = (iso: string | Date) => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

/** Mensaje de la persona: globo negro a la derecha. */
export const BurbujaUsuario = ({ texto, fecha }: { texto: string; hora?: string; fecha?: string | Date }) => (
  <div title={fecha ? new Date(fecha).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : undefined}
    className="fade-in ml-auto max-w-[80%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[14px] leading-relaxed text-white">{texto}</div>
);

const Avatar = () => <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-primary text-white" aria-hidden><Bot size={14} /></span>;

/** Respuesta del asistente: globo con su avatar, para que se vea claramente que contestó Atalaya. Copiar aparece al pasar el cursor. */
export function BurbujaAsistente({ children, copiable, pie }: { hora?: string; children: ReactNode; copiable?: string; pie?: ReactNode }) {
  const [copiado, setCopiado] = useState(false);
  useEffect(() => { if (!copiado) return; const t = setTimeout(() => setCopiado(false), 1600); return () => clearTimeout(t); }, [copiado]);
  return (
    <div className="fade-in group flex max-w-[94%] gap-2.5">
      <Avatar />
      <div className="min-w-0 flex-1">
        <div className="rounded-2xl rounded-tl-md border border-sep bg-surface-2 px-4 py-3">{children}</div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-0.5">
        {pie}
        {copiable && (
          <button onClick={() => { void navigator.clipboard?.writeText(copiable.replace(/\[F\d+\]/g, '').replace(/ +([.,;])/g, '$1')).then(() => setCopiado(true)); }}
            className="inline-flex items-center gap-1 text-[11px] text-muted opacity-0 transition hover:text-ink focus:opacity-100 group-hover:opacity-100" aria-label="Copiar la respuesta">
            {copiado ? <><Check size={12} aria-hidden />Copiado</> : <><Copy size={12} aria-hidden />Copiar</>}
          </button>
        )}
        </div>
      </div>
    </div>
  );
}

/** «Pensando…» con tres puntos animados. */
export const Escribiendo = (_props: { fases?: string[] }) => (
  <div className="fade-in flex gap-2.5" role="status" aria-label="Pensando">
    <Avatar />
    <div className="flex items-center gap-2.5 rounded-2xl rounded-tl-md border border-sep bg-surface-2 px-4 py-3 text-[13px] text-muted">
      <span className="flex items-center gap-1" aria-hidden>
        {[0, 150, 300].map((d) => <span key={d} className="size-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />)}
      </span>
      Pensando…
    </div>
  </div>
);
