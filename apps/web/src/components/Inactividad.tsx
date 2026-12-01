import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { olvidarLocal, useAuth } from '../lib/auth';
import { Button, Modal } from './ui';

const EVENTOS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'] as const;

/**
 * Cierre de sesión por inactividad. El tiempo lo fija la política (no la persona). Un minuto antes avisa y deja seguir conectado;
 * al vencer, cierra la sesión (queda en la bitácora) y vuelve al inicio de sesión.
 */
export function Inactividad() {
  const { politicas } = useAuth();
  const limite = politicas.inactividadMinutos * 60_000;
  const aviso = Math.min(60_000, limite / 2);
  const ultima = useRef(Date.now());
  const [restante, setRestante] = useState<number | null>(null);

  useEffect(() => {
    const marcar = () => { if (Date.now() - ultima.current < limite - aviso) ultima.current = Date.now(); }; // con el aviso abierto, solo el botón cuenta
    EVENTOS.forEach((e) => window.addEventListener(e, marcar, { passive: true }));
    const t = setInterval(async () => {
      const inactivo = Date.now() - ultima.current;
      if (inactivo >= limite) {
        clearInterval(t);
        await api('/auth/logout', { method: 'POST', body: { motivo: 'INACTIVIDAD' } }).catch(() => undefined);
        olvidarLocal();
        window.location.assign('/login?motivo=inactividad');
      } else setRestante(inactivo >= limite - aviso ? Math.ceil((limite - inactivo) / 1000) : null);
    }, 1000);
    return () => { EVENTOS.forEach((e) => window.removeEventListener(e, marcar)); clearInterval(t); };
  }, [limite, aviso]);

  return (
    <Modal abierto={restante !== null} titulo="¿Sigues ahí?">
      <p role="alert" className="text-[14px] text-ink-2">Por seguridad, tu sesión se cerrará en <strong className="tabular">{restante} s</strong> por inactividad.</p>
      <div className="mt-5 flex justify-end"><Button autoFocus onClick={() => { ultima.current = Date.now(); setRestante(null); }}>Seguir conectado</Button></div>
    </Modal>
  );
}
