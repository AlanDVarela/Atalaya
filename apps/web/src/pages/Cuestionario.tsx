import { PASOS, PASO_SCHEMAS, type Paso } from '@licitaia/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PasoFechas } from '../components/captura/PasoFechas';
import { PasoGenerales } from '../components/captura/PasoGenerales';
import { PasoPartidas } from '../components/captura/PasoPartidas';
import { PasoRequisitos } from '../components/captura/PasoRequisitos';
import { Button, ErrorMsg } from '../components/ui';
import { ApiError, api, type ProcedimientoDetalle } from '../lib/api';

const TITULOS: Record<Paso, { t: string; s: string; corto: string }> = {
  generales: { t: 'Datos generales', s: '¿Qué se va a contratar, por qué y bajo qué condiciones?', corto: 'Qué se contrata' },
  partidas: { t: 'Partidas', s: 'Los bienes o servicios, con sus cantidades y especificaciones.', corto: 'Bienes y servicios' },
  requisitos: { t: 'Requisitos', s: 'Lo que deben cumplir los licitantes y cómo se evaluará.', corto: 'Cómo se evalúa' },
  fechas: { t: 'Calendario', s: 'Las fechas del procedimiento, en orden.', corto: 'Fechas' },
};

type Form = Record<string, any>;
const GENERALES: Form = {
  objeto: '', areaRequirente: '', justificacion: '', tipoContratacion: 'BIENES',
  contrato: { tipo: 'CERRADO', adjudicacion: 'POR_PARTIDA', metodoEvaluacion: 'BINARIO' },
  servicio: { objetivo: '', modulos: [], formaEntrega: '', lugarEntrega: '', fechaFin: '' },
};

/** Valores iniciales de un paso, mezclando lo guardado (aunque sea de un formato anterior) con los valores por omisión. */
function inicial(paso: Paso, datos: Form): Form {
  switch (paso) {
    case 'generales': {
      const g = datos.generales ?? {};
      return { generales: { ...GENERALES, ...g, contrato: { ...GENERALES.contrato, ...g.contrato }, servicio: { ...GENERALES.servicio, ...g.servicio } } };
    }
    case 'partidas':
      return { partidas: (datos.partidas?.length ? datos.partidas : [{ descripcion: '', cantidad: 1, unidad: 'pieza', montoMaximo: 0 }]).map((p: Form) => ({ ...p, garantia: p.garantia ?? '', especificaciones: p.especificaciones ?? [] })) };
    case 'requisitos':
      return {
        requisitos: datos.requisitos?.length ? datos.requisitos : [{ categoria: 'TECNICO', descripcion: '', obligatorio: true, criterioEvaluacion: '' }],
        obligaciones: datos.obligaciones ?? [], experiencia: datos.experiencia ?? [],
      };
    case 'fechas':
      return { fechas: { publicacion: '', aclaraciones: '', apertura: '', fallo: '', ...datos.fechas } };
  }
}

const vacia = (o: Form, claves: string[]) => claves.every((k) => !String(o[k] ?? '').trim());

/** Quita las filas que la persona dejó en blanco, para que no estorben al validar. */
function limpiar(paso: Paso, f: Form): Form {
  const c = structuredClone(f);
  if (paso === 'generales') {
    if (c.generales.tipoContratacion !== 'SERVICIOS') delete c.generales.servicio;
    else c.generales.servicio.modulos = (c.generales.servicio.modulos ?? []).filter((m: Form) => !vacia(m, ['nombre', 'descripcion']));
  }
  if (paso === 'partidas') c.partidas.forEach((p: Form) => (p.especificaciones = (p.especificaciones ?? []).filter((e: Form) => !vacia(e, ['concepto', 'requisito']))));
  if (paso === 'requisitos') {
    const llenos = c.requisitos.filter((r: Form) => !vacia(r, ['descripcion', 'criterioEvaluacion']));
    if (llenos.length) c.requisitos = llenos;
    c.obligaciones = (c.obligaciones ?? []).filter((o: string) => o.trim());
    c.experiencia = (c.experiencia ?? []).filter((x: Form) => !vacia(x, ['requisito', 'documentos', 'justificacion']));
  }
  return c;
}

export function Cuestionario() {
  const { id, paso: pasoParam } = useParams();
  const paso = (PASOS as readonly string[]).includes(pasoParam ?? '') ? (pasoParam as Paso) : 'generales';
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['procedimiento', id], queryFn: () => api<ProcedimientoDetalle>(`/procedimientos/${id}`) });
  const [form, setForm] = useState<Form>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [listo, setListo] = useState<Paso | null>(null);
  const base = useRef('');
  const contenido = useRef<HTMLDivElement>(null);

  // El formulario se inicializa una vez por paso, cuando ya llegaron los datos. Así nada de lo que la persona
  // escribe se sobrescribe después (ni por conexiones lentas ni por recargas en segundo plano).
  useEffect(() => {
    if (!data) return;
    const f = inicial(paso, data.datos);
    setForm(f);
    base.current = JSON.stringify(f);
    setErrores({});
    setListo(paso);
    window.scrollTo({ top: 0 });
  }, [paso, data?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const sucio = listo === paso && JSON.stringify(form) !== base.current;
  useEffect(() => {
    if (!sucio) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [sucio]);

  const tipo: 'BIENES' | 'SERVICIOS' = (paso === 'generales' ? form.generales?.tipoContratacion : data?.datos.generales?.tipoContratacion) === 'SERVICIOS' ? 'SERVICIOS' : 'BIENES';
  const ir = (destino: string) => {
    if (sucio && !window.confirm('Tienes cambios sin guardar. ¿Salir sin guardarlos?')) return;
    nav(destino);
  };

  const guardar = useMutation({
    mutationFn: ({ body }: { body: unknown; siguiente: boolean; huella: string }) => api(`/procedimientos/${id}/cuestionario/${paso}`, { method: 'PUT', body }),
    onSuccess: async (_r, { siguiente, huella }) => {
      await qc.invalidateQueries({ queryKey: ['procedimiento', id] }); // datos frescos antes de cambiar de paso
      qc.invalidateQueries({ queryKey: ['procedimientos'] });
      base.current = huella; // lo guardado (ya sin filas vacías) es la nueva base: «Todo guardado»
      const sig = PASOS[PASOS.indexOf(paso) + 1];
      if (siguiente) nav(sig ? `/procedimientos/${id}/cuestionario/${sig}` : `/procedimientos/${id}?tab=documentos`);
      else setForm((f) => ({ ...f })); // refresca el indicador «Todo guardado»
    },
    onError: (e) => {
      if (e instanceof ApiError && Array.isArray(e.detalle)) setErrores(Object.fromEntries(e.detalle.map((d) => [d.campo, d.mensaje])));
    },
  });

  function enviar(siguiente: boolean) {
    const limpio = limpiar(paso, form);
    const r = PASO_SCHEMAS[paso].safeParse(limpio);
    if (!r.success) {
      setErrores(Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message])));
      // Lleva a la persona al primer error.
      requestAnimationFrame(() => (contenido.current?.querySelector('[role="alert"]') as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      return;
    }
    setErrores({});
    setForm(limpio); // lo que se guarda es lo que se ve (sin filas vacías)
    guardar.mutate({ body: r.data, siguiente, huella: JSON.stringify(limpio) });
  }

  const set = (path: (string | number)[], valor: unknown) => {
    // El error de un campo desaparece en cuanto se edita (y los de sus filas hijas, si se reemplaza una lista).
    const clave = path.join('.');
    setErrores((e) => (Object.keys(e).some((k) => k === clave || k.startsWith(`${clave}.`)) ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== clave && !k.startsWith(`${clave}.`))) : e));
    setForm((f) => {
      const c = structuredClone(f);
      let o: any = c;
      path.slice(0, -1).forEach((k) => (o = o[k]));
      o[path[path.length - 1]!] = valor;
      return c;
    });
  };

  const idx = PASOS.indexOf(paso);
  const completos = data?.pasosCompletos ?? [];
  const props = useMemo(() => ({ form, set, err: (k: string) => errores[k], tipo, datos: data?.datos ?? {} }), [form, errores, tipo, data?.datos]); // eslint-disable-line react-hooks/exhaustive-deps
  const nErrores = Object.keys(errores).length;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <button onClick={() => ir(`/procedimientos/${id}`)} className="mb-4 flex min-h-9 items-center gap-1 text-[14px] text-accent hover:underline"><ArrowLeft size={16} aria-hidden />{data?.folio ?? 'Procedimiento'}</button>
        <nav aria-label="Pasos de la captura">
          <ol className="flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0">
            {PASOS.map((k, i) => {
              const hecho = completos.includes(k);
              const actual = k === paso;
              return (
                <li key={k} className="shrink-0">
                  <button onClick={() => ir(`/procedimientos/${id}/cuestionario/${k}`)} aria-current={actual ? 'step' : undefined}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition lg:gap-3 lg:py-2.5 ${actual ? 'bg-card shadow-card ring-1 ring-sep' : 'hover:bg-card/60'}`}>
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${hecho ? 'bg-ok text-white' : actual ? 'bg-primary text-white' : 'border border-line-strong text-muted'}`}>
                      {hecho ? <Check size={14} strokeWidth={3} aria-label="Completo" /> : i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[14px] leading-tight ${actual ? 'font-semibold' : 'font-medium'}`}>{TITULOS[k].t}</span>
                      <span className="hidden truncate text-[12px] text-muted lg:block">{TITULOS[k].corto}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        <p className="mt-2 px-3 text-[12px] text-muted lg:mt-4" role="status">{listo !== paso ? '' : sucio ? 'Cambios sin guardar' : 'Todo guardado'}</p>
      </aside>

      <div ref={contenido} className="min-w-0 pb-24">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">{TITULOS[paso].t}</h1>
        <p className="mb-6 mt-1 text-[14px] text-muted">{TITULOS[paso].s}</p>

        {listo !== paso && <p className="text-muted">Cargando…</p>}
        <div key={paso} className="fade-in" hidden={listo !== paso}>
          {nErrores > 0 && <p role="alert" className="mb-4 rounded-lg border border-err/30 bg-err/10 px-4 py-3 text-[14px] text-err">Revisa {nErrores} {nErrores === 1 ? 'campo' : 'campos'} marcados en rojo para poder guardar.</p>}
          {paso === 'generales' && <PasoGenerales {...props} />}
          {paso === 'partidas' && <PasoPartidas {...props} />}
          {paso === 'requisitos' && <PasoRequisitos {...props} />}
          {paso === 'fechas' && <PasoFechas {...props} />}
        </div>

        <div className="mt-4"><ErrorMsg error={guardar.error && !(guardar.error instanceof ApiError && Array.isArray(guardar.error.detalle)) ? guardar.error : null} /></div>

        <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-sep bg-bg/90 px-4 py-3 backdrop-blur md:mx-0 md:rounded-xl md:border">
          <div className="flex items-center justify-end gap-2 sm:gap-3">
            {idx > 0 && <Button variante="secondary" onClick={() => ir(`/procedimientos/${id}/cuestionario/${PASOS[idx - 1]}`)}>Atrás</Button>}
            <span className="tabular mr-auto hidden text-[12px] text-muted sm:inline">Paso {idx + 1} de {PASOS.length}</span>
            <Button variante="secondary" onClick={() => enviar(false)} disabled={guardar.isPending || !sucio}>Guardar</Button>
            <Button onClick={() => enviar(true)} disabled={guardar.isPending}>{idx === PASOS.length - 1 ? 'Guardar y terminar' : 'Guardar y continuar'}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
