import { useQuery } from '@tanstack/react-query';
import { Maximize2, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { matchPath, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api, type ProcedimientoDetalle } from '../lib/api';
import { ChatAsistente, type ContextoPantalla } from '../pages/AsistenteGeneral';

export const EVENTO_ABRIR_ASISTENTE = 'atalaya:abrir-asistente';
const PASO: Record<string, string> = { generales: 'Datos generales', partidas: 'Partidas', requisitos: 'Requisitos', fechas: 'Fechas', portada: 'Portada y calendario' };

/**
 * Asistente de IA siempre a la mano: botón abajo a la derecha que abre un chat. Sabe en qué pantalla está la persona
 * (y en qué paso de la captura) para contestar «¿qué pongo aquí?» sin que tenga que explicarlo.
 */
export function AsistenteFlotante() {
  const { pathname, search, state } = useLocation();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [yaAbrio, setYaAbrio] = useState(false); // se monta al abrir por primera vez y se conserva: una respuesta en curso no se pierde al cerrar

  const captura = matchPath('/solicitudes/:id/cuestionario/:paso', pathname);
  const solicitud = matchPath('/solicitudes/:id', pathname);
  const solicitudId = captura?.params.id ?? solicitud?.params.id;
  const proc = useQuery({ queryKey: ['procedimiento', solicitudId], queryFn: () => api<ProcedimientoDetalle>(`/procedimientos/${solicitudId}`), enabled: !!solicitudId });

  const contexto: ContextoPantalla =
    captura ? { pantalla: 'captura', paso: captura.params.paso }
    : solicitud ? { pantalla: sp.get('tab') === 'documentos' ? 'documentos' : 'solicitud' }
    : pathname.startsWith('/solicitudes') ? { pantalla: 'solicitudes' }
    : pathname.startsWith('/panel') ? { pantalla: 'panel' }
    : { pantalla: 'otra' };
  const dondeEstas = [proc.data?.folio, contexto.paso ? PASO[contexto.paso] : undefined].filter(Boolean).join(', ');

  const abrir = () => { setYaAbrio(true); setAbierto(true); };
  useEffect(() => {
    window.addEventListener(EVENTO_ABRIR_ASISTENTE, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_ASISTENTE, abrir);
  }, []);
  useEffect(() => {
    if (!abierto) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [abierto]);

  // En pantalla completa el botón es «cerrar»: vuelve a donde estabas.
  if (pathname.startsWith('/asistente')) {
    const desde = (state as { desde?: string } | null)?.desde ?? '/panel';
    return (
      <button onClick={() => nav(desde)} aria-label="Cerrar el asistente y volver" title="Cerrar y volver"
        className="fixed bottom-5 right-4 z-40 grid size-14 place-items-center rounded-full bg-primary text-white shadow-card-hover transition hover:scale-105 hover:bg-primary-hover sm:right-6"><X size={22} aria-hidden /></button>
    );
  }
  return (
    <>
      {yaAbrio && (
        <div role="dialog" aria-label="Asistente de Atalaya" aria-hidden={!abierto} hidden={!abierto}
          className={`fade-in fixed right-3 z-40 flex h-[min(640px,calc(100dvh-7rem))] w-[min(420px,calc(100vw-1.5rem))] flex-col rounded-2xl border border-sep bg-bg p-3 shadow-card-hover bottom-24 sm:right-5`}>
          <div className="mb-2 flex shrink-0 items-center gap-2">
            <span className="grid size-7 place-items-center rounded-full bg-primary text-white" aria-hidden><Sparkles size={14} /></span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="text-[14px] font-semibold">Asistente</div>
              {dondeEstas && <div className="truncate text-[11px] text-muted" title="El asistente sabe dónde estás">Estás en: {dondeEstas}</div>}
            </div>
            <button onClick={() => { setAbierto(false); nav('/asistente', { state: { desde: pathname + search } }); }} aria-label="Abrir en pantalla completa" title="Pantalla completa" className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-ink"><Maximize2 size={15} aria-hidden /></button>
            <button onClick={() => setAbierto(false)} aria-label="Cerrar el asistente" title="Cerrar (Esc)" className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-ink"><X size={16} aria-hidden /></button>
          </div>
          <div className="min-h-0 flex-1"><ChatAsistente panel solicitudId={solicitudId} contexto={contexto} onNavegar={() => setAbierto(false)} /></div>
        </div>
      )}
      <button onClick={() => (abierto ? setAbierto(false) : abrir())} aria-label={abierto ? 'Cerrar el asistente' : 'Abrir el asistente de IA'} aria-expanded={abierto} title="Asistente de IA"
        className={`fixed right-4 z-40 grid size-14 place-items-center rounded-full bg-primary text-white shadow-card-hover transition hover:scale-105 hover:bg-primary-hover sm:right-6 bottom-5`}>
        {abierto ? <X size={22} aria-hidden /> : <Sparkles size={22} aria-hidden />}
      </button>
    </>
  );
}
