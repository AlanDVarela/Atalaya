import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertCircle, AlertTriangle, BadgeCheck, Ban, CheckCircle2, ClipboardCheck, Loader2, MoreHorizontal, PencilLine, Scale, Stamp, X, ChevronRight, type LucideIcon } from 'lucide-react';

type Variante = 'primary' | 'secondary' | 'plain' | 'danger';
const VARIANTES: Record<Variante, string> = {
  primary: 'bg-primary text-white hover:bg-primary-hover',
  secondary: 'border border-line-strong bg-card text-ink hover:bg-surface-2',
  plain: 'text-accent hover:bg-surface-2',
  danger: 'border border-err text-err hover:bg-err/10',
};

export function Button({ variante = 'primary', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      {...p}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-[14px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${VARIANTES[variante]} ${className}`}
    />
  );
}

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-xl border border-sep bg-card shadow-card ${className}`}>{children}</div>
);

export const LargeTitle = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (
  <div className="mb-6">
    <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">{children}</h1>
    {sub && <div className="mt-1 text-[15px] text-muted">{sub}</div>}
  </div>
);

export const GroupedList = ({ children }: { children: ReactNode }) => (
  <Card className="divide-y divide-sep overflow-hidden">{children}</Card>
);

export function ListRow({ label, value, onClick, chevron }: { label: ReactNode; value?: ReactNode; onClick?: () => void; chevron?: boolean }) {
  const inner = (
    <>
      <span className="text-[15px]">{label}</span>
      <span className="ml-auto flex items-center gap-1 text-[15px] text-muted">
        {value}
        {(chevron ?? !!onClick) && <ChevronRight size={16} aria-hidden />}
      </span>
    </>
  );
  const cls = 'flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left';
  return onClick ? <button onClick={onClick} className={`${cls} transition hover:bg-surface-2`}>{inner}</button> : <div className={cls}>{inner}</div>;
}

export function Segmented<T extends string>({ opciones, valor, onChange }: { opciones: { id: T; label: string }[]; valor: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="inline-flex rounded-lg border border-sep bg-surface-2 p-1">
      {opciones.map((o) => (
        <button
          key={o.id} role="tab" aria-selected={valor === o.id} onClick={() => onChange(o.id)}
          className={`min-h-9 rounded-md px-4 text-[14px] font-medium transition ${valor === o.id ? 'bg-card text-ink shadow-card ring-1 ring-sep' : 'text-muted hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const COLORES: Record<string, string> = {
  BORRADOR: 'border border-dashed border-line-strong bg-surface-2 text-ink-2',
  CAPTURA: 'border border-dashed border-line-strong bg-surface-2 text-ink-2',
  ERROR: 'bg-err/10 text-err', ADVERTENCIA: 'bg-warn/10 text-warn',
  EN_REVISION: 'bg-accent-soft text-accent',
  EN_REVISION_TECNICA: 'bg-accent-soft text-accent', EN_REVISION_JURIDICA: 'bg-accent-soft text-accent',
  PENDIENTE_AUTORIZACION: 'bg-warn/10 text-warn', AUTORIZADO: 'bg-ok/10 text-ok',
  PROCESANDO: 'bg-accent-soft text-accent', LISTO: 'bg-ok/10 text-ok',
  ACTIVO: 'bg-ok/10 text-ok', DESACTIVADO: 'bg-surface-2 text-muted border border-sep',
};
export const ETIQUETA_ESTADO: Record<string, string> = {
  BORRADOR: 'Borrador', CAPTURA: 'En captura', EN_REVISION: 'En revisión', EN_REVISION_TECNICA: 'Revisión técnica',
  EN_REVISION_JURIDICA: 'Revisión jurídica', PENDIENTE_AUTORIZACION: 'Por autorizar', AUTORIZADO: 'Autorizado',
  ERROR: 'Error', ADVERTENCIA: 'Advertencia', ACTIVO: 'Activo', DESACTIVADO: 'Desactivado', PROCESANDO: 'Procesando', LISTO: 'Listo',
};
/** Cada estado tiene su propio ícono: dice qué es de un vistazo, sin depender del color. */
const ICONO_ESTADO: Record<string, LucideIcon> = {
  BORRADOR: PencilLine, CAPTURA: PencilLine,
  EN_REVISION: ClipboardCheck, EN_REVISION_TECNICA: ClipboardCheck, EN_REVISION_JURIDICA: Scale,
  PENDIENTE_AUTORIZACION: Stamp, AUTORIZADO: BadgeCheck,
  PROCESANDO: Loader2, LISTO: CheckCircle2, ERROR: AlertCircle, ADVERTENCIA: AlertTriangle, ACTIVO: CheckCircle2, DESACTIVADO: Ban,
};
/** Ícono + texto + color: el estado nunca se comunica solo con color. */
export const StatusBadge = ({ estado }: { estado: string }) => {
  const Icono = ICONO_ESTADO[estado];
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[11px] font-semibold ring-1 ring-inset ring-current/20 ${COLORES[estado] ?? 'bg-surface-2 text-muted'}`}>
      {Icono ? <Icono size={13} strokeWidth={2.25} className={estado === 'PROCESANDO' ? 'animate-spin' : undefined} aria-hidden /> : <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {ETIQUETA_ESTADO[estado] ?? estado}
    </span>
  );
};

const ETAPAS = ['BORRADOR', 'EN_REVISION_TECNICA', 'EN_REVISION_JURIDICA', 'PENDIENTE_AUTORIZACION', 'AUTORIZADO'] as const;
const ETAPA_CORTA = ['Borrador', 'Revisión técnica', 'Revisión jurídica', 'Por autorizar', 'Autorizado'];
const ETAPA_ICONO: LucideIcon[] = [PencilLine, ClipboardCheck, Scale, Stamp, BadgeCheck];

/** Barra de avance del documento por sus etapas: lo hecho se llena, la etapa actual se resalta y el resto queda vacío. */
export function BarraEstado({ estado, compacta = false }: { estado: string; compacta?: boolean }) {
  const actual = Math.max(0, ETAPAS.indexOf(estado as (typeof ETAPAS)[number]));
  const fin = actual === ETAPAS.length - 1;
  return (
    <div role="progressbar" aria-valuemin={1} aria-valuemax={ETAPAS.length} aria-valuenow={actual + 1} aria-valuetext={`Etapa ${actual + 1} de ${ETAPAS.length}: ${ETAPA_CORTA[actual]}`}>
      <div className="flex gap-1.5">
        {ETAPAS.map((e, i) => (
          <div key={e} className="h-1.5 flex-1 overflow-hidden rounded-sm bg-surface-2 ring-1 ring-inset ring-sep">
            <div className={`h-full rounded-sm transition-all duration-700 ease-out ${fin ? 'bg-ok' : 'bg-primary'} ${i === actual && !fin ? 'opacity-60' : ''}`} style={{ width: i <= actual ? '100%' : '0%' }} />
          </div>
        ))}
      </div>
      <ol className={`mt-2 hidden justify-between gap-1.5 text-[11px] ${compacta ? '' : 'sm:flex'}`}>
        {ETAPAS.map((e, i) => (
          <li key={e} className={`flex flex-1 items-center gap-1 ${i === actual ? 'font-semibold text-ink' : i < actual ? 'text-ink-2' : 'text-muted'}`}>{(() => { const I = ETAPA_ICONO[i]!; return <I size={13} className={i === actual ? (fin ? 'text-ok' : 'text-accent') : undefined} aria-hidden />; })()}{ETAPA_CORTA[i]}</li>
        ))}
      </ol>
      <p className={`mt-2 flex items-center gap-1.5 text-[12px] font-medium text-ink ${compacta ? '' : 'sm:hidden'}`}>{(() => { const I = ETAPA_ICONO[actual]!; return <I size={13} className={fin ? 'text-ok' : 'text-accent'} aria-hidden />; })()}Etapa {actual + 1} de {ETAPAS.length}: {ETAPA_CORTA[actual]}</p>
    </div>
  );
}

export const EmptyState = ({ titulo, texto, accion }: { titulo: string; texto?: string; accion?: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 py-16 text-center">
    <div className="text-[16px] font-semibold">{titulo}</div>
    {texto && <p className="max-w-sm text-[14px] text-muted">{texto}</p>}
    {accion && <div className="mt-3">{accion}</div>}
  </div>
);

const campo = 'min-h-10 w-full rounded-lg border border-line-strong bg-card px-3 text-[14px] outline-none transition placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/25';

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-ink-2">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[12px] text-muted">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-[12px] text-err">{error}</span>}
    </label>
  );
}
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${campo} ${p.className ?? ''}`} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={`${campo} min-h-24 py-2.5 ${p.className ?? ''}`} />;

export function ErrorMsg({ error }: { error: unknown }) {
  if (!error) return null;
  return <p role="alert" className="rounded-lg border border-err/30 bg-err/10 px-4 py-3 text-[14px] text-err">{(error as Error).message}</p>;
}

/** Panel lateral tipo hoja de iOS. Cierra con Escape o tocando el fondo. */
export function Sheet({ abierto, titulo, onClose, children }: { abierto: boolean; titulo: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!abierto) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [abierto, onClose]);
  if (!abierto) return null;
  // Portal al <body>: un ancestro con transform/animación atraparía al panel "fixed".
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="absolute inset-0 bg-[rgba(10,10,14,.4)]" onClick={onClose} />
      <div className="fade-in relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-sep bg-card p-6 text-ink shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-3">
          <h2 className="text-[18px] font-semibold leading-tight tracking-[-0.01em]">{titulo}</h2>
          <button onClick={onClose} aria-label="Cerrar" autoFocus className="grid size-9 shrink-0 place-items-center rounded-sm bg-surface-2 text-muted"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

const FLECHA = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%2371717a' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E\")";
/** Select con flecha propia: la nativa queda pegada al borde y se ve distinta en cada navegador. */
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...p} style={{ backgroundImage: FLECHA, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', ...p.style }} className={`${campo} appearance-none pr-9 ${p.className ?? ''}`} />
);

/** Logotipo: cuadro con glifo + nombre. */
/** Logotipo de Atalaya (derivado de atalaya.png). Es uno solo, para todo. */
export const Logo = () => (
  <span className="flex"><img src="/atalaya-logo.png" alt="Atalaya" className="h-8 w-auto max-w-none object-contain" /></span>
);

/** Diálogo centrado. Foco al abrir, Esc cierra (si `onClose`). */
export function Modal({ abierto, titulo, onClose, children }: { abierto: boolean; titulo: string; onClose?: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!abierto || !onClose) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [abierto, onClose]);
  if (!abierto) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="absolute inset-0 bg-[rgba(10,10,14,.4)]" onClick={onClose} />
      <div className="fade-in relative w-full max-w-[440px] rounded-2xl bg-card p-6 text-ink shadow-2xl">
        <h2 className="mb-4 text-[18px] font-semibold tracking-[-0.01em]">{titulo}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Menú "⋯" con acciones etiquetadas con texto. Cierra con Esc o al hacer clic fuera. */
export function Menu({ etiqueta, acciones }: { etiqueta: string; acciones: { label: string; onClick: () => void; peligro?: boolean; deshabilitada?: string }[] }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setAbierto(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc); };
  }, [abierto]);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setAbierto((a) => !a)} aria-haspopup="menu" aria-expanded={abierto} aria-label={etiqueta}
        className="grid size-10 place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-ink">
        <MoreHorizontal size={18} aria-hidden />
      </button>
      {abierto && (
        <div role="menu" className="fade-in absolute right-0 z-30 mt-1 w-56 overflow-hidden rounded-xl border border-sep bg-card py-1 shadow-card-hover">
          {acciones.map((a) => (
            <button key={a.label} role="menuitem" disabled={!!a.deshabilitada} title={a.deshabilitada}
              onClick={() => { setAbierto(false); a.onClick(); }}
              className={`flex min-h-10 w-full items-center px-3 text-left text-[14px] transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 ${a.peligro ? 'text-err' : ''}`}>
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Tarjeta KPI sobre el hero oscuro. */
export const Kpi = ({ etiqueta, valor, nota }: { etiqueta: string; valor: number | string; nota?: string }) => (
  <div className="cristal rounded-2xl p-4">
    <div className="text-[12px] text-hero-muted">{etiqueta}</div>
    <div className="tabular mt-1 text-[32px] font-semibold leading-none tracking-[-0.02em]">{valor}</div>
    {nota && <div className="mt-2 text-[12px] text-hero-muted">{nota}</div>}
  </div>
);

/** Foto de perfil (la sube el administrador) o, si no hay, la inicial del nombre. */
export function Avatar({ usuario, tamano = 32 }: { usuario: { id: string; nombre: string; fotoV?: string | null }; tamano?: number }) {
  const [falla, setFalla] = useState(false);
  const inicial = (usuario.nombre ?? '?').trim().charAt(0).toUpperCase();
  const px = { width: tamano, height: tamano, fontSize: Math.round(tamano * 0.4) };
  if (usuario.fotoV && !falla) {
    return <img src={`/api/usuarios/${usuario.id}/foto?v=${usuario.fotoV}`} alt="" onError={() => setFalla(true)} style={px} className="shrink-0 rounded-full object-cover" />;
  }
  return <div style={px} className="grid shrink-0 place-items-center rounded-full bg-primary font-semibold text-white" aria-hidden>{inicial}</div>;
}
