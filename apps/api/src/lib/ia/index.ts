import { env } from '../../config/env';
import { ClaudeProveedor } from './ClaudeProveedor';
import { MockProveedor } from './MockProveedor';
import type { ProveedorIA } from './ProveedorIA';

let instancia: ProveedorIA | undefined;
/** IA_MODO=mock no hace ninguna llamada de red. */
export const proveedorIA = (): ProveedorIA =>
  (instancia ??= env.IA_MODO === 'real' ? new ClaudeProveedor(env.ANTHROPIC_API_KEY) : new MockProveedor());
