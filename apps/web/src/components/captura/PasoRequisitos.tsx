import { CATEGORIAS_REQUISITO, EXPERIENCIA_SUGERIDA, OBLIGACIONES_SUGERIDAS } from '@licitaia/shared';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, Input, Select, Textarea } from '../ui';
import { Seccion, type PasoProps } from './controles';

const CAT: Record<string, string> = { TECNICO: 'Técnicos', ADMINISTRATIVO: 'Administrativos', LEGAL: 'Legales' };
const CAT1: Record<string, string> = { TECNICO: 'Técnico', ADMINISTRATIVO: 'Administrativo', LEGAL: 'Legal' };
const blanco = (categoria = 'TECNICO') => ({ categoria, descripcion: '', obligatorio: true, criterioEvaluacion: '' });

export function PasoRequisitos({ form, set, err, tipo, datos }: PasoProps) {
  const reqs: any[] = form.requisitos ?? [];
  const obligaciones: string[] = form.obligaciones ?? [];
  const experiencia: any[] = form.experiencia ?? [];
  const [filtro, setFiltro] = useState<string>('TODOS');
  const bienes = tipo === 'BIENES';

  // Requisitos técnicos a partir de las especificaciones obligatorias que ya se capturaron en «Partidas».
  const desdeEspecificaciones = () => {
    const nuevos: any[] = [];
    (datos.partidas ?? []).forEach((p: any, i: number) =>
      (p.especificaciones ?? []).filter((e: any) => e.obligatorio !== false && e.requisito?.trim()).forEach((e: any) => {
        const descripcion = `Partida ${i + 1} · ${e.concepto}: ${e.requisito}`;
        if (!reqs.some((r) => r.descripcion === descripcion) && !nuevos.some((r) => r.descripcion === descripcion)) {
          nuevos.push({ categoria: 'TECNICO', descripcion, obligatorio: true, criterioEvaluacion: 'Ficha técnica del fabricante' });
        }
      }),
    );
    const base = reqs.filter((r) => r.descripcion?.trim() || r.criterioEvaluacion?.trim()); // quita la fila vacía de arranque
    set(['requisitos'], [...base, ...nuevos]);
    return nuevos.length;
  };
  const [aviso, setAviso] = useState<string | null>(null);
  const hayEspecificaciones = (datos.partidas ?? []).some((p: any) => (p.especificaciones ?? []).some((e: any) => e.requisito?.trim()));

  const visibles = reqs.map((r, i) => ({ r, i })).filter(({ r }) => filtro === 'TODOS' || r.categoria === filtro);
  const cuenta = (c: string) => reqs.filter((r) => r.categoria === c).length;

  return (
    <div className="space-y-5">
      <Seccion titulo="Requisitos de las proposiciones" descripcion="Lo que debe cumplir cada licitante y cómo se verificará. Con esto se arma la matriz de evaluación."
        derecha={bienes && hayEspecificaciones ? (
          <Button type="button" variante="secondary" className="whitespace-nowrap" onClick={() => { const n = desdeEspecificaciones(); setAviso(n ? `Se agregaron ${n} requisitos técnicos desde las especificaciones.` : 'Ya están todos los requisitos de las especificaciones obligatorias.'); }}>
            <Sparkles size={14} aria-hidden />Generar desde especificaciones
          </Button>
        ) : undefined}>
        {aviso && <p role="status" className="rounded-lg bg-accent-soft px-3 py-2 text-[13px] text-accent">{aviso}</p>}
        <div role="tablist" aria-label="Categoría" className="flex flex-wrap gap-1.5">
          {['TODOS', ...CATEGORIAS_REQUISITO].map((c) => (
            <button key={c} role="tab" aria-selected={filtro === c} type="button" onClick={() => setFiltro(c)}
              className={`rounded-full border px-3 py-1 text-[12px] font-medium transition ${filtro === c ? 'border-primary bg-primary text-white' : 'border-line-strong bg-card text-ink-2 hover:bg-surface-2'}`}>
              {c === 'TODOS' ? `Todos (${reqs.length})` : `${CAT[c]} (${cuenta(c)})`}
            </button>
          ))}
        </div>
        {err('requisitos') && <p role="alert" className="text-[13px] text-err">{err('requisitos')}</p>}

        <div className="space-y-3">
          {visibles.length === 0 && <p className="rounded-lg bg-surface-2 p-4 text-center text-[13px] text-muted">No hay requisitos en esta categoría.</p>}
          {visibles.map(({ r, i }) => (
            <div key={i} className="rounded-xl border border-sep p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="tabular text-[12px] font-semibold text-muted">#{i + 1}</span>
                <Select aria-label={`Categoría del requisito ${i + 1}`} className="!min-h-8 !w-40 !py-0 text-[13px]" value={r.categoria} onChange={(e) => set(['requisitos', i, 'categoria'], e.target.value)}>
                  {CATEGORIAS_REQUISITO.map((c) => <option key={c} value={c}>{CAT1[c]}</option>)}
                </Select>
                <label className="ml-auto flex items-center gap-2 text-[13px]"><input type="checkbox" className="size-4 accent-primary" checked={r.obligatorio} onChange={(e) => set(['requisitos', i, 'obligatorio'], e.target.checked)} />Obligatorio</label>
                <button type="button" aria-label={`Quitar requisito ${i + 1}`} onClick={() => set(['requisitos'], reqs.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-err"><Trash2 size={16} aria-hidden /></button>
              </div>
              <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                <Field label="Descripción" error={err(`requisitos.${i}.descripcion`)}><Textarea className="min-h-16" value={r.descripcion} onChange={(e) => set(['requisitos', i, 'descripcion'], e.target.value)} /></Field>
                <Field label="Criterio de evaluación" hint={r.obligatorio ? 'Cómo se verificará.' : undefined}><Input value={r.criterioEvaluacion} onChange={(e) => set(['requisitos', i, 'criterioEvaluacion'], e.target.value)} /></Field>
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIAS_REQUISITO.map((c) => <Button key={c} type="button" variante="secondary" onClick={() => { set(['requisitos'], [...reqs, blanco(c)]); setFiltro('TODOS'); }}><Plus size={14} aria-hidden />{CAT1[c]}</Button>)}
        </div>
      </Seccion>

      {bienes && (
        <Seccion titulo="Obligaciones de los participantes" descripcion="Documentos y compromisos que cada participante debe cumplir (cartas, fichas técnicas, certificados).">
          <div className="space-y-2">
            {obligaciones.map((o, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="tabular mt-2.5 w-5 shrink-0 text-right text-[12px] text-muted">{i + 1}.</span>
                <div className="flex-1"><Input aria-label={`Obligación ${i + 1}`} value={o} onChange={(e) => set(['obligaciones', i], e.target.value)} />{err(`obligaciones.${i}`) && <span role="alert" className="text-[11px] text-err">{err(`obligaciones.${i}`)}</span>}</div>
                <button type="button" aria-label={`Quitar obligación ${i + 1}`} onClick={() => set(['obligaciones'], obligaciones.filter((_, j) => j !== i))} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-err"><Trash2 size={16} aria-hidden /></button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variante="secondary" onClick={() => set(['obligaciones'], [...obligaciones, ''])}><Plus size={14} aria-hidden />Agregar obligación</Button>
            <Button type="button" variante="plain" onClick={() => set(['obligaciones'], [...obligaciones, ...OBLIGACIONES_SUGERIDAS.filter((s) => !obligaciones.includes(s))])}><Sparkles size={14} aria-hidden />Agregar las sugeridas</Button>
          </div>
        </Seccion>
      )}

      {!bienes && (
        <Seccion titulo="Requisitos de experiencia del licitante" descripcion="Cada requisito con los documentos que lo acreditan y su justificación.">
          <div className="space-y-3">
            {experiencia.map((x, i) => (
              <div key={i} className="rounded-xl border border-sep p-4">
                <div className="mb-2 flex items-center justify-between"><span className="tabular text-[12px] font-semibold text-muted">#{i + 1}</span>
                  <button type="button" aria-label={`Quitar requisito de experiencia ${i + 1}`} onClick={() => set(['experiencia'], experiencia.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-err"><Trash2 size={16} aria-hidden /></button></div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Requisito" error={err(`experiencia.${i}.requisito`)}><Textarea className="min-h-16" value={x.requisito} onChange={(e) => set(['experiencia', i, 'requisito'], e.target.value)} /></Field>
                  <Field label="Documentos que lo acreditan" error={err(`experiencia.${i}.documentos`)}><Textarea className="min-h-16" value={x.documentos} onChange={(e) => set(['experiencia', i, 'documentos'], e.target.value)} /></Field>
                  <Field label="Justificación" error={err(`experiencia.${i}.justificacion`)}><Textarea className="min-h-16" value={x.justificacion} onChange={(e) => set(['experiencia', i, 'justificacion'], e.target.value)} /></Field>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variante="secondary" onClick={() => set(['experiencia'], [...experiencia, { requisito: '', documentos: '', justificacion: '' }])}><Plus size={14} aria-hidden />Agregar requisito de experiencia</Button>
            <Button type="button" variante="plain" onClick={() => set(['experiencia'], [...experiencia, ...EXPERIENCIA_SUGERIDA.filter((s) => !experiencia.some((e) => e.requisito === s.requisito)).map((s) => ({ ...s }))])}><Sparkles size={14} aria-hidden />Agregar los sugeridos</Button>
          </div>
        </Seccion>
      )}
    </div>
  );
}
