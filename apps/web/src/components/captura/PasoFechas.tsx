import { ETIQUETA_FECHA } from '@licitaia/shared';
import { AlertTriangle } from 'lucide-react';
import { Field, Input } from '../ui';
import { Seccion, type PasoProps } from './controles';

const ORDEN = ['publicacion', 'aclaraciones', 'apertura', 'fallo'] as const;
const TITULO: Record<(typeof ORDEN)[number], string> = {
  publicacion: 'Publicación de la convocatoria', aclaraciones: 'Junta de aclaraciones', apertura: 'Presentación y apertura de propuestas', fallo: 'Fallo',
};
const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const diaSemana = (f: string) => SEMANA[new Date(`${f}T12:00:00`).getDay()];

export function PasoFechas({ form, set, err }: PasoProps) {
  const f = form.fechas ?? {};
  // Aviso en vivo (no bloquea): el orden también lo revisa la regla REQ-005.
  const desordenadas = ORDEN.filter((k, i) => i > 0 && f[k] && f[ORDEN[i - 1]!] && f[k] <= f[ORDEN[i - 1]!]);
  return (
    <Seccion titulo="Calendario del procedimiento" descripcion="Las fechas, en orden. Debe haber tiempo entre una y otra.">
      {desordenadas.length > 0 && (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-warn/10 px-3 py-2 text-[13px] text-warn">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
          <span>{desordenadas.map((k) => `${TITULO[k]} debe ser posterior a ${ETIQUETA_FECHA[ORDEN[ORDEN.indexOf(k) - 1]!]}.`).join(' ')} Puedes guardar, pero se marcará como alerta.</span>
        </p>
      )}
      <ol className="space-y-4">
        {ORDEN.map((k, i) => {
          const previa = i > 0 ? f[ORDEN[i - 1]!] : undefined;
          return (
            <li key={k} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <Field label={`${i + 1}. ${TITULO[k]}`} error={err(`fechas.${k}`)}>
                <Input type="date" value={f[k] ?? ''} min={previa || undefined} onChange={(e) => set(['fechas', k], e.target.value)} />
              </Field>
              <p className="tabular pb-2.5 text-[12px] text-muted">
                {f[k] ? <>{diaSemana(f[k])}{previa && f[k] > previa ? ` · ${dias(previa, f[k])} días después de ${ETIQUETA_FECHA[ORDEN[i - 1]!]}` : ''}</> : 'Sin fecha'}
              </p>
            </li>
          );
        })}
      </ol>
    </Seccion>
  );
}
