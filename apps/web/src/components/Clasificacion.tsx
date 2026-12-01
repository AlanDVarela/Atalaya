import { CLASIFICACIONES, CLASIFICACION_ETIQUETA, type Clasificacion } from '@licitaia/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { EyeOff, Globe, Lock, ShieldAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ErrorMsg } from './ui';

const ESTILO: Record<Clasificacion, string> = {
  PUBLICA: 'bg-ok/10 text-ok',
  RESERVADA: 'bg-warn/10 text-warn',
  CONFIDENCIAL: 'bg-err text-white',
};

/** Indicador de la clasificación de la información: texto + color (el color nunca va solo). */
const ICONO: Record<Clasificacion, LucideIcon> = { PUBLICA: Globe, RESERVADA: EyeOff, CONFIDENCIAL: Lock };
export function ClasificacionBadge({ valor }: { valor?: string }) {
  const c = (valor ?? 'RESERVADA') as Clasificacion;
  const Icono = ICONO[c] ?? EyeOff;
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[11px] font-semibold ring-1 ring-inset ring-current/20 ${ESTILO[c] ?? ESTILO.RESERVADA}`}>
      <Icono size={13} strokeWidth={2.25} aria-hidden />{CLASIFICACION_ETIQUETA[c] ?? c}
    </span>
  );
}

/** Quien captura la solicitud puede cambiar su clasificación; cada cambio queda en la bitácora. */
export function SelectorClasificacion({ procedimientoId, valor }: { procedimientoId: string; valor: string }) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (clasificacion: string) => api(`/procedimientos/${procedimientoId}/clasificacion`, { method: 'PATCH', body: { clasificacion } }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['procedimiento', procedimientoId] }); void qc.invalidateQueries({ queryKey: ['procedimientos'] }); },
  });
  return (
    <div>
      <label className="flex items-center gap-2 text-[13px] text-muted">
        Clasificación
        <select value={valor} disabled={m.isPending} onChange={(e) => m.mutate(e.target.value)} className="min-h-9 rounded-lg border border-line-strong bg-card px-2 text-[13px] text-ink">
          {CLASIFICACIONES.map((c) => <option key={c} value={c}>{CLASIFICACION_ETIQUETA[c]}</option>)}
        </select>
      </label>
      <ErrorMsg error={m.error} />
    </div>
  );
}

const svgMarca = (texto: string) => {
  const t = texto.replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="200"><text x="20" y="110" transform="rotate(-24 180 100)" font-family="sans-serif" font-size="14" fill="rgba(120,0,0,0.16)">${t}</text></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
};

/**
 * Información CONFIDENCIAL: aviso permanente, marca de agua de fondo con el correo y la hora de quien consulta, sin copiar ni menú contextual,
 * y no se imprime desde esta pantalla. Es un disuasivo (no impide una captura de pantalla); la bitácora es el control real.
 */
export function Proteccion({ clasificacion, children }: { clasificacion?: string; children: ReactNode }) {
  const { usuario } = useAuth();
  if (clasificacion !== 'CONFIDENCIAL') return <>{children}</>;
  const marca = `${usuario?.email ?? ''}  ${new Date().toLocaleString('es-MX')}  CONFIDENCIAL`;
  const bloquear = (e: { preventDefault: () => void }) => e.preventDefault();
  return (
    <div className="confidencial" onContextMenu={bloquear} onCopy={bloquear} onCut={bloquear} onDragStart={bloquear}>
      <p role="note" className="relative z-10 mb-4 flex items-start gap-2 rounded-lg border border-err/40 bg-white px-4 py-3 text-[13px] font-medium text-err">
        <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
        Información confidencial. Tu consulta queda registrada a tu nombre. No la copies, imprimas ni compartas fuera de los canales oficiales.
      </p>
      {/* La marca de agua va al fondo: el contenido (tarjetas blancas) queda por encima y se lee con claridad. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0" style={{ backgroundImage: svgMarca(marca), backgroundRepeat: 'repeat' }} />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
