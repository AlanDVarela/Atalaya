import { Package, Plus, Trash2, Wrench } from 'lucide-react';
import { Button, Field, Input, Textarea } from '../ui';
import { Grupo, OpcionCard, Seccion, type PasoProps } from './controles';

export function PasoGenerales({ form, set, err }: PasoProps) {
  const g = form.generales ?? {};
  const sv = g.servicio ?? {};
  const servicios = g.tipoContratacion === 'SERVICIOS';
  const cuenta = (t: string | undefined, min: number) => <span className={`text-[11px] ${(t?.length ?? 0) >= min ? 'text-muted' : 'text-warn'}`}>{t?.length ?? 0} / mín. {min}</span>;

  return (
    <div className="space-y-5">
      <Seccion titulo="¿Qué vas a contratar?" descripcion="Define el formato del anexo técnico: bienes con tabla de especificaciones, o servicios con memorándum.">
        <Grupo etiqueta="Tipo de contratación">
          <OpcionCard titulo="Bienes" texto="Equipos, materiales o insumos. Se capturan partidas con especificaciones y garantía." icono={<Package size={18} aria-hidden />}
            activa={g.tipoContratacion !== 'SERVICIOS'} onClick={() => set(['generales', 'tipoContratacion'], 'BIENES')} />
          <OpcionCard titulo="Servicios" texto="Servicios profesionales u operativos. Se captura el memorándum y la experiencia requerida." icono={<Wrench size={18} aria-hidden />}
            activa={servicios} onClick={() => set(['generales', 'tipoContratacion'], 'SERVICIOS')} />
        </Grupo>
        <Field label="Objeto de la contratación" error={err('generales.objeto')} hint="Una frase clara de lo que se adquiere. Ejemplo: Adquisición de equipo de cómputo para las oficinas del DIF.">
          <Textarea value={g.objeto ?? ''} onChange={(e) => set(['generales', 'objeto'], e.target.value)} />
          <span className="mt-1 block text-right">{cuenta(g.objeto, 10)}</span>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Área requirente" error={err('generales.areaRequirente')}><Input value={g.areaRequirente ?? ''} onChange={(e) => set(['generales', 'areaRequirente'], e.target.value)} /></Field>
        </div>
        <Field label="Justificación" error={err('generales.justificacion')} hint="Por qué se requiere. Esto aparece en el anexo técnico.">
          <Textarea className="min-h-20" value={g.justificacion ?? ''} onChange={(e) => set(['generales', 'justificacion'], e.target.value)} />
        </Field>
      </Seccion>

      <Seccion titulo="Condiciones del contrato" descripcion="Se imprimen en el Anexo 1 (tipo de contrato, adjudicación y método de evaluación).">
        <Grupo etiqueta="Tipo de contrato">
          <OpcionCard titulo="Cerrado" texto="Cantidades y montos definidos desde el inicio." activa={(g.contrato?.tipo ?? 'CERRADO') === 'CERRADO'} onClick={() => set(['generales', 'contrato', 'tipo'], 'CERRADO')} />
          <OpcionCard titulo="Abierto" texto="Con mínimos y máximos; se ejerce según la necesidad." activa={g.contrato?.tipo === 'ABIERTO'} onClick={() => set(['generales', 'contrato', 'tipo'], 'ABIERTO')} />
        </Grupo>
        <Grupo etiqueta="Adjudicación">
          <OpcionCard titulo="Por partida" texto="Cada partida puede asignarse a un proveedor distinto." activa={(g.contrato?.adjudicacion ?? 'POR_PARTIDA') === 'POR_PARTIDA'} onClick={() => set(['generales', 'contrato', 'adjudicacion'], 'POR_PARTIDA')} />
          <OpcionCard titulo="A un solo proveedor" texto="Todo el procedimiento se adjudica a un único licitante." activa={g.contrato?.adjudicacion === 'UN_SOLO_PROVEEDOR'} onClick={() => set(['generales', 'contrato', 'adjudicacion'], 'UN_SOLO_PROVEEDOR')} />
        </Grupo>
        <div className="rounded-lg bg-surface-2 p-3 text-[13px] text-ink-2">
          <strong>Método de evaluación: binario.</strong> La proposición es solvente solo si cumple todos los requisitos obligatorios. (Fundamento por verificar con Derecho.)
        </div>
      </Seccion>

      {servicios && (
        <Seccion titulo="Memorándum del servicio" descripcion="Las especificaciones que se imprimen en el memorándum del Anexo 1.">
          <Field label="Objetivo del servicio" error={err('generales.servicio.objetivo')}>
            <Textarea className="min-h-20" value={sv.objetivo ?? ''} onChange={(e) => set(['generales', 'servicio', 'objetivo'], e.target.value)} />
            <span className="mt-1 block text-right">{cuenta(sv.objetivo, 10)}</span>
          </Field>
          <div>
            <div className="mb-1.5 text-[12px] font-medium text-ink-2">Módulos o entregables</div>
            <div className="space-y-2">
              {(sv.modulos ?? []).map((m: any, i: number) => (
                <div key={i} className="grid gap-2 rounded-lg border border-sep p-3 sm:grid-cols-[1fr_2fr_auto]">
                  <Field label={`Módulo ${i + 1}`} error={err(`generales.servicio.modulos.${i}.nombre`)}><Input value={m.nombre} onChange={(e) => set(['generales', 'servicio', 'modulos', i, 'nombre'], e.target.value)} /></Field>
                  <Field label="Descripción" error={err(`generales.servicio.modulos.${i}.descripcion`)}><Input value={m.descripcion} onChange={(e) => set(['generales', 'servicio', 'modulos', i, 'descripcion'], e.target.value)} /></Field>
                  <button type="button" aria-label={`Quitar módulo ${i + 1}`} className="mt-6 grid size-10 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-err"
                    onClick={() => set(['generales', 'servicio', 'modulos'], sv.modulos.filter((_: unknown, j: number) => j !== i))}><Trash2 size={16} aria-hidden /></button>
                </div>
              ))}
            </div>
            <Button type="button" variante="secondary" className="mt-2" onClick={() => set(['generales', 'servicio', 'modulos'], [...(sv.modulos ?? []), { nombre: '', descripcion: '' }])}><Plus size={14} aria-hidden />Agregar módulo</Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Forma de entrega" error={err('generales.servicio.formaEntrega')} hint="Ejemplo: mensual, con informe de resultados."><Input value={sv.formaEntrega ?? ''} onChange={(e) => set(['generales', 'servicio', 'formaEntrega'], e.target.value)} /></Field>
            <Field label="Lugar de entrega" error={err('generales.servicio.lugarEntrega')}><Input value={sv.lugarEntrega ?? ''} onChange={(e) => set(['generales', 'servicio', 'lugarEntrega'], e.target.value)} /></Field>
            <Field label="Fecha final del contrato" error={err('generales.servicio.fechaFin')}><Input type="date" value={sv.fechaFin ?? ''} onChange={(e) => set(['generales', 'servicio', 'fechaFin'], e.target.value)} /></Field>
          </div>
        </Seccion>
      )}
    </div>
  );
}
