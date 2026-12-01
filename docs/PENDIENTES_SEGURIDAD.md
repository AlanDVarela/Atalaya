# Pendientes de seguridad

Lo que **no** se hizo en la iteración de autenticación y roles, y debe resolverse antes de probar con usuarios reales. La revisión del equipo de Ciberseguridad (Yael) va antes de cualquier piloto.

## Autenticación

- [ ] **Segundo factor (TOTP).** Hoy solo correo y contraseña. `MFA_REQUIRED` en `.env.example` es un marcador sin efecto.
- [ ] **SSO con OIDC (Google o Microsoft)** para las dependencias que lo pidan. El modelo ya lo permite: `Usuario.proveedor` y la interfaz `AuthProvider` (`apps/api/src/auth/AuthProvider.ts`); falta una implementación por proveedor.
- [ ] **Invitación por correo con enlace de un solo uso**, en lugar de la contraseña temporal que hoy ve el ADMIN. Requiere envío de correo.
- [ ] **Detección de reutilización de refresh tokens y cierre de todas las sesiones.** Hoy un refresh ya usado se rechaza y se registra `REFRESH_REVOCADO`, pero no se cierran las demás sesiones del usuario. `SesionRefresh.reemplazadoPorId` deja el rastro listo.
- [ ] **Política de contraseñas ampliada:** caducidad, historial, verificación contra contraseñas filtradas (p. ej. HIBP). Hoy: mínimo 12 caracteres, máximo 128.
- [ ] **Bloqueo por IP y correo en memoria compartida.** El conteo de fallos vive en Postgres (`IntentoLogin`), bien para una instancia o varias; el límite adicional por IP (`express-rate-limit`) es por proceso.
- [ ] **`trust proxy`.** Detrás de un balanceador o del proxy de Vite, `req.ip` puede ser la IP del proxy y no la del cliente. Configurarlo cuando se defina el despliegue.
- [ ] **Limpieza periódica** de `SesionRefresh` vencidas e `IntentoLogin` antiguos.

## Datos y plataforma

- [ ] **Cifrado de campos sensibles** en la base de datos (más allá del cifrado en reposo del disco).
- [ ] **Gestión de secretos:** `JWT_SECRET` y llaves hoy viven en `.env`. En AWS, Secrets Manager (ver [ARQUITECTURA_AWS.md](ARQUITECTURA_AWS.md)). Definir rotación de `JWT_SECRET`.
- [ ] **WAF** y límites de tasa en el borde.
- [ ] **Cabeceras de seguridad endurecidas.** Hoy `helmet` con valores por defecto; la web (Vite) no manda CSP propia.
- [ ] **Subida de archivos:** análisis de malware y límites por tipo, además del límite de 10 MB y la detección de formato por los primeros bytes que ya existen.
- [ ] **Respaldo y restauración** probados.
- [ ] **Fuentes** (Inter y la serif de acento) autoalojadas en lugar de caer a la tipografía del sistema (ver DESIGN.md §2.2).

## Privacidad y cumplimiento

- [ ] **Aviso de privacidad** y base legal del tratamiento de datos de usuarios y de licitantes. Ya hay un **borrador** con marcadores `[POR DEFINIR]` y aceptación versionada (ver [CONTROLES_GOBIERNO.md](CONTROLES_GOBIERNO.md)); falta la validación jurídica.
- [ ] **Política de retención de la bitácora** (cuánto tiempo, quién la consulta). Hoy es de solo adición y no se borra.
- [ ] **Residencia de datos:** confirmar con Derecho si es válido almacenar fuera de México (ver ARQUITECTURA_AWS.md §5).

## Revisión

- [ ] Revisión de roles, bitácora y carga de archivos por Ciberseguridad (Yael) **antes** de probar con usuarios reales.
- [ ] Prueba de penetración básica del flujo de sesión (cookies, CSRF, fijación y robo de sesión).

## Decisiones tomadas que conviene revisar

- **ADMIN global:** gestiona usuarios de cualquier dependencia. Su propia cuenta pertenece a una dependencia "Administración del sistema".
- **La bitácora de eventos sin dependencia** (inicio de sesión con un correo inexistente) usa una cadena aparte, `SISTEMA`. Del correo intentado solo se guarda su hash.
- **Cada fallo de inicio de sesión se registra** en la bitácora, lo que un atacante podría usar para inflarla. Valorar muestreo o un tope por hora.
- **Cambiar el rol o restablecer la contraseña** de alguien cierra sus sesiones de inmediato (sube `tokenVersion` y revoca los refresh).
