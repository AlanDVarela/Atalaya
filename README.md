<p align="center">
  <img src="apps/web/public/atalaya-logo.png" alt="Atalaya" height="64">
</p>

# Atalaya

**Apoyo documental para las compras públicas de Jalisco.** Atalaya ayuda a las áreas requirentes de una dependencia a preparar el **Anexo técnico, la Portada y el Calendario** de una solicitud de compra, con revisión mientras se escribe, borrador siempre y una bitácora que registra quién hizo qué.

> Proyecto integrador (ITESO). Nombre de trabajo en el reporte técnico: *LicitaIA Jalisco*.

## La idea principal

**El problema.** Los documentos de una contratación pública (anexos técnicos, dictámenes, fallos) se arman a mano entre varias áreas —requirente, técnica, administrativa y jurídica— con formatos, hojas de cálculo y correos. Eso produce **omisiones, inconsistencias, formatos poco estandarizados** y poca trazabilidad de quién decidió qué y con qué fundamento. La mayoría de las herramientas disponibles sirven a los proveedores que quieren ganar licitaciones; casi ninguna al **lado comprador**, que es el que redacta los documentos.

**Lo que hacemos.** Se captura una sola vez lo que se necesita comprar y Atalaya:

1. **Guía la captura** en 5 pasos y **valida en tiempo real** con reglas fijas (fechas en orden, partidas con garantía, registro que termina 10 minutos antes del acto…). Cada alerta lleva a donde se corrige.
2. **Guarda un borrador automático**, aunque el paso esté incompleto.
3. **Genera los documentos** en el formato estándar: Portada, Calendario y Anexo técnico, con marca BORRADOR (Word o PDF).
4. **Lleva la autorización**: revisión técnica → jurídica → autoridad, con barra de estado y rechazo con motivo.
5. **Registra todo** en una bitácora de solo adición con cadena de hashes, consultable por control interno.

**Principio: apoyo, no sustitución.** Todo sale como *borrador* hasta que una persona competente lo autoriza. Las reglas son deterministas; la IA solo ayuda a **leer PDF y precargar datos** y a **responder preguntas citando de dónde sale cada dato**. No adjudica, no emite dictámenes y no decide si algo cumple.

**Hacia dónde vamos.** Primero, hacerlo bien para un tipo de procedimiento (licitación pública de bienes y servicios generales). Después: matriz comparativa de propuestas, dictamen técnico y proyecto de fallo, consulta del padrón de proveedores y más dependencias y municipios de Jalisco. Ver [Siguientes pasos](#siguientes-pasos).

## Video de presentación

[![Video de presentación de Atalaya](docs/video/atalaya-presentacion.jpg)](docs/video/atalaya-presentacion.mp4)

26 s: el problema, cómo ayudamos y hacia dónde vamos ([ver el video](docs/video/atalaya-presentacion.mp4) · [texto para compartir](docs/video/texto-para-compartir.txt)).

## Cómo funciona

<p align="center"><img src="docs/diagramas/flujo-solicitud.png" alt="Flujo de una solicitud de compra" width="100%"></p>

## Estado actual

| Área | Qué hay hoy |
| --- | --- |
| **Alcance** | Solicitud de compra → Anexo técnico, Portada y Calendario. |
| **Captura** | 5 pasos (datos generales, partidas, requisitos, fechas, portada y calendario). Plantillas de especificaciones (cómputo, vehículos). Validación en vivo con el mismo esquema Zod que el servidor, avance por paso y **borrador automático** que se restaura al volver. |
| **Alertas** | Reglas `REQ-001…012` ([motor](apps/api/src/rules/README.md)); en el expediente cada alerta abre el paso donde se corrige. |
| **Documentos** | Portada, Calendario y Anexo técnico en HTML imprimible y Word; versiones comparables; marca BORRADOR hasta autorizar. |
| **Revisión** | Técnica → jurídica → autoridad, con **barra de estado** por documento y rechazo con motivo. |
| **Bases de referencia** | Se suben PDF (texto nativo u **OCR** con Tesseract en español) y la IA **propone** los datos de la captura; nada se guarda hasta que la persona lo revisa. |
| **Asistente** | Chat general con **RAG** (búsqueda de texto completo en PostgreSQL) sobre lo que hay en Atalaya de la dependencia, con citas con enlace. Se puede limitar a una solicitud. |
| **Seguridad** | Cookies `httpOnly`, access token de 15 min y refresh rotatorio de 7 días, CSRF, bloqueo por intentos, roles como datos, **aislamiento por dependencia en cada consulta**, bitácora con hash. |
| **Administración** | Usuarios y roles (el ADMIN no ve solicitudes), consumo de IA con tope de gasto, bitácora. |
| **Fuera de la interfaz hoy** | Propuestas de licitantes, matriz comparativa y dictamen: el backend existe, pero se ocultaron para acotar el MVP. |

Roles: área requirente, técnica, jurídica, autoridad, control interno y administrador ([permisos](packages/shared/src/permisos.ts)).

## Cómo está hoy en local

Todo corre con **Docker Compose**; no hace falta nada en la nube. La IA va en modo **mock** por defecto: ninguna llamada a internet.

<p align="center"><img src="docs/diagramas/arquitectura-local.png" alt="Arquitectura local con Docker Compose" width="100%"></p>

```bash
cp .env.example .env     # ya hay un .env de desarrollo; edítalo si quieres
npm run up               # = docker compose up --build
```

| Servicio | URL |
| --- | --- |
| Web (SPA) | http://localhost:5173 |
| API | http://localhost:3100/api/health |
| S3 simulado (s3mock) | http://localhost:9090 · bucket `licitaia-docs` |
| Postgres | `localhost:5433` (`licitaia` / `licitaia_dev`) |
| Redis | `localhost:6380` (levantado, sin uso todavía) |

**Pila.** React 18 + Vite + Tailwind 4 · Express + Prisma + Zod · PostgreSQL 16 con `pgvector` · s3mock · Tesseract + poppler · Claude Haiku (opcional). El monorepo tiene `apps/web`, `apps/api` y `packages/shared` (esquemas, permisos y plantillas compartidos).

### Usuarios de prueba

No hay registro público: **los usuarios los crea un ADMIN**. El seed crea el primer ADMIN desde `ADMIN_EMAIL` y `ADMIN_PASSWORD_INICIAL` (contraseña temporal: se obliga a cambiarla, mínimo 12 caracteres). Con `SEED_DEMO=true` se crean usuarios de demostración (contraseña `SEED_PASSWORD`, por defecto `Licita2026!Dev`):

| Rol | Correo |
| --- | --- |
| Área requirente | requirente@demo.local |
| Área técnica | tecnico@demo.local |
| Área jurídica | juridico@demo.local |
| Autoridad | autoridad@demo.local |
| Control interno | control@demo.local |
| Administrador | admin@demo.local |

También se crean **seis solicitudes de ejemplo** en distintas etapas. La pestaña **Guía** de la aplicación explica el recorrido; `npm run demo:reiniciar` las deja como al inicio.

### Cómo probarlo

1. Entra como **requirente** → *Solicitudes de compra* → abre una (o crea una nueva) y llena la captura; mira el error en vivo y el borrador.
2. En **Bases de referencia** sube un PDF de [docs/ejemplos-bases/](docs/ejemplos-bases/) y pulsa *Importar a la captura*.
3. En **Documentos** genera Portada, Calendario y Anexo técnico y envíalos a revisión; aprueba como técnico, jurídico y autoridad (la barra de estado avanza).
4. Entra como **control interno** → *Bitácora* y verifica la cadena de hashes.
5. Pregunta en **Asistente**: «¿Qué alertas tiene LPL-001?».

### Comandos

```bash
npm run logs     # logs de api y web
npm run reset    # baja todo y borra volúmenes (BD limpia)
npm test         # pruebas de la API (con docker compose up corriendo)
npm run typecheck
```

Las pruebas usan una base aparte (`licitaia_test`) que se crea y migra sola. Cubren sesión y roles, aislamiento por dependencia, captura, borrador, documentos, flujo, RAG, OCR y proveedor de IA. Las migraciones de Prisma están en `apps/api/prisma/migrations` y se aplican al arrancar.

### IA, OCR y almacenamiento

- `IA_MODO=mock` (por defecto) o `real` con `ANTHROPIC_API_KEY` (solo vive en el backend). Modelo `claude-haiku-5-5`; tope de gasto `IA_TOPE_USD` medido y bloqueado por el backend.
- El RAG es **por palabras, no semántico** (no usa embeddings); `pgvector` ya está en la imagen por si se agrega después. El aislamiento por dependencia se aplica en la consulta.
- Archivos detrás de `StorageService`: `STORAGE_DRIVER=disk`, `s3` con s3mock en local o AWS S3 sin `S3_ENDPOINT`. El proveedor de IA va detrás de `ProveedorIA`.

## Arquitectura propuesta en AWS (no implementada)

Nada de esto está desplegado. Es la propuesta para el piloto: el mismo contenedor de la API en **ECS Fargate**, **RDS** para PostgreSQL, **S3** para documentos y para la web (con **CloudFront** y **WAF**), secretos en **Secrets Manager**, un **worker** de OCR aparte y **Bedrock** o la API de Anthropic para la IA. El código ya es portable: solo cambian variables de entorno.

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

## Siguientes pasos

**Producto**
- [ ] Bases generales y anexos 2 a 15 (necesitan los textos aprobados por Derecho).
- [ ] Reactivar la **matriz comparativa** y el **dictamen técnico** (el backend ya existe) y agregar el **proyecto de fallo**.
- [ ] Consulta del padrón de proveedores (**RUPC**) por la vía que autorice la autoridad.
- [ ] Calendario de plazos con notificaciones por correo, comparación entre versiones y efectos en cascada.
- [ ] Más tipos de procedimiento (invitación a cuando menos tres personas, adjudicación directa).
- [ ] Búsqueda semántica en el asistente (embeddings + `pgvector`).

**Validación**
- [ ] **Etapa A:** maqueta con 20–30 expedientes públicos del SECG para medir exactitud de extracción y de citas.
- [ ] **Etapa B:** piloto en modo sombra con una dependencia (12 semanas) y las métricas del reporte (tiempo ahorrado, observaciones con fuente y responsable, SUS, adopción).
- [ ] Revisión jurídica de reglas y plantillas; evaluación de impacto en protección de datos y aviso de privacidad.

**Seguridad y plataforma** ([lista completa](docs/PENDIENTES_SEGURIDAD.md))
- [ ] Segundo factor (TOTP) y SSO con OIDC; invitación por correo de un solo uso.
- [ ] Prueba de penetración del flujo de sesión y revisión de roles, bitácora y carga de archivos.
- [ ] Respaldo y restauración probados; política de retención de la bitácora.

**Despliegue**
- [ ] Terraform o CDK para dev; imagen en ECR y API en Fargate contra RDS y S3.
- [ ] Decidir Anthropic directa o Bedrock y la región (residencia de datos, con Derecho).
- [ ] Frontend en S3 + CloudFront con dominio y ACM; GitHub Actions con OIDC.
- [ ] Piloto → producción.

## Más documentación

- [DESIGN.md](DESIGN.md) — guía de diseño de la interfaz.
- [docs/PLAN_MVP.md](docs/PLAN_MVP.md) — estructura y plan del MVP.
- [docs_mvp/](docs_mvp/00_LEEME.md) — formato estándar, features, reglas de validación y modelo de datos del MVP.
- [docs/ARQUITECTURA_AWS.md](docs/ARQUITECTURA_AWS.md) — arquitectura propuesta en AWS.
- [docs/diagramas/](docs/diagramas/README.md) — diagramas y cómo regenerarlos.
- [docs/video/](docs/video/atalaya-presentacion.mp4) — video de presentación.
- [docs/PENDIENTES_SEGURIDAD.md](docs/PENDIENTES_SEGURIDAD.md) · [docs/PENDIENTES_IA.md](docs/PENDIENTES_IA.md) — lo que falta.
- [apps/api/src/rules/README.md](apps/api/src/rules/README.md) — el motor de reglas.

## Equipo

Alfonso Gómez Luna Mendoza y Karla Yahaira Estrada Vázquez (Derecho) · Braulio Roberto Sedano Gómez (Ingeniería en Negocios y Servicios Digitales) · Alan David Varela Maldonado (Ingeniería en Desarrollo de Software) · Yael Salvador Morales Rentería (Ingeniería en Ciberseguridad). Asesora: Alexia Jazmín Soto Ochoa.
