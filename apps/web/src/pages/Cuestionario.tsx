import { PASOS, PASO_SCHEMAS, checklistCaptura, type DatosProcedimiento, type Paso } from '@licitaia/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Circle, Cloud, Loader2, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ClasificacionBadge, Proteccion } from '../components/Clasificacion';
import { PasoFechas } from '../components/captura/PasoFechas';
import { PasoGenerales } from '../components/captura/PasoGenerales';
import { PasoPartidas } from '../components/captura/PasoPartidas';
import { PasoPortada } from '../components/captura/PasoPortada';
import { PasoRequisitos } from '../components/captura/PasoRequisitos';
import { Button, ErrorMsg } from '../components/ui';
import { ApiError, api, type ProcedimientoDetalle } from '../lib/api';
import { useAuth } from '../lib/auth';

const TITULOS: Record<Paso, { t: string; s: string; corto: string }> = {
  generales: { t: 'Datos generales', s: '¿Qué se va a contratar, por qué y bajo qué condiciones?', corto: 'Qué se contrata' },
  partidas: { t: 'Partidas', s: 'Los bienes o servicios, con sus cantidades y especificaciones.', corto: 'Bienes y servicios' },
  requisitos: { t: 'Requisitos', s: 'Lo que deben cumplir los licitantes y cómo se evaluará.', corto: 'Cómo se evalúa' },
  fechas: { t: 'Fechas', s: 'Las fechas del procedimiento, en orden.', corto: 'Fechas clave' },
  portada: { t: 'Portada y calendario', s: 'Los datos de la portada y el horario de cada acto.', corto: 'Datos y horarios' },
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
      return { partidas: (datos.partidas?.length ? datos.partidas : [{ descripcion: '', cantidad: 1, unidad: 'pieza' }]).map((p: Form) => ({ cantidad: 1, unidad: 'pieza', ...p, garantia: p.garantia ?? '', especificaciones: (p.especificaciones ?? []).map((e: Form) => ({ obligatorio: true, ...e })) })) };
    case 'requisitos':
      return {
        requisitos: datos.requisitos?.length ? datos.requisitos : [{ categoria: 'TECNICO', descripcion: '', obligatorio: true, criterioEvaluacion: '' }],
        obligaciones: datos.obligaciones ?? [], experiencia: datos.experiencia ?? [],
      };
    case 'fechas':
      return { fechas: { publicacion: '', aclaraciones: '', apertura: '', fallo: '', ...datos.fechas } };
    case 'portada': {
      const po = datos.portada ?? {};
      const ca = datos.calendario ?? {};
      const acto = (a: Form = {}) => ({ registroDe: '', registroA: '', horaInicio: '', lugar: '', ...a });
      return {
        portada: {
          numeroProcedimiento: '', caracter: 'LOCAL', concurrenciaComite: 'SIN_CONCURRENCIA', dependenciaSolicitante: '', proposicionesConjuntas: false, tipoPlazos: 'NORMALES',
          oficioPlazos: '', tipoAnexo: 'Público', numeroAprovisionamiento: '', testigoSocial: false, visitaCampo: false, muestraFisica: false, fuenteRecursos: '',
          ejercicio: new Date().getFullYear(), plazoPreparacionDias: '', ...po,
          contacto: { nombre: '', telefono: '', extension: '', correo: '', ...po.contacto }, firmante: { nombre: '', cargo: '', ...po.firmante },
        },
        calendario: {
          fechaLimitePreguntas: '', horaLimitePreguntas: '', medioPreguntas: '', medioFallo: 'Publicación digital', ...ca,
          junta: acto(ca.junta), apertura: acto(ca.apertura),
          visita: { fecha: '', hora: '', lugar: '', ...ca.visita }, muestra: { fecha: '', hora: '', lugar: '', ...ca.muestra },
        },
      };
    }
  }
}

/** Datos guardados; donde aún no hay nada guardado, se usa lo que la IA propuso desde un PDF (`_importado`). */
function conSugerencias(datos: Form): Form {
  const { _importado, ...guardados } = datos;
  return _importado?.datos ? { ..._importado.datos, ...guardados } : guardados;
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
  if (paso === 'portada') {
    if (!c.portada.visitaCampo) delete c.calendario.visita;
    if (!c.portada.muestraFisica) delete c.calendario.muestra;
    if (c.portada.tipoPlazos !== 'RECORTADOS') c.portada.oficioPlazos = '';
  }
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
  const { usuario, puede } = useAuth();
  const { data } = useQuery({ queryKey: ['procedimiento', id], queryFn: () => api<ProcedimientoDetalle>(`/procedimientos/${id}`) });
  const [form, setForm] = useState<Form>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [listo, setListo] = useState<Paso | null>(null);
  const base = useRef('');
  const [tocados, setTocados] = useState<string[]>([]); // campos que la persona ya editó: solo esos muestran el error en vivo
  const [vivos, setVivos] = useState<Record<string, string>>({}); // resultado de validar el formulario completo, en tiempo real
  const [persistida, setPersistida] = useState(''); // última versión del formulario que ya está en el servidor (borrador o guardado)
  const [borrador, setBorrador] = useState<{ guardadoEn: string } | null>(null);
  const [guardandoBorrador, setGuardandoBorrador] = useState(false);
  const contenido = useRef<HTMLDivElement>(null);

  // El formulario se inicializa una vez por paso, cuando ya llegaron los datos. Así nada de lo que la persona
  // escribe se sobrescribe después (ni por conexiones lentas ni por recargas en segundo plano).
  useEffect(() => {
    if (!data) return;
    const hay = (data.datos._borrador?.[paso] ?? null) as { datos: Form; guardadoEn: string } | null;
    const f = inicial(paso, hay ? { ...conSugerencias(data.datos), ...hay.datos } : conSugerencias(data.datos));
    // Valores sugeridos de la portada a partir de lo que ya se sabe (se pueden cambiar).
    if (paso === 'portada') {
      f.portada.numeroProcedimiento ||= data.folio.replace('-', ' ');
      f.portada.dependenciaSolicitante ||= usuario?.dependenciaNombre ?? '';
    }
    setForm(f);
    base.current = JSON.stringify(f);
    setPersistida(base.current);
    setBorrador(hay ? { guardadoEn: hay.guardadoEn } : null);
    setTocados([]);
    setVivos({});
    setErrores({});
    setListo(paso);
    window.scrollTo({ top: 0 });
  }, [paso, data?.id, data?.datos._importado?.extraidoEn ?? '']); // eslint-disable-line react-hooks/exhaustive-deps

  const huellaForm = useMemo(() => JSON.stringify(form), [form]);
  const sucio = listo === paso && huellaForm !== base.current;
  const sinPersistir = listo === paso && huellaForm !== persistida;
  useEffect(() => {
    if (!sinPersistir) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [sinPersistir]);

  const efectivos = data ? conSugerencias(data.datos) : {};
  const tipo: 'BIENES' | 'SERVICIOS' = (paso === 'generales' ? form.generales?.tipoContratacion : efectivos.generales?.tipoContratacion) === 'SERVICIOS' ? 'SERVICIOS' : 'BIENES';
  // Al cambiar de paso lo escrito se conserva como borrador: ya no hace falta preguntar si se quiere salir.
  const guardarBorrador = useCallback(async (f: Form, pasoActual: Paso) => {
    const huella = JSON.stringify(f);
    const guardadoEn = new Date().toISOString();
    // La caché se actualiza de inmediato: si la persona cambia de paso, el borrador ya está al volver.
    qc.setQueryData<ProcedimientoDetalle>(['procedimiento', id], (d) => (d ? { ...d, datos: { ...d.datos, _borrador: { ...d.datos._borrador, [pasoActual]: { datos: f, guardadoEn } } } } : d));
    setGuardandoBorrador(true);
    try {
      await api(`/procedimientos/${id}/cuestionario/${pasoActual}?borrador=1`, { method: 'PUT', body: f });
      setPersistida(huella);
      setBorrador({ guardadoEn });
    } catch { /* se reintenta con el siguiente cambio; el indicador sigue en «Cambios sin guardar» */ } finally {
      setGuardandoBorrador(false);
    }
  }, [id, qc]);
  const ir = (destino: string) => {
    if (sinPersistir) void guardarBorrador(form, paso);
    nav(destino);
  };

  // Autoguardado: poco después de dejar de escribir, el formulario se guarda como borrador (aunque esté incompleto).
  useEffect(() => {
    if (listo !== paso || !sinPersistir || guardar.isPending) return;
    const t = setTimeout(() => void guardarBorrador(form, paso), 1500);
    return () => clearTimeout(t);
  }, [huellaForm, listo, paso]); // eslint-disable-line react-hooks/exhaustive-deps

  // Validación en tiempo real: con la misma regla que usa el servidor, poco después de cada cambio.
  useEffect(() => {
    if (listo !== paso) return;
    const t = setTimeout(() => {
      const r = PASO_SCHEMAS[paso].safeParse(limpiar(paso, form));
      setVivos(r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message])));
    }, 300);
    return () => clearTimeout(t);
  }, [huellaForm, listo, paso]); // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = useMutation({
    mutationFn: ({ body }: { body: unknown; siguiente: boolean; huella: string }) => api(`/procedimientos/${id}/cuestionario/${paso}`, { method: 'PUT', body }),
    onSuccess: async (_r, { siguiente, huella }) => {
      await qc.invalidateQueries({ queryKey: ['procedimiento', id] }); // datos frescos antes de cambiar de paso
      qc.invalidateQueries({ queryKey: ['procedimientos'] });
      setPersistida(huella);
      setBorrador(null);
      base.current = huella; // lo guardado (ya sin filas vacías) es la nueva base: «Todo guardado»
      const sig = PASOS[PASOS.indexOf(paso) + 1];
      if (siguiente) nav(sig ? `/solicitudes/${id}/cuestionario/${sig}` : `/solicitudes/${id}?tab=documentos`);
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
    setTocados((t) => (t.includes(clave) ? t : [...t, clave]));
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
  // Un campo muestra su error en vivo solo después de que la persona lo toca (o toca una lista que lo contiene).
  const errorVivo = (k: string) => (tocados.some((t) => t === k || k.startsWith(`${t}.`) || t.startsWith(`${k}.`)) ? vivos[k] : undefined);
  const props = useMemo(() => ({ form, set, err: (k: string) => errores[k] ?? errorVivo(k), tipo, datos: efectivos }), [form, errores, vivos, tocados, tipo, data?.datos]); // eslint-disable-line react-hooks/exhaustive-deps
  const nErrores = Object.keys(errores).length;
  const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  // Lista de pendientes: lo capturado en los demás pasos más lo que se está escribiendo en este, en vivo y en orden.
  const checklist = useMemo(() => (listo === paso ? checklistCaptura({ ...efectivos, ...limpiar(paso, form) } as DatosProcedimiento) : []), [form, listo, paso, data?.datos]); // eslint-disable-line react-hooks/exhaustive-deps
  const delPaso = checklist.filter((i) => i.paso === paso);
  const siguiente = delPaso.find((i) => !i.hecho);
  /** Lo que lleva el paso actual, desglosado en la barra de la izquierda. El primero pendiente va en negritas. */
  const pendientes = (clase: string) => delPaso.length > 0 && (
    <div className={clase}>
      <ul aria-label={`Datos de ${TITULOS[paso].t}`} className="space-y-1.5 border-l border-sep pl-3">
        {delPaso.map((i) => (
          <li key={i.id} className={`flex items-start gap-2 text-[12px] leading-snug ${i.hecho ? 'text-ink-2' : i.id === siguiente?.id ? 'font-semibold text-ink' : 'text-muted'}`}>
            {i.hecho ? <Check size={13} className="mt-px shrink-0 text-ok" aria-label="Listo" /> : <Circle size={13} className={`mt-px shrink-0 ${i.id === siguiente?.id ? 'text-accent' : ''}`} aria-label="Pendiente" />}
            <span>{i.etiqueta}</span>
          </li>
        ))}
      </ul>
      {puede('ia:importar') && <button onClick={() => ir(`/solicitudes/${id}/captura-ia`)} className="mt-2 flex items-center gap-1 pl-3 text-[12px] text-accent hover:underline"><Sparkles size={12} aria-hidden />Seguir con la IA</button>}
    </div>
  );
  const sugerido = data?.datos._importado as { archivoNombre: string } | undefined;
  const descartar = useMutation({ mutationFn: () => api(`/procedimientos/${id}/importacion`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['procedimiento', id] }) });

  return (
    <Proteccion clasificacion={data?.clasificacion}>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <button onClick={() => ir(`/solicitudes/${id}`)} className="mb-4 flex min-h-9 items-center gap-1 text-[14px] text-accent hover:underline"><ArrowLeft size={16} aria-hidden />{data?.folio ?? 'Solicitud'}</button>
        {data && <div className="mb-3"><ClasificacionBadge valor={data.clasificacion} /></div>}
        <nav aria-label="Pasos de la captura">
          <ol className="flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0">
            {PASOS.map((k, i) => {
              const hecho = completos.includes(k);
              const actual = k === paso;
              return (
                <li key={k} className="shrink-0">
                  <button onClick={() => ir(`/solicitudes/${id}/cuestionario/${k}`)} aria-current={actual ? 'step' : undefined}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition lg:gap-3 lg:py-2.5 ${actual ? 'bg-card shadow-card ring-1 ring-sep' : 'hover:bg-card/60'}`}>
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${hecho ? 'bg-ok text-white' : actual ? 'bg-primary text-white' : 'border border-line-strong text-muted'}`}>
                      {hecho ? <Check size={14} strokeWidth={3} aria-label="Completo" /> : i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[14px] leading-tight ${actual ? 'font-semibold' : 'font-medium'}`}>{TITULOS[k].t}</span>
                      <span className="hidden truncate text-[12px] text-muted lg:block">{TITULOS[k].corto}</span>
                    </span>
                  </button>
                  {actual && listo === paso && pendientes('ml-6 mt-2 hidden pb-2 lg:block')}
                </li>
              );
            })}
          </ol>
          {listo === paso && pendientes('mt-3 px-1 lg:hidden')}
        </nav>
        <p className="mt-2 flex items-center gap-1.5 px-3 text-[12px] text-muted lg:mt-4" role="status">
          {listo !== paso ? '' : guardandoBorrador ? <><Loader2 size={12} className="animate-spin" aria-hidden />Guardando borrador…</>
            : sinPersistir ? 'Cambios sin guardar'
            : borrador ? <><Cloud size={12} aria-hidden />Borrador guardado, {hora(borrador.guardadoEn)}</>
            : <><Check size={12} aria-hidden />Todo guardado</>}
        </p>
      </aside>

      <div ref={contenido} className="min-w-0 pb-24">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">{TITULOS[paso].t}</h1>
        <p className="mb-6 mt-1 text-[14px] text-muted">{TITULOS[paso].s}</p>

        {listo !== paso && <p className="text-muted">Cargando…</p>}
        <div key={paso} className="fade-in" hidden={listo !== paso}>
          {sugerido && !completos.includes(paso) && (
            <div role="note" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-accent/30 bg-accent-soft p-4 text-[13px] text-accent">
              <Sparkles size={16} aria-hidden />
              <span className="min-w-0 flex-1"><strong>Sugerido por la IA</strong> a partir de «{sugerido.archivoNombre}». Revisa y corrige lo que haga falta: nada se guarda hasta que pulses «Guardar».</span>
              <Button variante="secondary" disabled={descartar.isPending} onClick={() => descartar.mutate()}>Descartar sugerencias</Button>
            </div>
          )}
          {nErrores > 0 && <p role="alert" className="mb-4 rounded-lg border border-err/30 bg-err/10 px-4 py-3 text-[14px] text-err">Revisa {nErrores} {nErrores === 1 ? 'campo' : 'campos'} marcados en rojo para poder guardar.</p>}
          {/* Los pasos solo se dibujan cuando el formulario ya se inicializó con los datos guardados. */}
          {listo === paso && paso === 'generales' && <PasoGenerales {...props} />}
          {listo === paso && paso === 'partidas' && <PasoPartidas {...props} />}
          {listo === paso && paso === 'requisitos' && <PasoRequisitos {...props} />}
          {listo === paso && paso === 'fechas' && <PasoFechas {...props} />}
          {listo === paso && paso === 'portada' && <PasoPortada {...props} />}
        </div>

        <div className="mt-4"><ErrorMsg error={guardar.error && !(guardar.error instanceof ApiError && Array.isArray(guardar.error.detalle)) ? guardar.error : null} /></div>

        <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-sep bg-bg/90 py-3 pl-4 pr-24 backdrop-blur md:mx-0 md:rounded-xl md:border">
          <div className="flex items-center justify-end gap-2 sm:gap-3">
            {idx > 0 && <Button variante="secondary" onClick={() => ir(`/solicitudes/${id}/cuestionario/${PASOS[idx - 1]}`)}>Atrás</Button>}
            <span className="tabular mr-auto hidden text-[12px] text-muted sm:inline">Paso {idx + 1} de {PASOS.length}</span>
            {/* Guardar también abre el paso que sigue (o los documentos, si era el último). */}
            <Button onClick={() => enviar(true)} disabled={guardar.isPending}>Guardar</Button>
          </div>
        </div>
      </div>
    </div>
    </Proteccion>
  );
}
