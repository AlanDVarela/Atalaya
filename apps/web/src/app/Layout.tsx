import type { Permiso } from '@licitaia/shared';
import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AsistenteFlotante } from '../components/AsistenteFlotante';
import { Inactividad } from '../components/Inactividad';
import { Avatar, Logo, Menu } from '../components/ui';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';

const ITEMS: { to: string; label: string; permiso?: Permiso }[] = [
  { to: '/panel', label: 'Panel' },
  { to: '/solicitudes', label: 'Solicitudes de compra', permiso: 'procedimiento:ver' },
  { to: '/admin', label: 'Administración', permiso: 'usuarios:gestionar' },
  { to: '/consumo-ia', label: 'Consumo IA', permiso: 'ia:uso' },
  { to: '/bitacora', label: 'Bitácora', permiso: 'bitacora:ver' },
];

const pildora = ({ isActive }: { isActive: boolean }) =>
  `relative inline-flex h-14 shrink-0 items-center px-3.5 text-[14px] font-medium transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:origin-left after:bg-primary after:transition-transform after:duration-300 ${isActive ? 'text-ink after:scale-x-100' : 'text-ink-2 after:scale-x-0 hover:bg-surface-2 hover:text-ink hover:after:scale-x-100'}`;

/** Barra superior flotante en píldora (DESIGN.md §3). Solo se muestran los ítems que el rol puede usar. */
export function Layout({ children }: { children: ReactNode }) {
  const { usuario, puede, salir } = useAuth();
  const nav = useNavigate();
  return (
    <div className="relative min-h-screen">
      <div className="rejilla pointer-events-none absolute inset-x-0 top-0 h-[480px]" aria-hidden />
      <header className="sticky top-0 z-30 px-3 pt-3 md:px-6 md:pt-4">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 rounded-sm bg-card/90 px-4 shadow-nav backdrop-blur-md">
          <Logo />
          <nav aria-label="Principal" className="mx-2 hidden h-14 flex-1 items-center justify-center md:flex">
            {ITEMS.filter((i) => !i.permiso || puede(i.permiso)).map((i) => (
              <NavLink key={i.to} to={i.to} className={pildora}>{i.label}</NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <div className="hidden text-right leading-tight sm:block">
              <div className="text-[13px] font-medium">{usuario?.nombre}</div>
              <div className="text-[11px] text-muted">{ROL_ETIQUETA[usuario?.rol ?? ''] ?? usuario?.rol}</div>
            </div>
            {usuario && <Avatar usuario={usuario} />}
            <Menu etiqueta="Cuenta" acciones={[{ label: 'Ajustes', onClick: () => nav('/ajustes') }, { label: 'Ayuda', onClick: () => nav('/ayuda') }, { label: 'Cerrar sesión', onClick: () => void salir(), peligro: true }]} />
          </div>
        </div>
        {/* En pantallas chicas la navegación pasa a una fila desplazable. */}
        <nav aria-label="Principal (móvil)" className="mx-auto mt-2 flex max-w-[1200px] overflow-x-auto border border-sep bg-card/90 md:hidden">
          {ITEMS.filter((i) => !i.permiso || puede(i.permiso)).map((i) => (
            <NavLink key={i.to} to={i.to} className={pildora}>{i.label}</NavLink>
          ))}
        </nav>
      </header>
      <main className="relative mx-auto max-w-[1200px] px-4 pb-12 pt-8 md:px-6 md:pt-10">
        <div className="fade-in">{children}</div>
      </main>
      {puede('ia:usar') && <AsistenteFlotante />}
      <Inactividad />
    </div>
  );
}
