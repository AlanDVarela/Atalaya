import { CARACTERES } from '@licitaia/shared';
import { Wand2 } from 'lucide-react';
import { Button, Field, Input, Select } from '../ui';
import { Grupo, OpcionCard, Seccion, type PasoProps } from './controles';

const CAR: Record<string, string> = { LOCAL: 'Local', NACIONAL: 'Nacional', INTERNACIONAL: 'Internacional' };
const dias = (a?: string, b?: string) => (a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000) : undefined);
/** Hora HH:MM menos 10 minutos (el registro de cada acto termina 10 min antes de su inicio). */
const menos10 = (h: string) => {
  if (!/^\d{2}:\d{2}$/.test(h)) return '';
  const m = Number(h.slice(0, 2)) * 60 + Number(h.slice(3)) - 10;
  return m < 0 ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

function Acto({ titulo, ruta, a, set, err }: { titulo: string; ruta: string; a: any; set: PasoProps['set']; err: PasoProps['err'] }) {
  const k = (c: string) => `calendario.${ruta}.${c}`;
  return (
    <div className="rounded-xl border border-sep p-4">
      <h3 className="mb-3 text-[14px] font-semibold">{titulo}</h3>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Registro de" error={err(k('registroDe'))}><Input type="time" value={a.registroDe} onChange={(e) => set(['calendario', ruta, 'registroDe'], e.target.value)} /></Field>
        <Field label="Registro a" error={err(k('registroA'))} hint="Termina 10 min antes del inicio."><Input type="time" value={a.registroA} onChange={(e) => set(['calendario', ruta, 'registroA'], e.target.value)} /></Field>
        <Field label="Hora de inicio" error={err(k('horaInicio'))}>
          <Input type="time" value={a.horaInicio} onChange={(e) => { set(['calendario', ruta, 'horaInicio'], e.target.value); if (!a.registroA || a.registroA === menos10(a.horaInicio)) set(['calendario', ruta, 'registroA'], menos10(e.target.value)); }} />
        </Field>
        <Field label="Lugar" error={err(k('lugar'))}><Input value={a.lugar} onChange={(e) => set(['calendario', ruta, 'lugar'], e.target.value)} /></Field>
      </div>
    </div>
  );
}

function ConFecha({ titulo, ruta, a, set, err }: { titulo: string; ruta: string; a: any; set: PasoProps['set']; err: PasoProps['err'] }) {
  return (
    <div className="rounded-xl border border-sep p-4">
      <h3 className="mb-3 text-[14px] font-semibold">{titulo}</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Fecha" error={err(`calendario.${ruta}.fecha`)}><Input type="date" value={a.fecha} onChange={(e) => set(['calendario', ruta, 'fecha'], e.target.value)} /></Field>
        <Field label="Hora" error={err(`calendario.${ruta}.hora`)}><Input type="time" value={a.hora} onChange={(e) => set(['calendario', ruta, 'hora'], e.target.value)} /></Field>
        <Field label="Lugar" error={err(`calendario.${ruta}.lugar`)}><Input value={a.lugar} onChange={(e) => set(['calendario', ruta, 'lugar'], e.target.value)} /></Field>
      </div>
    </div>
  );
}

const Si = ({ valor, onChange, etiqueta }: { valor: boolean; onChange: (v: boolean) => void; etiqueta: string }) => (
  <Grupo etiqueta={etiqueta}>
    <OpcionCard titulo="No" activa={!valor} onClick={() => onChange(false)} />
    <OpcionCard titulo="Sí" activa={valor} onClick={() => onChange(true)} />
  </Grupo>
);

export function PasoPortada({ form, set, err, datos }: PasoProps) {
  const p = form.portada ?? {};
  const c = form.calendario ?? {};
  const calculado = dias(datos.fechas?.publicacion, datos.fechas?.apertura);
  const sinFechas = !datos.fechas?.publicacion;

  return (
    <div className="space-y-5">
      <Seccion titulo="Identificación de la solicitud" descripcion="Se imprimen en la portada. El número y la dependencia vienen de la captura anterior cuando se pueden.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Número de procedimiento (se imprime en la portada)" error={err('portada.numeroProcedimiento')} hint="Ejemplo: LPL 777/2026"><Input value={p.numeroProcedimiento} onChange={(e) => set(['portada', 'numeroProcedimiento'], e.target.value)} /></Field>
          <Field label="Dependencia solicitante" error={err('portada.dependenciaSolicitante')}><Input value={p.dependenciaSolicitante} onChange={(e) => set(['portada', 'dependenciaSolicitante'], e.target.value)} /></Field>
          <Field label="Número de aprovisionamiento" error={err('portada.numeroAprovisionamiento')}><Input value={p.numeroAprovisionamiento} onChange={(e) => set(['portada', 'numeroAprovisionamiento'], e.target.value)} /></Field>
          <Field label="Tipo de anexo" error={err('portada.tipoAnexo')}><Input value={p.tipoAnexo} onChange={(e) => set(['portada', 'tipoAnexo'], e.target.value)} /></Field>
          <Field label="Carácter">
            <Select value={p.caracter} onChange={(e) => set(['portada', 'caracter'], e.target.value)}>{CARACTERES.map((x) => <option key={x} value={x}>{CAR[x]}</option>)}</Select>
          </Field>
        </div>
        <Grupo etiqueta="Concurrencia del Comité">
          <OpcionCard titulo="Sin concurrencia" texto="El Comité no participa en los actos." activa={p.concurrenciaComite !== 'CON_CONCURRENCIA'} onClick={() => set(['portada', 'concurrenciaComite'], 'SIN_CONCURRENCIA')} />
          <OpcionCard titulo="Con concurrencia" texto="Cambia quién abre sobres y revisa documentos. Aún no hay plantilla para este caso." activa={p.concurrenciaComite === 'CON_CONCURRENCIA'} onClick={() => set(['portada', 'concurrenciaComite'], 'CON_CONCURRENCIA')} />
        </Grupo>
        <div className="grid gap-4 sm:grid-cols-3">
          <Si etiqueta="Proposiciones conjuntas" valor={!!p.proposicionesConjuntas} onChange={(v) => set(['portada', 'proposicionesConjuntas'], v)} />
          <Si etiqueta="Testigo social" valor={!!p.testigoSocial} onChange={(v) => set(['portada', 'testigoSocial'], v)} />
        </div>
      </Seccion>

      <Seccion titulo="Recursos y plazos">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Fuente de recursos" error={err('portada.fuenteRecursos')} hint="Ejemplo: Recursos propios"><Input value={p.fuenteRecursos} onChange={(e) => set(['portada', 'fuenteRecursos'], e.target.value)} /></Field>
          <Field label="Ejercicio" error={err('portada.ejercicio')}><Input type="number" inputMode="numeric" value={p.ejercicio} onChange={(e) => set(['portada', 'ejercicio'], e.target.value)} /></Field>
          <Field label="Plazo para preparar la propuesta (días)" error={err('portada.plazoPreparacionDias')} hint={calculado != null ? `Entre la publicación y la apertura hay ${calculado} días naturales.` : sinFechas ? 'Captura primero las fechas clave.' : undefined}>
            <div className="flex gap-2">
              <Input type="number" inputMode="numeric" value={p.plazoPreparacionDias} onChange={(e) => set(['portada', 'plazoPreparacionDias'], e.target.value)} />
              {calculado != null && <Button type="button" variante="secondary" title="Usar los días naturales calculados" aria-label="Usar el plazo calculado" onClick={() => set(['portada', 'plazoPreparacionDias'], calculado)}><Wand2 size={14} aria-hidden /></Button>}
            </div>
          </Field>
        </div>
        <Grupo etiqueta="Tipo de plazos">
          <OpcionCard titulo="Normales" activa={p.tipoPlazos !== 'RECORTADOS'} onClick={() => set(['portada', 'tipoPlazos'], 'NORMALES')} />
          <OpcionCard titulo="Tiempos recortados" texto="Requiere el oficio que los autoriza." activa={p.tipoPlazos === 'RECORTADOS'} onClick={() => set(['portada', 'tipoPlazos'], 'RECORTADOS')} />
        </Grupo>
        {p.tipoPlazos === 'RECORTADOS' && <Field label="Oficio de autorización" error={err('portada.oficioPlazos')} hint="Ejemplo: DG/SGA/3956/2026"><Input value={p.oficioPlazos} onChange={(e) => set(['portada', 'oficioPlazos'], e.target.value)} /></Field>}
      </Seccion>

      <Seccion titulo="Contacto y firma" descripcion="Quién resuelve dudas y quién firma la convocatoria.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre de contacto" error={err('portada.contacto.nombre')}><Input value={p.contacto.nombre} onChange={(e) => set(['portada', 'contacto', 'nombre'], e.target.value)} /></Field>
          <Field label="Correo electrónico" error={err('portada.contacto.correo')}><Input type="email" value={p.contacto.correo} onChange={(e) => set(['portada', 'contacto', 'correo'], e.target.value)} /></Field>
          <Field label="Teléfono" error={err('portada.contacto.telefono')}><Input type="tel" value={p.contacto.telefono} onChange={(e) => set(['portada', 'contacto', 'telefono'], e.target.value)} /></Field>
          <Field label="Extensión (opcional)"><Input value={p.contacto.extension} onChange={(e) => set(['portada', 'contacto', 'extension'], e.target.value)} /></Field>
          <Field label="Firma la convocatoria" error={err('portada.firmante.nombre')}><Input value={p.firmante.nombre} onChange={(e) => set(['portada', 'firmante', 'nombre'], e.target.value)} /></Field>
          <Field label="Cargo" error={err('portada.firmante.cargo')}><Input value={p.firmante.cargo} onChange={(e) => set(['portada', 'firmante', 'cargo'], e.target.value)} /></Field>
        </div>
      </Seccion>

      <Seccion titulo="Calendario por acto" descripcion="Las fechas vienen del paso «Fechas clave». Aquí van los horarios y lugares. El registro termina 10 minutos antes del inicio.">
        <div className="rounded-xl border border-sep p-4">
          <h3 className="mb-3 text-[14px] font-semibold">Recepción de preguntas</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Fecha límite" error={err('calendario.fechaLimitePreguntas')} hint={datos.fechas?.publicacion ? `Entre la publicación (${datos.fechas.publicacion.split('-').reverse().join('/')}) y la junta.` : undefined}><Input type="date" value={c.fechaLimitePreguntas} onChange={(e) => set(['calendario', 'fechaLimitePreguntas'], e.target.value)} /></Field>
            <Field label="Hora límite" error={err('calendario.horaLimitePreguntas')}><Input type="time" value={c.horaLimitePreguntas} onChange={(e) => set(['calendario', 'horaLimitePreguntas'], e.target.value)} /></Field>
            <Field label="Medio" error={err('calendario.medioPreguntas')} hint="Ejemplo: Correo electrónico"><Input value={c.medioPreguntas} onChange={(e) => set(['calendario', 'medioPreguntas'], e.target.value)} /></Field>
          </div>
        </div>
        <Acto titulo="Junta aclaratoria" ruta="junta" a={c.junta} set={set} err={err} />
        <Acto titulo="Presentación y apertura de proposiciones" ruta="apertura" a={c.apertura} set={set} err={err} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Si etiqueta="Visita de campo" valor={!!p.visitaCampo} onChange={(v) => set(['portada', 'visitaCampo'], v)} />
          <Si etiqueta="Muestra física" valor={!!p.muestraFisica} onChange={(v) => set(['portada', 'muestraFisica'], v)} />
        </div>
        {p.visitaCampo && <ConFecha titulo="Visita de campo" ruta="visita" a={c.visita} set={set} err={err} />}
        {p.muestraFisica && <ConFecha titulo="Entrega de muestra física" ruta="muestra" a={c.muestra} set={set} err={err} />}
        <Field label="Medio de publicación del fallo"><Input value={c.medioFallo} onChange={(e) => set(['calendario', 'medioFallo'], e.target.value)} /></Field>
      </Seccion>
    </div>
  );
}
