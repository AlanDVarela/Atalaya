import { Clock } from 'lucide-react';
import { Card, EmptyState, LargeTitle } from '../components/ui';

export function Pendiente({ titulo, sub }: { titulo: string; sub: string }) {
  return (
    <>
      <LargeTitle sub={sub}>{titulo}</LargeTitle>
      <Card>
        <EmptyState
          titulo="Disponible en la siguiente iteración"
          texto="Esta sección se construirá sobre la base de acceso y roles que ya está lista."
          accion={<span className="grid size-10 place-items-center rounded-lg bg-surface-2 text-muted"><Clock size={20} aria-hidden /></span>}
        />
      </Card>
    </>
  );
}
