import type { Permiso } from '@licitaia/shared';
import { LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Logo, Menu } from '../components/ui';
import { ROL_ETIQUETA, useAuth } from '../lib/auth';

const ITEMS: { to: string; label: string; permiso?: Permiso }[] = [
  { to: '/panel', label: 'Panel' },
  { to: '/procedimientos', label: 'Procedimientos', permiso: 'procedimiento:ver' },
  { to: '/asistente', label: 'Asistente', permiso: 'ia:usar' },
  { to: '/alertas', label: 'Alertas', permiso: 'procedimiento:ver' },
  { to: '/cambios', label: 'Cambios', permiso: 'procedimiento:ver' },
  { to: '/usuarios', label: 'Usuarios', permiso: 'usuarios:gestionar' },
  { to: '/consumo-ia', label: 'Consumo IA', permiso: 'ia:uso' },
  { to: '/bitacora', label: 'Bitácora', permiso: 'bitacora:ver' },
  { to: '/guia', label: 'Guía' },
];

const pildora = ({ isActive }: { isActive: boolean }) =>
  `inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[14px] font-medium transition ${isActive ? 'border border-sep bg-bg text-ink' : 'border border-transparent text-ink-2 hover:bg-surface-2'}`;

/** Barra superior flotante en píldora (DESIGN.md §3). Solo se muestran los ítems que el rol puede usar. */
export function Layout({ children }: { children: ReactNode }) {
  const { usuario, puede, salir } = useAuth();
  const inicial = (usuario?.nombre ?? '?').trim().charAt(0).toUpperCase();
  return (
    <div className="relative min-h-screen">
      <div className="rejilla pointer-events-none absolute inset-x-0 top-0 h-[480px]" aria-hidden />
      <header className="sticky top-0 z-30 px-3 pt-3 md:px-6 md:pt-4">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 rounded-full bg-card/85 px-4 shadow-nav backdrop-blur-md">
          <Logo />
          <nav aria-label="Principal" className="mx-2 hidden flex-1 items-center justify-center gap-1 md:flex">
            {ITEMS.filter((i) => !i.permiso || puede(i.permiso)).map((i) => (
              <NavLink key={i.to} to={i.to} className={pildora}>{i.label}</NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <div className="hidden text-right leading-tight sm:block">
              <div className="text-[13px] font-medium">{usuario?.nombre}</div>
              <div className="text-[11px] text-muted">{ROL_ETIQUETA[usuario?.rol ?? ''] ?? usuario?.rol}</div>
            </div>
            <div className="grid size-8 place-items-center rounded-full bg-primary text-[13px] font-semibold text-white" aria-hidden>{inicial}</div>
            <Menu etiqueta="Cuenta" acciones={[{ label: 'Cerrar sesión', onClick: () => void salir() }]} />
          </div>
        </div>
        {/* En pantallas chicas la navegación pasa a una fila desplazable. */}
        <nav aria-label="Principal (móvil)" className="mx-auto mt-2 flex max-w-[1200px] gap-1 overflow-x-auto md:hidden">
          {ITEMS.filter((i) => !i.permiso || puede(i.permiso)).map((i) => (
            <NavLink key={i.to} to={i.to} className={pildora}>{i.label}</NavLink>
          ))}
        </nav>
      </header>
      <main className="relative mx-auto max-w-[1200px] px-4 pb-12 pt-8 md:px-6 md:pt-10">
        <div className="fade-in">{children}</div>
      </main>
    </div>
  );
}
