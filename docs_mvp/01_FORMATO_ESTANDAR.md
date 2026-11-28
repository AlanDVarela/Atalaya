# 01 · El formato estándar de las bases (lo que hay que generar)

**Fuente:** dos bases reales publicadas por la Dirección General de Abastecimientos (DGA), una por un bien y otra por un servicio:

| | LPL 777/2026 | LPL 775/2026 |
|---|---|---|
| Objeto | Equipo de cómputo (bienes) | Servicio de contención socioemocional |
| Solicitante | DIF Jalisco | DIF Jalisco |
| Publicación → apertura | 20/11 → 25/11/2026 | 19/11 → 24/11/2026 |
| Adjudicación | **Por partida** (8 partidas, 140 piezas) | **A un solo proveedor** (1 partida) |
| Método / contrato | Binario · cerrado | Binario · cerrado |
| Muestras / visita | No aplica | No aplica |
| Tiempos recortados (oficio) | DG/SGA/3956/2026 | DG/SGA/3916/2026 |
| Páginas | 50 | 71 |

## 1. Hallazgo central: casi todo el paquete es texto fijo

Comparé el texto de ambas bases (sin encabezados):

| Bloque | Páginas | ¿Cambia entre procedimientos? |
|---|---|---|
| Convocatoria (resumen) | 1 | **Sí**: número, título, fechas, contacto |
| Portada | 2 | **Sí**: datos del procedimiento |
| Calendario | 3 | **Sí**: fechas y horarios |
| Bases generales (secciones 1 a 20 + nota de organismos descentralizados) | 4–23 | **No**: idénticas, salvo el título en el encabezado |
| Anexo 1 (anexo técnico) | 24 en adelante | **Sí**: es lo que redacta el área requirente |
| Anexos 2 a 15 (formatos para el licitante) | 33–50 (777) · 54–71 (775) | **No**: texto 100 % idéntico |

Consecuencia para el producto: **el sistema captura unos 25 datos, el área requirente redacta el Anexo 1, y todo lo demás se genera desde plantillas fijas y versionadas.** Solo el Anexo 1 requiere trabajo de redacción.

> Alcance de la comparación: son dos documentos de la misma convocante (DGA) en dos días consecutivos. Otras convocantes (municipios, organismos) pueden usar otro formato. Hay que contrastarlo con bases de Zapopan o Guadalajara antes de afirmar que el formato es "estándar" fuera de la DGA.

## 2. Datos variables que captura el sistema

### Portada y convocatoria
| Campo | Ejemplo (777) | Dónde aparece después |
|---|---|---|
| Número de procedimiento | LPL 777/2026 | Encabezado de cada página y de cada anexo |
| Título / objeto | Adquisición de equipo de cómputo para el DIF Jalisco | Ídem |
| Carácter | Local | Portada, convocatoria |
| Concurrencia del Comité | Sin concurrencia | Convocatoria, encabezados |
| Dependencia solicitante | DIF Jalisco | Portada |
| Proposiciones conjuntas | Sí | Portada |
| Tipo de contrato | Cerrado | Portada, Anexo 1 §7 |
| Tipo de plazos y oficio de autorización | Tiempos recortados, DG/SGA/3956/2026 | Portada |
| Adjudicación | Por partida / a un solo proveedor | Portada, Anexo 1 §7 |
| Método de evaluación | Binario | Portada, Anexo 1 §8 |
| Tipo de anexo | Público | Portada |
| N.º de aprovisionamiento | 43-036-2026 | Portada |
| Testigo social | No participa | Portada |
| Visita de campo, muestra física | No aplica | Portada, calendario, §5.1 y §5.2 |
| Fuente de recursos y ejercicio | Recursos propios · 2026 | Portada |
| Plazo para preparar la propuesta | 6 días | Portada |
| Contacto para dudas (nombre, teléfono, extensión, correo) | Una persona de la DGA | Convocatoria, calendario |
| Firma de la convocatoria | Titular de la DGA | Convocatoria |

### Calendario
| Acto | Datos |
|---|---|
| Recepción de preguntas | Desde, hasta, hora límite, medio |
| Junta aclaratoria | Fecha, registro de/a, hora de inicio, lugar |
| Presentación y apertura | Fecha, registro de/a, hora de inicio, lugar |
| Fallo | Regla (20 días naturales, diferible 20 más), publicación digital |

### Anexo 1 (lo redacta el requirente)
**Bienes (777):** partidas con número, cantidad, tipo de equipo y una tabla de especificaciones (concepto / requisito); garantía por partida; obligaciones de los participantes (cartas, datasheets, certificados).
**Servicios (775):** memorándum con objetivo, objeto, especificaciones por módulo, **tabla de requisitos de experiencia** (número, requisito, documentos que lo acreditan, justificación), especificaciones del contrato (fecha fin, abierto/cerrado, forma y lugar de entrega, adjudicación) y criterios de evaluación.

El Anexo 1 llega como **documento escaneado y firmado** (en 775 las páginas 24 a 52 no tienen texto; en 777 las páginas 24 a 30 tampoco). Para el sistema el Anexo 1 original debe ser un Word editable; el escaneo sirve solo como prueba de validación técnica.

## 3. Catálogo de anexos (fijos)

| Anexo | Nombre | Quién lo llena | Observación |
|---|---|---|---|
| 1 | Anexo técnico | Dependencia | Variable |
| 2 | Manifiesto de personalidad | Licitante | Se entrega al registro, **fuera** del sobre |
| 3 | Índice de la proposición | Licitante | 18 renglones; indica qué va en la proposición impresa y en formato digital (la propuesta económica también en Excel) |
| 4 | Acreditación del participante | Licitante | |
| 5 | Propuesta económica | Licitante | Excel en USB |
| 6 | Declaraciones del participante | Licitante | Aceptación de bases, no colusión, conflicto de interés |
| 7 | Aportación 5 al millar | Licitante | |
| 8 | Declaración de estratificación | Licitante | |
| 9 | Listado de miembros y representantes | Licitante | |
| 10 | Manifiesto de obligaciones fiscales | Licitante | |
| 11 | Manifiesto de seguridad social | Licitante | |
| 12 | Formato de muestras | Licitante | Solo si aplica |
| 13 | Formato de preguntas de junta | Licitante | Apoyo |
| 14 y 14 A | Texto de fianza (cumplimiento y anticipo) | Afianzadora | Apoyo |
| 15 | Poder | Licitante | Solo si presenta un tercero; fuera del sobre |

## 4. Estructura de las bases generales (secciones 1 a 20)

1 Antecedentes · 2 Definiciones · 3 Objetivo · 4 Etapas (junta, apertura, fallo, orden de compra, contrato) · 5 Requisitos (muestras, visita, registro, proposición, documentos públicos, forma, propuesta técnica y económica, anexos, proposiciones conjuntas) · 6 Condiciones generales (desechamiento, adjudicación, criterios y métodos de evaluación, licitación desierta, fallo) · 7 Restricciones para participar · 8 Restricciones para firmar contrato (garantía 10 %, anticipos, padrón) · 9 Pago · 10 Patentes · 11 Datos personales · 12 Facultades del Comité · 13 Penas convencionales · 14 Sanciones · 15 Inconformidades · 16 Relaciones laborales · 17 Prórrogas · 18 Cesión de derechos · 19 Suspensión y cancelación · 20 Anexos.

Cada página trae su **fundamento legal** al pie (artículos de la Ley y del Reglamento). Todo artículo es **POR VERIFICAR con Derecho**.

## 5. Variaciones condicionales dentro del texto fijo

| Condición (portada) | Efecto en el paquete |
|---|---|
| Muestra física = Sí | §5.1 y Anexo 12 pasan de "cuando aplique" a exigibles; el calendario lleva fecha y hora de entrega |
| Visita de campo = Sí | §5.2 y constancia de visita pasan a exigibles; el calendario lleva fecha y hora |
| Con concurrencia del Comité | Cambian quién abre los sobres y quién revisa documentos (§4.3.2 y §4.3.3) y se aplican las facultades de la sección 12 |
| Adjudicación por partida / a un solo proveedor | Cambia §7 del Anexo 1 y la forma de evaluar |
| El licitante solicita anticipo (§8.2) | Aplica la fianza de anticipo (Anexo 14 A); el anticipo no puede exceder 50 % |

Las bases revisadas solo cubren el caso "sin concurrencia", sin muestra y sin visita. **Los otros casos hay que obtenerlos** (bases con Comité, con muestras y con visita) para definir esos cambios sin inventarlos.
