import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bot, ClipboardList, FileText, FolderOpen, ScrollText, Scale, Sparkles, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, LargeTitle } from '../components/ui';
import { api, type ProcedimientoResumen } from '../lib/api';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';

const Paso = ({ n, icono, titulo, quien, children }: { n: number; icono: ReactNode; titulo: string; quien: string; children: ReactNode }) => (
  <li className="relative flex gap-4">
    <div className="flex flex-col items-center">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-[14px] font-semibold text-white">{n}</span>
      <span className="mt-1 w-px flex-1 bg-sep" aria-hidden />
    </div>
    <div className="min-w-0 flex-1 pb-8">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ink-2" aria-hidden>{icono}</span>
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{titulo}</h2>
        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-ink-2">{quien}</span>
      </div>
      <div className="mt-2 space-y-2 text-[14px] leading-relaxed text-ink-2">{children}</div>
    </div>
  </li>
);

const ESCENARIOS: { folio: string; que: string }[] = [
  { folio: 'LPL-001', que: 'Ya está capturado y sus documentos están generados; el Anexo técnico espera la revisión técnica. Entra como Área técnica y apruébalo, luego como jurídica y como autoridad.' },
  { folio: 'LPL-002', que: 'Servicio completamente capturado, sin documentos. Entra a «Documentos» y genera la portada, el calendario y el anexo (memorándum).' },
  { folio: 'LPL-003', que: 'Le falta solo el paso 5. Entra a la captura, completa «Portada y calendario» y genera los documentos.' },
  { folio: 'LPL-004', que: 'Captura a medias: solo tiene los datos generales. Continúa con «Partidas» y usa las plantillas de especificaciones.' },
  { folio: 'LPL-005', que: 'Vacío, con unas bases de ejemplo ya cargadas. En «Archivos» pulsa «Importar a la captura»: la IA precarga todo. También prueba el Asistente.' },
  { folio: 'LPL-006', que: 'Igual que el anterior, pero con unas bases de servicios (memorándum y experiencia).' },
];

export function Guia() {
  const { usuario } = useAuth();
  const { data: procs } = useQuery({ queryKey: ['procedimientos'], queryFn: () => api<ProcedimientoResumen[]>('/procedimientos'), retry: false });
  const por = (folio: string) => procs?.find((p) => p.folio.startsWith(folio));

  return (
    <>
      <LargeTitle sub="Qué hace Atalaya, paso a paso, y cómo probarla con los datos de demostración">Cómo funciona Atalaya</LargeTitle>

      <Card className="mb-8 p-6">
        <h2 className="text-[16px] font-semibold">¿Para qué sirve?</h2>
        <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-ink-2">
          Una dependencia que quiere comprar algo debe publicar unas <strong>bases de licitación</strong>: documentos con reglas estrictas, fechas y formatos. Hacerlos a mano es lento y se cometen errores.
          Atalaya <strong>arma esos documentos con los datos que capturas una sola vez</strong>, <strong>revisa errores con reglas fijas</strong> y <strong>lleva el trámite de aprobación</strong> con una bitácora que no se puede alterar.
        </p>
        <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-ink-2">
          Es un <strong>apoyo, no un sustituto</strong>: todo sale como <em>borrador</em>, lo aprueban personas y la IA solo ayuda a leer documentos y a precargar datos.
          {usuario && <> Hoy entraste como <strong>{ROL_ETIQUETA[usuario.rol] ?? usuario.rol}</strong>.</>}
        </p>
      </Card>

      <ol>
        <Paso n={1} icono={<ClipboardList size={18} />} titulo="Capturar qué se va a comprar" quien="Área requirente">
          <p>En <Link to="/procedimientos" className="text-accent underline">Procedimientos</Link> creas uno nuevo y lo llenas en <strong>5 pasos</strong>: datos generales, partidas (con su tabla de especificaciones y garantía), requisitos, fechas clave y <strong>portada y calendario</strong>. Hay plantillas (equipo de cómputo, vehículos) para no empezar de cero.</p>
          <p>Si ya tienes unas bases en PDF, el paso 2 de abajo te ahorra el tecleo.</p>
        </Paso>
        <Paso n={2} icono={<Sparkles size={18} />} titulo="Subir unas bases y dejar que la IA precargue la captura" quien="Con IA · Área requirente">
          <p>En la pestaña <strong>Archivos</strong> subes el PDF (aunque esté escaneado: se lee con OCR). Con <strong>«Importar a la captura»</strong> la IA propone las partidas, fechas y datos de la portada, y los ves precargados en cada paso con la marca «Sugerido por la IA». <strong>Tú revisas y guardas</strong>; nada se da por bueno solo.</p>
        </Paso>
        <Paso n={3} icono={<FileText size={18} />} titulo="Generar los documentos" quien="Área requirente o técnica">
          <p>En la pestaña <strong>Documentos</strong> se generan la <strong>Portada</strong>, el <strong>Calendario</strong> y el <strong>Anexo 1 (anexo técnico)</strong> en el formato estándar, con la marca BORRADOR. Se descargan en Word o se imprimen a PDF.</p>
          <p>Antes, las <strong>reglas de validación</strong> te avisan de errores (fechas en desorden, partidas sin garantía, registro que no termina 10 minutos antes del acto…).</p>
        </Paso>
        <Paso n={4} icono={<Scale size={18} />} titulo="Revisar y autorizar" quien="Técnica → Jurídica → Autoridad">
          <p>Cada documento pasa por tres revisiones. Quien revisa puede <strong>aprobar</strong> o <strong>rechazar con un motivo</strong> (vuelve a borrador). Cuando la autoridad autoriza, desaparece la marca BORRADOR y queda listo para publicarse (la publicación oficial se hace fuera de Atalaya).</p>
        </Paso>
        <Paso n={5} icono={<Bot size={18} />} titulo="Consultar documentos con el Asistente" quien="Con IA · todos los roles">
          <p>Dentro de un procedimiento, el botón <strong>Asistente</strong> responde preguntas sobre sus PDF («¿qué partidas se licitan?») y <strong>cita la página</strong>; al hacer clic ves la página original junto al texto leído.</p>
          <p>El menú <strong>Asistente</strong> es un chat general que busca en <strong>todo lo que hay en Atalaya de tu dependencia</strong> —procedimientos, documentos, archivos, historial— y en la ayuda de la plataforma, y responde citando de dónde sale cada dato («¿qué alertas tiene LPL-001?», «¿quién aprobó el anexo?», «¿cómo genero la portada?»). Si no lo encuentra, lo dice. Nunca dice si algo «cumple»: describe lo que dicen los datos.</p>
        </Paso>
        <Paso n={6} icono={<FolderOpen size={18} />} titulo="Evaluar las propuestas de los licitantes" quien="Área técnica">
          <p>Se registran los licitantes y se suben sus propuestas (PDF o Word). El sistema <em>sugiere</em> si cada requisito aparece, con la cita; <strong>la persona confirma cada celda</strong>. Con eso se genera la <strong>Matriz comparativa</strong> y el <strong>Dictamen técnico</strong> (binario: solvente si cumple todos los obligatorios).</p>
        </Paso>
        <Paso n={7} icono={<ScrollText size={18} />} titulo="Auditar" quien="Control interno · Administrador">
          <p>La <strong>Bitácora</strong> registra cada acción con una cadena de hashes que no se puede alterar. El <strong>Consumo IA</strong> muestra cuánto se ha gastado contra el tope. El Administrador crea usuarios y asigna roles en <strong>Usuarios</strong>.</p>
        </Paso>
      </ol>

      <h2 className="mb-3 mt-2 text-[18px] font-semibold tracking-[-0.01em]">Pruébala con los datos de demostración</h2>
      <p className="mb-4 max-w-3xl text-[14px] text-ink-2">Hay seis procedimientos listos, cada uno en una etapa distinta. Contraseña de los usuarios demo: <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[12px]">Licita2026!Dev</code> (o la de tu <code className="font-mono text-[12px]">.env</code>); correos: <code className="font-mono text-[12px]">requirente@</code>, <code className="font-mono text-[12px]">tecnico@</code>, <code className="font-mono text-[12px]">juridico@</code>, <code className="font-mono text-[12px]">autoridad@</code>, <code className="font-mono text-[12px]">control@</code> y <code className="font-mono text-[12px]">admin@demo.local</code>.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {ESCENARIOS.map((e) => {
          const p = por(e.folio);
          return (
            <Card key={e.folio} className="flex flex-col gap-2 p-5">
              <div className="flex items-start justify-between gap-2">
                <div><div className="font-mono text-[12px] text-muted">{e.folio}/2026</div><div className="text-[15px] font-semibold leading-snug">{p?.titulo ?? '—'}</div></div>
              </div>
              <p className="flex-1 text-[13px] leading-relaxed text-ink-2">{e.que}</p>
              {p && <Link to={`/procedimientos/${p.id}`} className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">Abrir <ArrowRight size={14} aria-hidden /></Link>}
            </Card>
          );
        })}
      </div>
      <p className="mt-4 flex items-start gap-2 text-[12px] text-muted"><Users size={14} className="mt-0.5 shrink-0" aria-hidden />Si no ves un procedimiento, tu rol no tiene acceso a ellos (por ejemplo el Administrador). Para volver a dejar la demostración como al inicio: <code className="font-mono">npm run demo:reiniciar</code>.</p>
    </>
  );
}
