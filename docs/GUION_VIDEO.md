# Guion del video de presentación (brag)

Video para mostrar **qué es Atalaya, qué hace hoy el MVP con IA y Claude, y por qué importa**. **Ya está producido:** [`video/atalaya-presentacion-completo.mp4`](video/atalaya-presentacion-completo.mp4) (122 s, con voz en off y subtítulos), generado con `/brag-slim` desde este guion; su fuente está en [`video/fuente/`](video/fuente/). La voz del video final es la voz sintética en español de México del sistema (Paulina); para una versión definitiva se puede grabar una voz humana con el mismo texto.

| | |
| --- | --- |
| **Duración** | 122 s en el video final (la voz marca el ritmo de cada escena). Corte corto de 35 s pendiente. |
| **Formato** | 1920×1080, 30 fps. Se exporta también vertical 1080×1920 para redes. |
| **Tono** | Profesional y sobrio. Humor seco solo en el gancho. Sin tecnicismos en la voz; los términos técnicos van en pantalla. |
| **Ritmo** | 120 BPM (1 compás = 2 s). Los cortes caen en compás; transiciones con barrido azul `#2563eb`. |
| **Estética** | Fondo claro o grafito `#0b0d12`, esquinas **rectas** (sin píldoras ni cuadros redondeados), líneas finas, el azul de la marca como único acento. |
| **Logo** | [`apps/web/public/atalaya.png`](../apps/web/public/atalaya.png) (versión ligera: `atalaya-logo.png`). El texto del logo es oscuro: sobre fondo oscuro va en **placa blanca**. |
| **Voz y subtítulos** | Voz en off en español de México, serena. Subtítulos siempre (se ve sin sonido). Sin música con letra. |

## Materiales

| Qué | Dónde |
| --- | --- |
| Capturas reales de la app (1440×900) | [`docs/capturas/`](capturas/) (`01-login` … `15-admin-roles`) |
| Diagramas estáticos | [`docs/diagramas/`](diagramas/) (`flujo-solicitud.png`, `arquitectura-local.png`, `arquitectura-aws.png`) |
| Diagramas **animados** (grabarlos en pantalla) | [`docs/presentacion/index.html`](presentacion/index.html): diapositivas 4 (flujo de información), 5 (local ⇄ AWS), 6 (IA), 7 (revisión) y 8 (bitácora) |
| Logo | `apps/web/public/atalaya.png` |
| Video corto anterior | [`docs/video/atalaya-presentacion.mp4`](video/atalaya-presentacion.mp4) |
| Datos de ejemplo | Folios LPL-001 a LPL-009 de la demostración. Sin datos reales ni nombres de personas. |

Para grabar la app en vivo: `npm run up`, entrar como `requirente@demo.local` (contraseña `SEED_PASSWORD`) y repetir las capturas con `docs/capturas/capturar.mjs`.

## Escenas

### Parte 1. El problema (0–18 s)

| # | Tiempo | Imagen | Texto en pantalla | Voz en off |
| --- | --- | --- | --- | --- |
| 1 | 0–5 s | **Gancho.** Hojas de un anexo técnico que cruzan la pantalla entre correos y hojas de cálculo; un sello rojo cae sobre una: «FALTA LA GARANTÍA». | «Preparar las bases de una compra pública…» | «Comprar para un gobierno empieza con un documento. Y ese documento se arma a mano.» |
| 2 | 5–13 s | **Cuatro áreas.** Animación de la diapositiva 2: requirente, técnica, administrativa y jurídica se pasan un documento; aparecen cuatro avisos de error: omisiones, inconsistencias, formatos distintos, poca trazabilidad. | «Omisiones · Inconsistencias · Formatos distintos · ¿Quién lo cambió?» | «Cuatro áreas, correos y hojas de cálculo. El resultado: datos que faltan, fechas que no cuadran y nadie sabe quién decidió qué.» |
| 3 | 13–18 s | **El hueco.** Una balanza: de un lado muchas herramientas para proveedores; del otro, vacío, «lado comprador». | «Casi todo sirve a quien vende. Casi nada, a quien compra.» | «Las herramientas existentes ayudan a ganar licitaciones. Casi ninguna ayuda a quien las redacta.» |

### Parte 2. Qué es y cómo funciona (18–62 s)

| # | Tiempo | Imagen | Texto en pantalla | Voz en off |
| --- | --- | --- | --- | --- |
| 4 | 18–24 s | **Reveal.** Pulsos de radar y el logo en placa blanca; fondo `01-login.png` desenfocado. | «Atalaya. Apoyo documental para las compras públicas de Jalisco.» | «Atalaya apoya a las dependencias a preparar sus solicitudes de compra: una sola captura, tres documentos, revisión humana en cada etapa.» |
| 5 | 24–32 s | **Captura manual.** `05-captura-manual.png`: zoom a la lista de pendientes de la izquierda que se va palomeando; el cursor escribe una cantidad inválida y aparece el error en vivo; «Borrador guardado». | «Te guía paso a paso y te avisa mientras escribes.» | «Guía la captura en cinco pasos, avisa de errores al escribir y guarda un borrador automático.» |
| 6 | 32–46 s | **Captura con IA (Claude).** `04-captura-ia.png` y, mejor, grabación de pantalla o la diapositiva 6: la persona escribe «necesito 30 chalecos…», los campos del formulario se llenan con la marca «Sugerido por la IA», llega una sola pregunta («¿qué área lo solicita?»). El contador de pendientes baja. | «Claude propone. Tú decides.» · «Nada se guarda hasta que lo revisas.» | «También puedes contarle a la IA lo que necesitas. Claude llena el formulario y te pregunta, una cosa a la vez, lo que falta. Solo propone: nada se guarda hasta que una persona lo revisa.» |
| 7 | 46–54 s | **Documentos.** `06-documentos.png`: tres documentos en cuadrícula con su etapa; `07-documento-ampliado.png` al ampliar uno. | «Portada · Calendario · Anexo técnico» | «Con esos datos arma la portada, el calendario y el anexo técnico en el formato estándar, siempre como borrador.» |
| 8 | 54–62 s | **Revisión.** Diapositiva 7: la barra de etapas avanza (borrador → técnica → jurídica → por autorizar → autorizado) y la marca BORRADOR se desvanece con un sello al final; un rechazo regresa a borrador. | «Cada paso lo da una persona.» | «La revisión técnica, la jurídica y la autoridad aprueban o rechazan con motivo. Hasta que alguien lo autoriza, sigue siendo un borrador.» |

### Parte 3. La IA, el control y la arquitectura (62–84 s)

| # | Tiempo | Imagen | Texto en pantalla | Voz en off |
| --- | --- | --- | --- | --- |
| 9 | 62–68 s | **Asistente.** `08-asistente.png`: abrir el botón flotante; una pregunta con respuesta que cita sus fuentes numeradas. | «Pregunta lo que quieras. Con fuentes.» | «El asistente responde con los datos de tu dependencia y cita de dónde sale cada dato. Si no lo sabe, lo dice.» |
| 10 | 68–76 s | **Flujo de información.** Grabar la diapositiva 4 con el recorrido «Captura con IA»: el dato viaja persona → interfaz → API → Claude → base de datos → bitácora. | «Una persona decide. La API controla. La IA propone.» | «Cada dato pasa por la API, que valida, aplica roles y limita todo a la dependencia. A Claude solo viaja lo necesario, y lo que devuelve es una propuesta.» |
| 11 | 76–84 s | **Control gubernamental.** Diapositiva 8: se altera un dato en la bitácora y la cadena se pone en rojo; sobre `09-confidencial.png` aparece la marca de agua. | «Todo deja huella. Alterarlo se nota.» | «Cada acción queda en una bitácora de solo adición, con huellas encadenadas. Hay roles, aislamiento por dependencia, clasificación de la información y cierre por inactividad.» |

### Parte 4. Alcance y rumbo (84–100 s)

| # | Tiempo | Imagen | Texto en pantalla | Voz en off |
| --- | --- | --- | --- | --- |
| 12 | 84–92 s | **Hoy y después.** Diapositiva 5: interruptor de «en local (Docker)» a «en AWS». Después, tres columnas: funciona hoy · simulado · sigue. | «Hoy: MVP en local.» · «Después: la nube, con el mismo código.» | «Hoy el MVP corre en local, con un solo tipo de procedimiento: la licitación pública de bienes y servicios. Lo que aún es simulado está marcado. Después, el mismo código pasa a la nube.» |
| 13 | 92–100 s | **Cierre.** Línea de tiempo: Hoy → Validar → Piloto. Logo en placa blanca sobre fondo grafito. | «Todo sale como borrador. Lo autoriza una persona.» | «Atalaya apoya a quien compra: menos errores, un mismo formato y un registro de quién decidió qué.» |

## Corte corto (35 s)

Escenas 1, 4, 5 (acortada a 4 s), 6, 7, 8 y 13, con la voz recortada a una frase por escena. Es la versión para el pie de página del README y para redes.

## Texto para compartir

> Atalaya ayuda a las dependencias de Jalisco a preparar los documentos de una compra pública: capturas una vez, la plataforma arma la portada, el calendario y el anexo técnico, y los lleva por revisión técnica, jurídica y autorización. Claude propone datos y responde con citas; nunca guarda ni aprueba. MVP funcionando en local, con la nube como siguiente paso.

## Lo que sí se dice y lo que no

**Sí:** apoyo, no sustitución; todo es borrador hasta que una persona autoriza; la IA propone y la persona decide; hoy corre en local; lo simulado está marcado; un solo tipo de procedimiento.

**No:** que ya está en producción o piloto con una dependencia; que ahorra un porcentaje o un tiempo concreto (aún no hay medición); que cumple una ley o norma (los textos legales están en borrador para Jurídico); que la IA «valida» o «aprueba»; nombres de funcionarios o de dependencias reales; cifras inventadas.

## Qué es simulado (para no sobrevender en cámara)

Segundo factor (MFA), lista de dispositivos, notificaciones y trámite de derechos ARCO (se registran, sin flujo de atención); matriz comparativa y dictamen (existen en el servidor, la interfaz los oculta); la búsqueda del asistente es por palabras, no semántica. Detalle en [CONTROLES_GOBIERNO.md](CONTROLES_GOBIERNO.md).

## Parámetros sugeridos para `/brag`

- Entrada: este archivo y la carpeta `docs/` (capturas, diagramas y la presentación para grabar).
- Marca: logo `atalaya.png` en placa blanca sobre fondos oscuros; azul `#2563eb`; esquinas rectas.
- Mantener las escenas 6, 10 y 11 como **grabación de pantalla de la presentación interactiva** (se ven los diagramas animados y la bitácora que se rompe), no como imágenes fijas.
- Subtítulos incrustados y versión vertical.
