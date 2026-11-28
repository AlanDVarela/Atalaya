import { PLANTILLAS_ESPECIFICACIONES } from '@licitaia/shared';
import { ChevronDown, ChevronUp, Copy, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, Input, Menu } from '../ui';
import type { PasoProps } from './controles';

const nueva = (): any => ({ descripcion: '', cantidad: 1, unidad: 'pieza', montoMaximo: 0, garantia: '', especificaciones: [] });
const mxn = (n: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n);

export function PasoPartidas({ form, set, err, tipo }: PasoProps) {
  const partidas: any[] = form.partidas ?? [];
  const bienes = tipo === 'BIENES';
  const [cerradas, setCerradas] = useState<Record<number, boolean>>({});
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= partidas.length) return;
    const c = [...partidas];
    [c[i], c[j]] = [c[j], c[i]];
    set(['partidas'], c);
  };
  const agregarPlantilla = (id: string) => {
    const t = PLANTILLAS_ESPECIFICACIONES.find((x) => x.id === id)!;
    const nuevaPartida = { ...nueva(), descripcion: t.descripcionPartida, unidad: t.unidad, garantia: t.garantia, especificaciones: t.filas.map((f) => ({ ...f })) };
    // Si lo único que hay es la partida en blanco del arranque, la plantilla la reemplaza en vez de agregarse debajo.
    const soloVacia = partidas.length === 1 && !partidas[0].descripcion?.trim() && !(partidas[0].especificaciones ?? []).length;
    set(['partidas'], soloVacia ? [nuevaPartida] : [...partidas, nuevaPartida]);
  };
  const total = partidas.reduce((s, p) => s + (Number(p.montoMaximo) || 0), 0);
  const piezas = partidas.reduce((s, p) => s + (Number(p.cantidad) || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sep bg-card p-4 shadow-card">
        <div className="tabular text-[13px] text-ink-2">
          <strong className="text-[15px] text-ink">{partidas.length}</strong> {partidas.length === 1 ? 'partida' : 'partidas'} · {piezas.toLocaleString('es-MX')} {piezas === 1 ? 'unidad' : 'unidades'} · monto máximo <strong className="text-ink">{mxn(total)}</strong>
        </div>
        {bienes ? (
          <div className="flex items-center gap-2">
            <Button type="button" variante="secondary" onClick={() => set(['partidas'], [...partidas, nueva()])}><Plus size={14} aria-hidden />Partida en blanco</Button>
            <Menu etiqueta="Agregar partida desde una plantilla" acciones={PLANTILLAS_ESPECIFICACIONES.map((t) => ({ label: `${t.nombre}`, onClick: () => agregarPlantilla(t.id) }))} />
          </div>
        ) : (
          <Button type="button" variante="secondary" onClick={() => set(['partidas'], [...partidas, nueva()])}><Plus size={14} aria-hidden />Agregar partida</Button>
        )}
      </div>
      {bienes && <p className="px-1 text-[12px] text-muted">Tip: el menú «⋯» agrega una partida con la tabla de especificaciones ya armada (equipo de cómputo o vehículos). Solo completas los valores.</p>}
      {err('partidas') && <p role="alert" className="text-[13px] text-err">{err('partidas')}</p>}

      {partidas.map((p, i) => {
        const cerrada = !!cerradas[i];
        const specs: any[] = p.especificaciones ?? [];
        const plantilla = PLANTILLAS_ESPECIFICACIONES.find((t) => t.nombre && p.descripcion === t.descripcionPartida && !t.validada);
        return (
          <article key={i} className="rounded-xl border border-sep bg-card shadow-card">
            <header className="flex items-center gap-3 px-5 py-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-[12px] font-semibold text-white" aria-hidden>{i + 1}</span>
              <button type="button" onClick={() => setCerradas((c) => ({ ...c, [i]: !c[i] }))} aria-expanded={!cerrada} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[15px] font-semibold">{p.descripcion || `Partida ${i + 1}`}</span>
                <span className="tabular block truncate text-[12px] text-muted">{p.cantidad || 0} {p.unidad}{bienes && ` · ${specs.length} especificaciones`}{plantilla && ' · plantilla por validar'}</span>
              </button>
              <div className="flex items-center">
                <button type="button" aria-label={`Subir partida ${i + 1}`} disabled={i === 0} onClick={() => mover(i, -1)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 disabled:opacity-30"><ChevronUp size={16} aria-hidden /></button>
                <button type="button" aria-label={`Bajar partida ${i + 1}`} disabled={i === partidas.length - 1} onClick={() => mover(i, 1)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 disabled:opacity-30"><ChevronDown size={16} aria-hidden /></button>
                <button type="button" aria-label={`Duplicar partida ${i + 1}`} onClick={() => set(['partidas'], [...partidas.slice(0, i + 1), structuredClone(p), ...partidas.slice(i + 1)])} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2"><Copy size={16} aria-hidden /></button>
                {partidas.length > 1 && <button type="button" aria-label={`Quitar partida ${i + 1}`} onClick={() => set(['partidas'], partidas.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-err"><Trash2 size={16} aria-hidden /></button>}
              </div>
            </header>

            {!cerrada && (
              <div className="space-y-4 border-t border-sep px-5 py-4">
                <Field label={bienes ? 'Bien o tipo de equipo' : 'Descripción del servicio'} error={err(`partidas.${i}.descripcion`)}><Input value={p.descripcion} onChange={(e) => set(['partidas', i, 'descripcion'], e.target.value)} /></Field>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Cantidad" error={err(`partidas.${i}.cantidad`)}><Input type="number" min="0" inputMode="decimal" value={p.cantidad} onChange={(e) => set(['partidas', i, 'cantidad'], e.target.value)} /></Field>
                  <Field label="Unidad" error={err(`partidas.${i}.unidad`)}><Input value={p.unidad} onChange={(e) => set(['partidas', i, 'unidad'], e.target.value)} /></Field>
                  <Field label="Monto máximo (MXN)" error={err(`partidas.${i}.montoMaximo`)}><Input type="number" min="0" inputMode="decimal" value={p.montoMaximo} onChange={(e) => set(['partidas', i, 'montoMaximo'], e.target.value)} /></Field>
                </div>

                {bienes && (
                  <>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <h3 className="text-[13px] font-semibold">Especificaciones técnicas</h3>
                        {specs.length === 0 && <span className="text-[12px] text-warn">Agrega al menos una para completar el anexo</span>}
                      </div>
                      {specs.length > 0 && (
                        <div className="overflow-x-auto rounded-lg border border-sep">
                          <table className="w-full min-w-[560px] text-[14px]">
                            <caption className="sr-only">Especificaciones de la partida {i + 1}</caption>
                            <thead className="bg-surface-2 text-left text-[12px] text-muted"><tr><th scope="col" className="w-[32%] px-3 py-2">Concepto</th><th scope="col" className="px-3 py-2">Requisito</th><th scope="col" className="w-24 px-3 py-2">Obligatorio</th><th scope="col" className="w-10 px-1 py-2"><span className="sr-only">Quitar</span></th></tr></thead>
                            <tbody>
                              {specs.map((e, k) => (
                                <tr key={k} className="border-t border-sep align-top">
                                  <td className="p-1.5"><Input aria-label={`Concepto ${k + 1}`} aria-invalid={!!err(`partidas.${i}.especificaciones.${k}.concepto`)} value={e.concepto} onChange={(ev) => set(['partidas', i, 'especificaciones', k, 'concepto'], ev.target.value)} />
                                    {err(`partidas.${i}.especificaciones.${k}.concepto`) && <span role="alert" className="block px-1 pt-0.5 text-[11px] text-err">{err(`partidas.${i}.especificaciones.${k}.concepto`)}</span>}</td>
                                  <td className="p-1.5"><Input aria-label={`Requisito ${k + 1}`} aria-invalid={!!err(`partidas.${i}.especificaciones.${k}.requisito`)} placeholder="Valor o característica" value={e.requisito} onChange={(ev) => set(['partidas', i, 'especificaciones', k, 'requisito'], ev.target.value)} />
                                    {err(`partidas.${i}.especificaciones.${k}.requisito`) && <span role="alert" className="block px-1 pt-0.5 text-[11px] text-err">{err(`partidas.${i}.especificaciones.${k}.requisito`)}</span>}</td>
                                  <td className="px-3 py-3 text-center"><input type="checkbox" aria-label={`Obligatorio ${k + 1}`} className="size-4 accent-primary" checked={e.obligatorio !== false} onChange={(ev) => set(['partidas', i, 'especificaciones', k, 'obligatorio'], ev.target.checked)} /></td>
                                  <td className="px-1 py-2.5"><button type="button" aria-label={`Quitar especificación ${k + 1}`} onClick={() => set(['partidas', i, 'especificaciones'], specs.filter((_, j) => j !== k))} className="grid size-8 place-items-center rounded-md text-muted hover:text-err"><Trash2 size={14} aria-hidden /></button></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      <Button type="button" variante="secondary" className="mt-2" onClick={() => set(['partidas', i, 'especificaciones'], [...specs, { concepto: '', requisito: '', obligatorio: true }])}><Plus size={14} aria-hidden />Agregar especificación</Button>
                    </div>
                    <Field label="Garantía" hint="Ejemplo: tres años en sitio, con carta del fabricante." error={err(`partidas.${i}.garantia`)}><Input value={p.garantia ?? ''} onChange={(e) => set(['partidas', i, 'garantia'], e.target.value)} /></Field>
                  </>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
