# Atalaya — MVP (arranque en Docker)

```bash
cp .env.example .env     # ya existe un .env de desarrollo; edítalo si quieres
npm run up               # = docker compose up --build
```

| Servicio | URL |
| --- | --- |
| Web (SPA) | http://localhost:5173 |
| API | http://localhost:3100/api/health |
| S3 simulado (s3mock) | http://localhost:9090 · bucket `licitaia-docs` |
| Postgres | `localhost:5433` (`licitaia` / `licitaia_dev`) |
| Redis | `localhost:6380` |

La IA corre en modo **mock** (`LLM_PROVIDER=mock`): no sale ninguna llamada a internet.

## Acceso y usuarios

No hay registro público: **los usuarios los crea un ADMIN**.

**Primer ADMIN.** El seed lo crea desde `ADMIN_EMAIL` y `ADMIN_PASSWORD_INICIAL` (en `.env`) solo si no existe ningún ADMIN. Su contraseña es temporal: al entrar el sistema le obliga a cambiarla (mínimo 12 caracteres).

**Usuarios de demostración** (solo desarrollo; se crean con `SEED_DEMO=true`). Contraseña: valor de `SEED_PASSWORD`, por defecto `Licita2026!Dev`.

| Rol | Correo |
| --- | --- |
| Área requirente | requirente@demo.local |
| Área técnica | tecnico@demo.local |
| Área jurídica | juridico@demo.local |
| Autoridad | autoridad@demo.local |
| Control interno | control@demo.local |

> Si ya tenías un `.env` de antes, agrega `ADMIN_EMAIL`, `ADMIN_PASSWORD_INICIAL` y `SEED_DEMO=true` (ver `.env.example`). Los usuarios que ya existen en tu base conservan su contraseña anterior.

**Roles y permisos.** Están como datos en [packages/shared/src/permisos.ts](packages/shared/src/permisos.ts). El ADMIN gestiona usuarios y dependencias pero **no ve ni edita procedimientos**. Cada consulta de procedimientos se filtra por la dependencia del usuario en el servidor.

**Sesión.** Access token de 15 min y refresh de 7 días rotatorio, en cookies `httpOnly` (sin `localStorage`). 5 fallos de inicio de sesión por correo + IP bloquean 15 min. Desactivar a un usuario o cambiarle el rol cierra sus sesiones de inmediato.

## Flujo completo para probar

**1. Preparar la licitación** (requirente)
Entra como **requirente** → *Nuevo* procedimiento → asistente de 4 pasos. Para que la demo funcione con los archivos de ejemplo, usa estos requisitos obligatorios:
`Memoria RAM de 16 GB` · `Disco SSD de 512 GB` · `Garantía de tres años en sitio`.

**2. Evaluar propuestas** (técnico) — pestañas *Propuestas* y *Matriz*
1. Entra como **técnico** → pestaña **Propuestas** → *Licitante* → registra a dos licitantes.
2. Sube los archivos de [docs/ejemplos-propuestas/](docs/ejemplos-propuestas/):
   - Licitante A: `bajio-ficha-tecnica.pdf` y `bajio-carta-garantia.pdf`
   - Licitante B: `express-propuesta.docx` (dice que *no* incluye SSD ni garantía)
   - Licitante C: `escaner-ilegible.pdf` (sin texto: el sistema avisa que hay que revisarlo a mano)
3. Pestaña **Matriz**: el sistema *sugiere* (borde punteado) y muestra la cita del documento. Tú confirmas: *Confirmar sugeridas como «Cumple»* o abre cada celda para decidir. «No cumple» y «Falta» exigen un motivo.

**3. Generar y aprobar documentos** — pestaña *Documentos*
1. **Matriz comparativa**: solo se genera con todas las celdas confirmadas. Al enviarla a revisión queda **bloqueada**.
2. Revisión: técnico → **jurídico** → **autoridad** (cada uno solo ve sus botones). Un rechazo exige motivo y desbloquea la matriz.
3. **Dictamen técnico**: se habilita cuando el técnico aprobó la matriz. Solvente = cumple *todos* los requisitos obligatorios.
4. Descarga en **Word**, o *Imprimir / PDF* desde el navegador.

**4. Auditoría**: entra como **control interno** (o **ADMIN**) → *Bitácora* → verifica la cadena de hashes. Los eventos de seguridad (inicio de sesión, cambios de rol, restablecimientos…) quedan registrados; nunca se guardan contraseñas ni tokens.

> Qué hace y qué NO hace el sistema: lee PDF/Word y propone coincidencias de palabras; **no entiende negaciones ni decide**. Cada resultado lo confirma una persona.

## Comandos

```bash
npm run logs     # logs de api y web
npm run reset    # baja todo y borra los volúmenes (BD limpia; el seed vuelve a crear el ADMIN)
npm test         # pruebas de la API (ver abajo)
```

### Pruebas

Las pruebas de la API usan una base **aparte** (`licitaia_test`) del Postgres de Docker, que se crea y migra sola. Con `docker compose up` corriendo:

```bash
npm test
```

Cubren: inicio de sesión (mensaje genérico, bloqueo a los 5 fallos), rotación del refresh, invalidación inmediata de sesiones, roles y aislamiento por dependencia, administración de usuarios (candados del ADMIN), cambio obligatorio de contraseña y que ninguna respuesta incluya hashes ni tokens. Las pruebas de S3 se omiten si s3mock no está levantado.

### Base de datos

El esquema se versiona con migraciones de Prisma (`apps/api/prisma/migrations`); el contenedor las aplica al arrancar (`prisma migrate deploy`). Para cambiar el esquema: `npm run db:migrate:dev -w @licitaia/api -- --name lo_que_cambia`.

> Si tu base local es anterior a las migraciones: `npm run reset`.

### Almacenamiento de archivos

Detrás de `StorageService`. `STORAGE_DRIVER=disk` guarda en un volumen; `STORAGE_DRIVER=s3` usa s3mock en local (`S3_ENDPOINT`) o AWS S3 (sin `S3_ENDPOINT`). El mismo código sirve para ambos.

## Asistente de IA y OCR

En un procedimiento, la pestaña **Archivos** recibe PDF: cada página se lee como texto nativo o, si es imagen, con **Tesseract** (español, 300 dpi). El botón **Asistente** responde preguntas sobre esos documentos citando la página `[p. N]`; no decide si algo cumple.

- `IA_MODO=mock` (por defecto): respuestas de prueba, **ninguna llamada de red**. Para Claude: `IA_MODO=real` y `ANTHROPIC_API_KEY` en tu `.env` (la llave solo vive en el backend).
- Modelo `claude-haiku-5-5` (`IA_MODELO`). Tope de gasto `IA_TOPE_USD` (2.00 USD) medido y bloqueado por el backend; panel **Consumo IA** para ADMIN y Control interno.
- Tesseract y poppler vienen en la imagen de la API (`docker compose up --build`). Fuera de Docker: `brew install tesseract tesseract-lang poppler`.
- Pruebas de OCR: córrelas en el contenedor: `docker compose exec -e TEST_DATABASE_URL=postgresql://licitaia:licitaia_dev@postgres:5432/licitaia_test api npx vitest run`.

## Captura y Anexo 1

La captura es un asistente de 4 pasos (Datos generales → Partidas → Requisitos → Calendario). Al elegir **Bienes** se capturan partidas con tabla de especificaciones, garantía y obligaciones de los participantes (con plantillas de cómputo y vehículos); al elegir **Servicios**, el memorándum, los módulos y la tabla de experiencia. El **Anexo 1** se genera en el formato estándar de cada caso (Word o imprimir a PDF).

El quinto paso, **Portada y calendario**, captura los datos de la portada (número, carácter, Comité, plazos, recursos, contacto, firma) y los horarios de cada acto. Con él se generan los documentos **Portada** y **Calendario**; las reglas REQ-010 a 012 avisan si el registro no termina 10 minutos antes del acto, si el plazo declarado no coincide con las fechas o si la fecha límite de preguntas está fuera de orden. Las bases generales y los anexos 2 a 15 siguen pendientes (necesitan los textos aprobados por Derecho).

## Datos de demostración y guía

Con `SEED_DEMO=true`, el primer arranque crea **seis procedimientos de ejemplo** en distintas etapas (uno en revisión técnica, uno completo sin documentos, uno al que solo le falta la portada, uno a medias y dos vacíos con PDF de ejemplo para probar la importación con IA). La pestaña **Guía** de la aplicación explica el flujo paso a paso y dice qué probar en cada uno.

- Reiniciarlos como al inicio: `npm run demo:reiniciar` (borra los procedimientos de la «Dependencia Demo» y los vuelve a crear; los PDF se leen con OCR en segundo plano).
- Sin datos de demostración: `SEED_DEMO_DATOS=false`.
- Unas bases de ejemplo (ficticias, una con página escaneada) para subir tú mismo: [docs/ejemplos-bases/](docs/ejemplos-bases/).

## Importar a la captura (segunda función de IA)

En **Archivos**, el botón **Importar a la captura** hace que la IA lea un PDF ya procesado y **proponga** los datos de los cinco pasos (partidas con especificaciones, fechas, portada, calendario, obligaciones, experiencia). Se muestran precargados con la marca «Sugerido por la IA»; **nada se guarda hasta que la persona lo revisa y pulsa Guardar**, y se pueden descartar. Solo la usa el área requirente; cuenta contra el tope de gasto (`IA_MAX_TOKENS_EXTRACCION`). En modo `mock` usa un extractor de prueba que entiende el formato de los PDF de ejemplo.

## Asistente general (RAG)

El menú **Asistente** es un chat que responde sobre **todo lo que hay en Atalaya de tu dependencia** (datos capturados, estado de los documentos, alertas, texto de los PDF, historial de quién hizo qué) y sobre cómo usar la plataforma, **citando de dónde sale cada dato** (las citas abren el procedimiento o la página del PDF). Si no lo encuentra, dice «No tengo esa información en Atalaya».

Cómo funciona: antes de preguntar al modelo se **recuperan** los fragmentos relevantes con búsqueda de texto completo de PostgreSQL (español, sin acentos ni plurales) y solo se le entregan esos; el índice se actualiza solo cuando cambia un procedimiento. El **aislamiento por dependencia se aplica en la consulta**, no en la interfaz, y el ADMIN no lo usa. Es recuperación **por palabras, no semántica**: no usa embeddings (Anthropic no ofrece un modelo de embeddings; si más adelante se quiere búsqueda por significado hay que añadir uno, p. ej. Voyage, con `pgvector`, que ya viene en la imagen de Postgres).

## Más documentación

- [DESIGN.md](DESIGN.md) — guía de diseño de la interfaz.
- [docs/PLAN_MVP.md](docs/PLAN_MVP.md) — estructura y plan completo.
- [docs/ARQUITECTURA_AWS.md](docs/ARQUITECTURA_AWS.md) — arquitectura propuesta en AWS (no implementada).
- [docs/PENDIENTES_SEGURIDAD.md](docs/PENDIENTES_SEGURIDAD.md) — lo que falta en seguridad.
- [docs/PENDIENTES_IA.md](docs/PENDIENTES_IA.md) — lo que falta en IA y OCR.
- [apps/api/src/rules/README.md](apps/api/src/rules/README.md) — el motor de reglas.
