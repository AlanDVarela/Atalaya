# 04 · Modelo de datos del MVP

Versión reducida del modelo completo (`05_modelo_datos/` de la primera entrega, 139 entidades). Para el MVP bastan **15 entidades**. Reemplaza el campo JSON `Procedimiento.datos` del prototipo por tablas.

Regla de diseño: **todo valor que cambia con la ley o con la convocante es dato, no código** (plantillas, reglas, días inhábiles, convención de cómputo).

## Entidades

| Entidad | Para qué sirve | Campos principales |
|---|---|---|
| `Dependencia` | Quién usa el sistema (aislamiento) | nombre, tipo, municipio |
| `Usuario` | Persona y rol | correo, rol, dependencia |
| `Convocante` | Perfil de formato de quien publica (DGA, municipio) | nombre, convención de cómputo, plantilla vigente |
| `Procedimiento` | La licitación | número, título, tipo de bien (bienes o servicios), carácter, concurrencia, dependencia solicitante, proposiciones conjuntas, tipo de contrato, tipo de plazos y oficio, adjudicación, método, tipo de anexo, n.º de aprovisionamiento, testigo social, fuente, ejercicio, plazo declarado, estado |
| `EventoCalendario` | Cada acto del calendario | procedimiento, tipo (preguntas, junta, apertura, fallo), fecha, hora de registro de/a, hora de inicio, lugar, medio |
| `Partida` | Cada partida licitada | procedimiento, número, descripción, cantidad, unidad, garantía |
| `Especificacion` | Fila de la tabla técnica de una partida | partida, concepto, requisito, obligatorio |
| `RequisitoExperiencia` | Tabla de experiencia (servicios) | procedimiento, número, requisito, documentos de acreditación, justificación |
| `Plantilla` | Texto fijo versionado (bases generales, anexos 2-15, especificaciones por tipo de bien) | clave, versión, contenido, vigente desde/hasta, aprobada por, fecha de aprobación |
| `Documento` | Cada documento generado del paquete | procedimiento, tipo, estado (borrador, en revisión, autorizado) |
| `VersionDocumento` | Cada versión, inmutable | documento, número, contenido, hash, autor, fecha, resumen de cambios |
| `Regla` | Regla de validación como dato | clave (V-01…), descripción, severidad, fundamento, vigencia, verificada por Derecho |
| `Alerta` | Resultado de aplicar una regla | procedimiento, regla, severidad, mensaje, campo, estado (abierta, justificada, resuelta), justificación |
| `Observacion` | Comentario de revisión por sección | documento, sección, autor, texto, estado |
| `Bitacora` | Registro de solo adición con cadena de hash | usuario, acción, objeto, hash previo, hash |

Módulo Evaluar (se conservan del prototipo): `Licitante`, `Propuesta`, `Evaluacion` (resultado confirmado, sugerido, motivo, evidencia con archivo y página).

## Relaciones clave
- `Procedimiento` 1—N `EventoCalendario`, `Partida`, `RequisitoExperiencia`, `Documento`, `Alerta`.
- `Partida` 1—N `Especificacion`.
- `Documento` 1—N `VersionDocumento`; cada versión guarda la versión de `Plantilla` usada.
- `Alerta` apunta a una `Regla` y a un campo concreto, para saltar a corregirlo.

## Cómo se generan los efectos en cascada (feature C-2)
Cada `Regla` y cada sección de `Plantilla` declara los campos de que depende. Al cambiar un campo, el sistema consulta esa relación y lista qué se ve afectado. Ejemplo: `apertura.fecha` afecta calendario, plazo declarado (V-01), ventana de fallo (V-05), encabezado de las bases y Anexo 3.

## Pendientes de diseño
1. Definir con el equipo cuántos tipos de bien tendrán plantilla de especificaciones en el MVP (propuesta: cómputo, servicio, vehículos).
2. Decidir si `Especificacion` guarda texto libre o campos tipados (valor numérico y unidad) para poder validar rangos en V-14.
3. Correr `prisma validate` sobre el esquema final: en esta sesión no fue posible instalar los motores de Prisma.
