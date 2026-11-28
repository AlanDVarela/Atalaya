import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

/** Tarjeta seleccionable (como un radio): borde oscuro + palomita cuando está activa. */
export function OpcionCard({ titulo, texto, activa, onClick, icono, deshabilitada }: { titulo: string; texto?: string; activa: boolean; onClick: () => void; icono?: ReactNode; deshabilitada?: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={activa} disabled={deshabilitada} onClick={onClick}
      className={`relative flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition disabled:opacity-50 ${activa ? 'border-primary ring-1 ring-primary' : 'border-sep hover:border-line-strong'}`}>
      {icono && <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-2">{icono}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold">{titulo}</span>
        {texto && <span className="mt-0.5 block text-[12px] leading-snug text-muted">{texto}</span>}
      </span>
      {activa && <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-white" aria-hidden><Check size={12} strokeWidth={3} /></span>}
    </button>
  );
}

export function Seccion({ titulo, descripcion, children, derecha }: { titulo: string; descripcion?: string; children: ReactNode; derecha?: ReactNode }) {
  return (
    <section className="rounded-xl border border-sep bg-card p-5 shadow-card">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em]">{titulo}</h2>
          {descripcion && <p className="mt-0.5 text-[13px] text-muted">{descripcion}</p>}
        </div>
        {derecha && <div className="shrink-0">{derecha}</div>}
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export const Grupo = ({ etiqueta, children, error }: { etiqueta: string; children: ReactNode; error?: string }) => (
  <fieldset>
    <legend className="mb-1.5 text-[12px] font-medium text-ink-2">{etiqueta}</legend>
    <div role="radiogroup" aria-label={etiqueta} className="grid gap-3 sm:grid-cols-2">{children}</div>
    {error && <p role="alert" className="mt-1 text-[12px] text-err">{error}</p>}
  </fieldset>
);

/** Tipos compartidos por los pasos. `form` es el objeto del paso (mismo formato que el esquema Zod). */
export interface PasoProps {
  form: any;
  set: (path: (string | number)[], valor: unknown) => void;
  err: (k: string) => string | undefined;
  /** BIENES o SERVICIOS (lo que se eligió en el primer paso). */
  tipo: 'BIENES' | 'SERVICIOS';
  /** Datos ya guardados del procedimiento (otros pasos). */
  datos: Record<string, any>;
}
