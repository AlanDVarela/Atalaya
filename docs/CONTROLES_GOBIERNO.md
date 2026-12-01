# Controles de sistema gubernamental

Qué tiene Atalaya para una app de uso interno de gobierno, qué es **simulado** (mock) y qué falta para producción. Todo texto legal es **BORRADOR – validar con área jurídica y unidad de transparencia**.

## Lo que existe

| Control | Dónde | Estado |
| --- | --- | --- |
| Roles con mínimo privilegio (6 roles) | `packages/shared/src/permisos.ts`, `requierePermiso` en cada ruta | Real. El servidor es la autoridad; la interfaz solo oculta. |
| Bitácora de auditoría de solo adición | `BitacoraService`, tabla `Bitacora` (encadenada con SHA-256) | Real. Vista en **Bitácora** (Control interno y Administrador). |
| Eventos auditados | inicio/cierre de sesión, cierre por inactividad, consultas de solicitudes (una cada 10 min por persona y solicitud), modificaciones, descargas de archivos, propuestas y documentos, cambios de clasificación, de rol y de cuenta, uso de IA | Real |
| Sesiones activas y cierre remoto | Ajustes → Seguridad | Real (sobre las sesiones de refresh) |
| Cierre de sesión por inactividad | `Inactividad.tsx`; política `INACTIVIDAD_MINUTOS` (15 por omisión) | Real en el navegador; aviso 60 s antes. La persona no lo cambia. |
| Aceptación de términos y aviso de privacidad, por versión | `AceptacionLegal`, `LEGAL` en `packages/shared`; pantalla `/aceptar-terminos` | Real. Cambiar la versión obliga a aceptar otra vez. El servidor bloquea con `LEGAL_PENDIENTE`. |
| Páginas legales (términos, aviso corto e integral) | `/legal/terminos`, `/legal/privacidad` (públicas) | Texto de trabajo con `[POR DEFINIR]` |
| Clasificación de la información (pública, reservada, confidencial) | `Procedimiento.clasificacion`; indicador en lista, solicitud y captura | Real el dato y la bitácora. |
| Comportamiento de lo **confidencial** | `Clasificacion.tsx` | Aviso permanente, marca de agua con correo y hora, sin copiar, sin menú contextual, sin impresión desde pantalla, confirmación al descargar o imprimir. Es un **disuasivo**: no impide una captura de pantalla. |
| Ajustes (cuenta, seguridad, dispositivos, notificaciones, accesibilidad e idioma, ayuda y soporte, mis datos) | `pages/Ajustes.tsx` | Mixto, ver abajo |
| Errores sin datos sensibles | `errorHandler` (mensaje genérico en 500; el log solo trae tipo y código), `ErrorBoundary` en la web | Real |
| Secretos | Solo variables de entorno (`.env`, no versionado) | Real; ver «Para producción» |

## Lo que es simulado

- **MFA:** se muestra como obligatoria y no desactivable, pero **no pide un segundo código** al entrar.
- **Dispositivos vinculados:** se deducen de las sesiones de 30 días (navegador y sistema). No hay registro formal de equipos autorizados.
- **Notificaciones:** se guardan las preferencias; **no se envía ningún aviso**.
- **Derechos ARCO, incidentes y soporte:** se registran con folio (`TramiteUsuario`) y el administrador los ve en Administración → Trámites; **no hay flujo de atención ni plazos**.
- **Mesa de ayuda y contactos:** `[POR DEFINIR]`.
- **Idioma:** solo español (México).

## Decisiones a validar con tu equipo

**Jurídico y transparencia**
- Dependencia responsable, domicilio, base legal y normativa aplicable (no se citan leyes ni artículos).
- Criterios para clasificar (pública, reservada, confidencial) y quién puede cambiarlos. Hoy: el área requirente; por omisión una solicitud nueva es **reservada**.
- Plazos de conservación de la bitácora y de las sesiones; plazo de respuesta de derechos ARCO.
- **Transferencia a un proveedor de IA:** cuando se usa la IA, el texto escrito y los documentos de la solicitud se envían al proveedor del modelo. El aviso de privacidad lo dice con `[POR DEFINIR]`; hay que decidir proveedor, país y contrato, y si se permite IA con información **confidencial**.
- BYOD: qué se permite en equipos personales.
- Si la fotografía de perfil y la IP (que permite inferir ubicación aproximada) son datos que se deben declarar así.

**Seguridad**
- Tiempo de inactividad (hoy 15 min), y si debe cortarse también en el servidor (hoy el servidor depende del vencimiento del token de acceso, 15 min, y del cierre que dispara el navegador).
- MFA: método (TOTP, SSO institucional).
- Qué consultas deben auditarse (hoy: solicitudes, descargas y exportaciones; no cada lectura de pantalla).

## Para producción (falta)

- MFA real y SSO (`docs/PENDIENTES_SEGURIDAD.md`).
- Secretos en un gestor (p. ej. AWS Secrets Manager) en lugar de `.env`; rotar `JWT_SECRET`. No hay credenciales en el código; las contraseñas de demostración (`SEED_PASSWORD`) y `ADMIN_*` solo se usan al sembrar.
- Cifrado de campos sensibles en la base de datos y `COOKIE_SECURE=true` detrás de HTTPS.
- Flujo real de atención de trámites ARCO e incidentes, con notificación.
- Envío real de notificaciones; registro formal de dispositivos.
- Cierre por inactividad también en el servidor (sesión deslizante con tope).
- Política de retención y respaldo de la bitácora.
- Revisión de Ciberseguridad y prueba de penetración antes de usuarios reales.

## Variables nuevas

- `INACTIVIDAD_MINUTOS` (15): cierre por inactividad.
- `LEGAL_ACEPTACION_OBLIGATORIA` (`true`): exigir la aceptación legal para usar la API.
- `IA_MAX_TOKENS_ENTREVISTA` (4000).
