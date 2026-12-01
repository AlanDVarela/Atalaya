<p align="center">
  <img src="apps/web/public/atalaya-logo.png" alt="Atalaya" height="72">
</p>

<p align="center"><strong>Apoyo documental para las compras públicas de Jalisco</strong><br>
Una sola captura, tres documentos, revisión humana en cada etapa y un registro que no se puede alterar.</p>

<p align="center">
  <a href="docs/presentacion/index.html">Presentación interactiva</a> ·
  <a href="docs/GUION_VIDEO.md">Guion del video</a> ·
  <a href="docs/CONTROLES_GOBIERNO.md">Controles de gobierno</a> ·
  <a href="docs/ARQUITECTURA_AWS.md">AWS</a>
</p>

> Proyecto integrador (ITESO, 3H04A). Nombre de trabajo en el reporte técnico: *LicitaIA Jalisco*. **El MVP corre hoy en local** (Docker Compose); la nube es el siguiente paso.

## La problemática

Los documentos de una contratación pública (anexos técnicos, dictámenes, fallos) se arman a mano entre varias áreas —requirente, técnica, administrativa y jurídica— con formatos, hojas de cálculo y correos. Eso produce:

- **Omisiones**: un dato obligatorio que nadie notó hasta que ya salió la convocatoria.
- **Inconsistencias**: fechas, cantidades o requisitos que no coinciden entre el anexo, la portada y el calendario.
- **Formatos distintos** según el área y la dependencia.
- **Poca trazabilidad**: es difícil saber quién decidió qué, cuándo y con qué fundamento.

La mayoría de las herramientas disponibles sirven a los proveedores que quieren ganar licitaciones; casi ninguna al **lado comprador**, que es el que redacta los documentos.

## Qué es Atalaya

Una plataforma **interna** (para personal de una dependencia, no para la ciudadanía) en la que se captura una sola vez lo que se necesita comprar y Atalaya:

1. **Guía la captura** en 5 pasos, con una lista de pendientes en orden y validación en tiempo real con reglas fijas.
2. **Permite capturar con IA**: la persona cuenta lo que necesita y **Claude** propone los datos del formulario y le pregunta, una cosa a la vez, lo que falta.
3. **Genera los documentos** en el formato estándar: Portada, Calendario y Anexo técnico, con marca BORRADOR (Word y PDF).
4. **Lleva la autorización**: revisión técnica → jurídica → autoridad, con barra de etapas y rechazo con motivo.
5. **Registra todo** en una bitácora de solo adición con cadena de hashes SHA-256.

**Principio: apoyo, no sustitución.** Todo sale como *borrador* hasta que una persona competente lo autoriza. Las reglas de validación son deterministas. La IA solo **propone** (captura, lectura de PDF, respuestas con citas): nunca guarda, aprueba, valida ni decide si algo cumple.

## La aplicación

| | |
| --- | --- |
| ![Inicio de sesión](docs/capturas/01-login.png)<br>**Inicio de sesión.** Cuentas creadas por el administrador; términos y privacidad aceptados por versión. | ![Panel](docs/capturas/02-panel.png)<br>**Panel del área requirente.** Solicitudes con su estado, clasificación y el paso que sigue. |
| ![Nueva solicitud](docs/capturas/03-nueva-solicitud.png)<br>**Nueva solicitud.** Título, captura manual o con IA, y documentos de bases opcionales. | ![Captura con IA](docs/capturas/04-captura-ia.png)<br>**Captura con IA.** Conversación con Claude; a la derecha, lo que lleva el formulario. |
| ![Captura manual](docs/capturas/05-captura-manual.png)<br>**Captura manual.** La lista de pendientes de cada paso, en orden, a la izquierda. | ![Documentos](docs/capturas/06-documentos.png)<br>**Documentos.** Los tres en cuadrícula, con su etapa, para ver cómo van. |
| ![Documento ampliado](docs/capturas/07-documento-ampliado.png)<br>**Un documento ampliado**, con versión, Word, PDF y las acciones del flujo. | ![Asistente](docs/capturas/08-asistente.png)<br>**Asistente.** Botón flotante que sabe en qué pantalla estás y responde con citas. |
| ![Confidencial](docs/capturas/09-confidencial.png)<br>**Información confidencial.** Aviso, marca de agua y descarga con confirmación. | ![Ayuda](docs/capturas/10-ayuda.png)<br>**Ayuda.** Qué es Atalaya y cómo se usa. |
| ![Ajustes](docs/capturas/11-ajustes-seguridad.png)<br>**Ajustes.** Seguridad, sesiones, dispositivos, notificaciones y derechos ARCO. | ![Bitácora](docs/capturas/12-bitacora.png)<br>**Bitácora.** Eventos con verificación de integridad de la cadena. |
| ![Panel del administrador](docs/capturas/13-admin-panel.png)<br>**Administrador.** Estado de cuentas y accesos; no ve el contenido de las solicitudes. | ![Usuarios](docs/capturas/14-admin-usuarios.png)<br>**Usuarios, áreas, roles y trámites.** |

> Capturas reales del MVP en local con datos de demostración. Se regeneran con [`docs/capturas/capturar.mjs`](docs/capturas/capturar.mjs).

## Cómo fluye la información

<p align="center"><img src="docs/diagramas/flujo-solicitud.png" alt="Flujo de una solicitud de compra" width="100%"></p>

El flujo completo, con diagramas **interactivos** (elige un recorrido y mira viajar los datos entre la persona, la web, la API, la base de datos, Claude y la bitácora), está en la [**presentación interactiva**](docs/presentacion/index.html). Ábrela con el navegador (`open docs/presentacion/index.html`); no necesita servidor.

## IA con Claude

Modelo `claude-haiku-5-5` (SDK de Anthropic) detrás de la interfaz `ProveedorIA`; hay una versión de prueba (`mock`) sin internet.

| Uso | Qué hace | Dónde |
| --- | --- | --- |
| **Captura con IA** | Conversa, propone los datos del formulario y pregunta por lo primero que falta (la lista de pendientes la calcula el servidor, no el modelo). | `EntrevistaIaService`, `/solicitudes/:id/captura-ia` |
| **Documentos de apoyo** | Lee PDF (texto nativo u OCR en español) y propone los datos de los 5 pasos. | `ImportacionIaService` |
| **Asistente** | Responde preguntas con los datos de **su dependencia** y cita la fuente; sabe en qué pantalla está. Búsqueda por palabras (RAG de texto completo en PostgreSQL), todavía no semántica. | `AsistenteGeneralService`, `IndiceRagService` |

**Reglas que la propia plataforma hace cumplir:**

- La IA **solo propone**: lo que devuelve queda como *propuesta* («Sugerido por la IA») hasta que una persona revisa y guarda.
- **Aislada por dependencia y por rol**: solo lee datos de la dependencia de quien pregunta; el administrador no ve contenido.
- **Tope de gasto** (`IA_TOPE_USD`): antes de cada llamada se reserva su costo máximo; si pasaría del tope, se bloquea. Límite diario de mensajes por persona.
- La llave de la API vive **solo en el servidor**; los errores no revelan datos.
- **Bitácora de cada uso con metadatos solamente** (ni lo que se escribió ni lo que se respondió).
- Las **alertas y validaciones son reglas fijas**, no IA.

El consumo (llamadas, tokens y costo estimado) se ve en *Consumo IA* para el administrador y control interno. Los precios salen de [`precios-ia.json`](apps/api/src/config/precios-ia.json) y **hay que confirmarlos** contra la página de precios de Anthropic ([PENDIENTES_IA.md](docs/PENDIENTES_IA.md)).

## Controles de sistema gubernamental

Roles con mínimo privilegio, bitácora encadenada, clasificación de la información (pública, reservada, confidencial), sesión segura con cierre por inactividad, aceptación versionada de términos y aviso de privacidad, y Ajustes con sesiones, preferencias y derechos ARCO. Lo que es **simulado** (segundo factor, notificaciones, flujo de atención de trámites) y lo que falta para producción está en [**docs/CONTROLES_GOBIERNO.md**](docs/CONTROLES_GOBIERNO.md). Los textos legales son **borrador** con marcadores `[POR DEFINIR]` para Jurídico y Transparencia.

## Alcance del MVP

Un solo tipo de procedimiento: **licitación pública de bienes y servicios generales**.

| Funciona hoy | Simulado o limitado | Sigue |
| --- | --- | --- |
| Captura guiada en 5 pasos, validación en vivo, borrador automático y lista de pendientes | Segundo factor (MFA): obligatorio en pantalla, sin segundo código aún | Matriz comparativa, dictamen técnico y proyecto de fallo |
| Captura con IA y lectura de PDF (OCR) | Dispositivos, notificaciones y derechos ARCO (se registran, sin flujo de atención) | Padrón de proveedores y más tipos de procedimiento |
| Portada, Calendario y Anexo técnico con marca BORRADOR (Word y PDF) | Textos legales en borrador | Bases generales y anexos 2 a 15 (con textos aprobados por Derecho) |
| Revisión técnica, jurídica y autoridad, con rechazo con motivo | Matriz y dictamen: existen en el servidor, la interfaz los oculta | Búsqueda semántica (embeddings + `pgvector`) |
| Asistente con citas y contexto de pantalla | Búsqueda del asistente por palabras | MFA real (TOTP) y SSO institucional |
| Roles, aislamiento por dependencia, bitácora con hash, clasificación, inactividad | | Despliegue en AWS y piloto en modo sombra |
| Administración: usuarios, áreas, fotos, trámites y consumo de IA | | |

Roles: área requirente, técnica, jurídica, autoridad, control interno y administrador ([permisos](packages/shared/src/permisos.ts)).

## Arquitectura

### Hoy: en local con Docker Compose

Todo corre con **Docker Compose**; no hace falta nada en la nube. La IA va en modo **mock** por defecto (ninguna llamada a internet); con `IA_MODO=real` y una llave usa Claude.

<p align="center"><img src="docs/diagramas/arquitectura-local.png" alt="Arquitectura local con Docker Compose" width="100%"></p>

**Pila.** React 18 + Vite + Tailwind 4 · Express + Prisma + Zod · PostgreSQL 16 con `pgvector` · s3mock · Tesseract + poppler · Claude Haiku (opcional). El monorepo tiene `apps/web`, `apps/api` y `packages/shared` (esquemas, permisos, plantillas y la lista de pendientes compartidos).

### Después: en AWS (propuesta, no implementada)

Nada de esto está desplegado. Es la propuesta para el piloto: el **mismo contenedor** de la API en **ECS Fargate**, **RDS** para PostgreSQL, **S3** para documentos y para la web (con **CloudFront** y **WAF**), secretos en **Secrets Manager**, un **worker** de OCR aparte y **Bedrock** o la API de Anthropic para la IA. El código ya es portable: solo cambian variables de entorno.

<p align="center"><img src="docs/diagramas/arquitectura-aws.png" alt="Arquitectura propuesta en AWS" width="100%"></p>

| Capacidad | Hoy (Docker) | En AWS |
| --- | --- | --- |
| Base de datos | Postgres + pgvector | Amazon RDS for PostgreSQL |
| Archivos | s3mock | Amazon S3 |
| Secretos | `.env` | AWS Secrets Manager |
| IA | API de Anthropic o mock | Anthropic directa **o** Amazon Bedrock |
| OCR | proceso en la API | segunda tarea Fargate (misma imagen) |
| Web | Vite | S3 + CloudFront |

Detalle, costos orientativos y camino de migración: [docs/ARQUITECTURA_AWS.md](docs/ARQUITECTURA_AWS.md). Íconos: [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/) (ver [docs/diagramas/README.md](docs/diagramas/README.md)).

## Cómo correrlo

```bash
cp .env.example .env     # ya hay un .env de desarrollo; edítalo si quieres
npm run up               # = docker compose up --build
```

| Servicio | URL |
| --- | --- |
| Web (SPA) | http://localhost:5173 |
| API | http://localhost:3100/api/health |
| S3 simulado (s3mock) | http://localhost:9090 · bucket `licitaia-docs` |
| Postgres | `localhost:5433` |
| Redis | `localhost:6380` (levantado, sin uso todavía) |

### Usuarios de prueba

No hay registro público: **los usuarios los crea un ADMIN**. El seed crea el primer ADMIN desde `ADMIN_EMAIL` y `ADMIN_PASSWORD_INICIAL` (contraseña temporal: se obliga a cambiarla, mínimo 12 caracteres). Con `SEED_DEMO=true` se crean usuarios de demostración (contraseña `SEED_PASSWORD`):

| Rol | Correo |
| --- | --- |
| Área requirente | requirente@demo.local |
| Área técnica | tecnico@demo.local |
| Área jurídica | juridico@demo.local |
| Autoridad | autoridad@demo.local |
| Control interno | control@demo.local |
| Administrador | admin@demo.local |

También se crean **seis solicitudes de ejemplo** en distintas etapas; `npm run demo:reiniciar` las deja como al inicio. En el primer inicio de sesión cada persona debe aceptar los términos de uso y el aviso de privacidad.

### Cómo probarlo

1. Entra como **requirente** → *Nueva solicitud* → elige **Captura con IA** (o manual) y sube, si quieres, un PDF de [docs/ejemplos-bases/](docs/ejemplos-bases/) como documento de bases.
2. Revisa lo que la IA propuso en el formulario (lista de pendientes a la izquierda) y pulsa **Guardar** en cada paso.
3. En **Documentos** genera Portada, Calendario y Anexo técnico, amplíalos y envíalos a revisión; aprueba como técnico, jurídico y autoridad.
4. Entra como **control interno** → *Bitácora* y verifica la cadena de hashes.
5. Abre el **asistente** (botón de abajo a la derecha) y pregunta: «¿Qué le falta por capturar a esta solicitud?».

### Comandos

```bash
npm run logs     # logs de api y web
npm run reset    # baja todo y borra volúmenes (BD limpia)
npm test         # pruebas de la API (149)
npm run typecheck
```

Las pruebas usan una base aparte que se crea y migra sola. Cubren sesión y roles, aislamiento por dependencia, captura, borrador, documentos, flujo, asistente, OCR, proveedor de IA, aceptación legal, sesiones y clasificación. Las migraciones de Prisma están en `apps/api/prisma/migrations` y se aplican al arrancar.

### IA, OCR y almacenamiento

- `IA_MODO=mock` (por defecto) o `real` con `ANTHROPIC_API_KEY` (solo vive en el backend); `IA_TOPE_USD` fija el tope de gasto.
- Archivos detrás de `StorageService`: `STORAGE_DRIVER=disk`, `s3` con s3mock en local o AWS S3 sin `S3_ENDPOINT`. El proveedor de IA va detrás de `ProveedorIA`.

## Siguientes pasos

**Producto**
- [ ] Bases generales y anexos 2 a 15 (necesitan los textos aprobados por Derecho).
- [ ] Reactivar la **matriz comparativa** y el **dictamen técnico** (el servidor ya los tiene) y agregar el **proyecto de fallo**.
- [ ] Consulta del padrón de proveedores (**RUPC**) por la vía que autorice la autoridad.
- [ ] Calendario de plazos con notificaciones por correo y comparación entre versiones.
- [ ] Más tipos de procedimiento (invitación a cuando menos tres personas, adjudicación directa).
- [ ] Búsqueda semántica en el asistente.

**Validación**
- [ ] **Etapa A:** maqueta con 20–30 expedientes públicos del SECG para medir exactitud de extracción y de citas.
- [ ] **Etapa B:** piloto en modo sombra con una dependencia (12 semanas) y las métricas del reporte.
- [ ] Revisión jurídica de reglas, plantillas y textos legales; evaluación de impacto en protección de datos.

**Seguridad y plataforma** ([lista completa](docs/PENDIENTES_SEGURIDAD.md))
- [ ] Segundo factor (TOTP) y SSO con OIDC; invitación por correo de un solo uso.
- [ ] Prueba de penetración y revisión de roles, bitácora y carga de archivos por Ciberseguridad.
- [ ] Respaldo y restauración probados; política de retención de la bitácora.

**Despliegue**
- [ ] Terraform o CDK para dev; imagen en ECR y API en Fargate contra RDS y S3.
- [ ] Decidir Anthropic directa o Bedrock y la región (residencia de datos, con Derecho).
- [ ] Frontend en S3 + CloudFront con dominio y ACM; GitHub Actions con OIDC.
- [ ] Piloto → producción.

## Video y presentación

- **Presentación interactiva:** [docs/presentacion/index.html](docs/presentacion/index.html), con los diagramas animados del flujo de información, la arquitectura (local ⇄ AWS), la IA, la revisión y la bitácora.
- **Video de presentación (2 min):** el problema, cómo funciona, la captura con IA con Claude, los controles y el alcance del MVP, con voz en off y subtítulos en español. **El archivo no se versiona** (pesa unos 18 MB): se comparte por enlace y se regenera con [docs/video/fuente/](docs/video/fuente/).

  ![Miniatura del video de presentación de Atalaya](docs/video/atalaya-presentacion-completo.jpg)

  Guion: [docs/GUION_VIDEO.md](docs/GUION_VIDEO.md) · [texto para compartir](docs/video/atalaya-presentacion-completo.txt).

## Más documentación

- [DESIGN.md](DESIGN.md): guía de diseño de la interfaz (esquinas rectas, etiquetas con ícono, cuadrículas).
- [docs/CONTROLES_GOBIERNO.md](docs/CONTROLES_GOBIERNO.md): controles de gobierno, qué es simulado y qué falta.
- [docs/PLAN_MVP.md](docs/PLAN_MVP.md), [docs/PENDIENTES_IA.md](docs/PENDIENTES_IA.md), [docs/PENDIENTES_SEGURIDAD.md](docs/PENDIENTES_SEGURIDAD.md), [docs/ARQUITECTURA_AWS.md](docs/ARQUITECTURA_AWS.md).
- [Reporte técnico 3H04A](docs/3H04A_PROYECTOINTEGRADOR_ALFONSO.docx.md): secciones 4.1 y 4.2 actualizadas con el prototipo actual.
