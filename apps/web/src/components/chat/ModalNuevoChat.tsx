import { SquarePen } from 'lucide-react';
import { Button, Modal } from '../ui';

/** Confirmación para empezar un chat nuevo: deja claro qué se borra y qué no. */
export function ModalNuevoChat({ abierto, mensajes, ocupado, onCancelar, onConfirmar }: { abierto: boolean; mensajes: number; ocupado?: boolean; onCancelar: () => void; onConfirmar: () => void }) {
  return (
    <Modal abierto={abierto} titulo="¿Empezar un chat nuevo?" onClose={onCancelar}>
      <div className="flex gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-ink-2" aria-hidden><SquarePen size={20} /></span>
        <div className="space-y-2 text-[14px] leading-relaxed text-ink-2">
          <p>Se <strong className="text-ink">borrará esta conversación</strong> ({mensajes} {mensajes === 1 ? 'mensaje' : 'mensajes'}) y el asistente empezará de cero: <strong className="text-ink">no recordará lo que preguntaste antes</strong>.</p>
          <p className="text-[13px] text-muted">Tus procedimientos, documentos y archivos no se tocan; solo desaparece el historial de este chat.</p>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variante="secondary" onClick={onCancelar}>Cancelar</Button>
        <Button autoFocus disabled={ocupado} onClick={onConfirmar}>{ocupado ? 'Borrando…' : 'Empezar chat nuevo'}</Button>
      </div>
    </Modal>
  );
}
