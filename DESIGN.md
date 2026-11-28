# DESIGN.md — Atalaya (antes LicitaIA Jalisco)

Guía de diseño de la interfaz. Todo lo visual sale de aquí; si algo no está, se decide aquí primero y luego se codifica.

Referencias (en [docs/design/](docs/design/)):

| Archivo | Qué tomamos de ahí |
| --- | --- |
| `ref-1.png` (Untitled UI, formulario + foto) | Layout dividido formulario/imagen, campos compactos, etiquetas chicas, botón negro de ancho completo, texto de ayuda al pie |
| `ref-2.png` (Untitled UI, selección de tarjetas) | Tarjetas seleccionables con borde oscuro + palomita, íconos de color en cuadro pequeño, botón secundario "Go back" / primario "Continue", retícula de líneas finas de fondo |
| `ref-3.png` (Hashnode) | Barra superior flotante en píldora con sombra suave, titular grande y apretado, CTA negro + CTA secundario con borde, captura del producto en perspectiva |
| `ref-4.png` (Acctual) | Fondo claro con degradado/halo, tipografía display muy pesada, píldoras de navegación, CTA negro, logos en gris atenuado |

**Idea central:** interfaz clara, neutra y silenciosa. El color es escaso (negro/grafito para la acción principal, azul solo como acento y estado). Mucho aire, bordes de 1 px, sombras casi invisibles. La seriedad de un trámite público, sin verse burocrática.

---

## 1. Principios

1. **Borrador, no veredicto.** Todo lo que genera el sistema se ve como *borrador* (insignia visible, borde punteado en lo sugerido). Nada parece "aprobado" hasta que una persona competente lo autoriza.
2. **Una acción principal por pantalla**, siempre botón negro. El resto es secundario (borde) o texto.
3. **El estado se dice con texto + ícono + color**, nunca solo con color (accesibilidad y fotocopias en blanco y negro).
4. **Español de México**, tono claro y directo, tuteo no; usar tercera persona neutra o infinitivo ("Crear procedimiento", "Enviar a revisión").
5. **Densidad media.** Es una herramienta de trabajo: tablas y formularios legibles, no landing de marketing.

---

## 2. Tokens

Se definen como variables CSS en [apps/web/src/styles/index.css](apps/web/src/styles/index.css) y se exponen a Tailwind con `@theme`. **No usar valores hexadecimales sueltos en componentes.**

### 2.1 Color

```css
:root {
  /* Superficies */
  --bg:           #f7f7f8;   /* fondo de la app */
  --surface:      #ffffff;   /* tarjetas, campos, tablas */
  --surface-2:    #fafafa;   /* cabeceras de tabla, hover */
  --line:         #e6e6e9;   /* bordes de 1px */
  --line-strong:  #d0d0d5;   /* borde de campo en foco previo, divisores fuertes */

  /* Texto */
  --ink:          #111114;   /* titulares, texto principal */
  --ink-2:        #3f3f46;   /* texto de cuerpo secundario */
  --muted:        #71717a;   /* etiquetas, ayudas, placeholders */

  /* Acción principal (negro grafito, como ref-1/3/4) */
  --primary:      #18181b;
  --primary-hover:#27272a;
  --on-primary:   #ffffff;

  /* Acento (azul; foco, enlaces, selección, halo del hero) */
  --accent:       #2563eb;
  --accent-soft:  #eff4ff;
  --accent-ring:  rgba(37, 99, 235, .28);

  /* Estados */
  --ok:    #15803d;  --ok-soft:   #ecfdf3;
  --warn:  #b45309;  --warn-soft: #fffaeb;
  --err:   #b91c1c;  --err-soft:  #fef3f2;
  --info:  #1d4ed8;  --info-soft: #eff4ff;

  /* Hero oscuro (Panel y lado derecho del login) */
  --hero:         #0b0d12;
  --hero-2:       #141824;
  --hero-text:    #f4f4f5;
  --hero-muted:   #9ca3af;
  --glass:        rgba(255,255,255,.08);
  --glass-line:   rgba(255,255,255,.16);
}
```

- **Modo oscuro:** fuera de alcance de esta iteración. La app es clara; solo el hero es oscuro. No usar `prefers-color-scheme`.
- **Contraste:** texto normal ≥ 4.5:1, texto grande y bordes de control ≥ 3:1 (WCAG 2.1 AA). `--muted` sobre `--surface` cumple; no usarlo para texto de error.

### 2.2 Tipografía

- **Sans (UI y titulares):** `Inter` (variable), fallback `system-ui, -apple-system, "Segoe UI", sans-serif`. Cargar con `font-display: swap`; autoalojar en `apps/web/public/fonts` (la app no debe depender de CDNs).
- **Serif de acento (solo hero/lemas, cursiva):** `Instrument Serif` o `Newsreader`, como el lema de ref-1. Uso: una frase por pantalla, nunca en formularios ni tablas.
- **Mono (folios, hashes, claves de regla):** `JetBrains Mono`, fallback `ui-monospace`.

| Rol | Tamaño / interlínea | Peso | Notas |
| --- | --- | --- | --- |
| Display (hero Panel, login) | 44–56 / 1.05 | 650 | tracking `-0.03em`, como ref-3/4 |
| H1 pantalla | 28 / 1.2 | 650 | tracking `-0.02em` |
| H2 sección | 20 / 1.3 | 600 | |
| H3 tarjeta | 16 / 1.4 | 600 | |
| Cuerpo | 14 / 1.55 | 400 | tamaño base de la app |
| Etiqueta de campo | 12 / 1.4 | 500 | color `--ink-2` |
| Ayuda / pie | 12 / 1.4 | 400 | `--muted` |
| Insignia | 11 / 1 | 600 | mayúsculas no; capitalización normal |

Números en tablas y KPI: `font-variant-numeric: tabular-nums`.

### 2.3 Espaciado, radios, sombras

- **Escala de 4 px:** 4 · 8 · 12 · 16 · 20 · 24 · 32 · 48 · 64.
- **Radios:** campos y botones `8px` · tarjetas `12px` · contenedores grandes y hero `20px` · píldoras y avatares `999px`.
- **Sombras (casi imperceptibles):**
  - `--sh-1: 0 1px 2px rgba(16,16,20,.05)` tarjetas en reposo
  - `--sh-2: 0 4px 16px rgba(16,16,20,.07)` tarjetas en hover, menús
  - `--sh-nav: 0 6px 24px rgba(16,16,20,.08), 0 0 0 1px var(--line)` barra superior flotante (ref-3)
- **Anchura:** contenido máx. `1200px`; formularios máx. `560px`; texto corrido máx. `68ch`.

### 2.4 Movimiento

- 120 ms para hover/foco, 200 ms para abrir/cerrar paneles. Curva `cubic-bezier(.2,.7,.2,1)`.
- Respetar `prefers-reduced-motion: reduce`: sin transiciones de transformación, solo cambios de color.
- Nada de animaciones decorativas en pantallas de trabajo (matriz, formularios).

---

## 3. Componentes

Todos viven en [apps/web/src/components/ui.tsx](apps/web/src/components/ui.tsx) (o archivos hermanos). Estados obligatorios: reposo, hover, foco visible, deshabilitado, cargando, error.

### Botón
- **Primario:** fondo `--primary`, texto blanco, alto 40 px (36 en tablas), radio 8, peso 500. Hover `--primary-hover`. Ancho completo en formularios de una columna (ref-1).
- **Secundario:** fondo blanco, borde `--line-strong`, texto `--ink` (como "Log in", "Go back", "Talk to founders").
- **Texto/enlace:** sin borde, `--accent`, subrayado al hover.
- **Peligro:** borde y texto `--err`; solo se vuelve sólido dentro de un diálogo de confirmación.
- **Foco:** `outline: 2px solid var(--accent); outline-offset: 2px` en todos los controles, nunca eliminado.
- **Cargando:** el botón conserva su ancho, muestra spinner de 14 px y `aria-busy="true"`.

### Campo de formulario (ref-1)
- Etiqueta arriba (12/500), campo debajo, ayuda o error debajo del campo.
- Alto 40, borde 1 px `--line-strong`, fondo `--surface`, placeholder `--muted`, radio 8.
- Foco: borde `--accent` + anillo `0 0 0 4px var(--accent-ring)`.
- Error: borde `--err`, mensaje con ícono, texto `--err`, `aria-describedby` enlazado.
- Obligatorios se indican con "(obligatorio)" en la etiqueta, no con asterisco rojo.
- Casillas y radios: caja 16 px, check negro (`--primary`), radio 4.

### Tarjeta seleccionable (ref-2)
Para elegir tipo de procedimiento, rol, servicios. Borde 1 px `--line`; seleccionada: borde 1.5 px `--primary`, palomita arriba a la derecha, sin cambio de fondo. Ícono de color en cuadro de 28 px con fondo suave. Es un `role="radio"` o `checkbox` real, operable con teclado.

### Insignia de estado
Píldora de 22 px de alto, texto 11/600, punto de 6 px a la izquierda.

| Estado | Fondo / texto | Etiqueta |
| --- | --- | --- |
| Borrador | `--surface-2` / `--ink-2` + borde punteado | Borrador |
| En revisión | `--info-soft` / `--info` | En revisión |
| Con observaciones | `--warn-soft` / `--warn` | Con observaciones |
| Autorizado | `--ok-soft` / `--ok` | Autorizado |
| Rechazado | `--err-soft` / `--err` | Rechazado |
| Sugerido por IA | borde punteado `--accent`, `--accent-soft` | Sugerido |

> "Autorizado" solo se muestra cuando una persona con rol AUTORIDAD lo confirmó. Lo generado por IA usa siempre "Borrador" o "Sugerido".

### Barra superior (ref-3, ref-4)
- Flota a 16 px del borde, ancho máx. 1200, alto 56, fondo blanco con `backdrop-filter: blur(12px)` al 85 %, radio 999, sombra `--sh-nav`.
- Izquierda: logotipo (cuadro 28 px con glifo + "LicitaIA"). Centro: navegación en píldoras. Derecha: avatar/menú de cuenta.
- Ítems: **Panel · Procedimientos · Alertas · Cambios · Usuarios** (Usuarios solo ADMIN). Ítem activo: fondo `--bg` con borde `--line` (como "Contact us" en ref-2). Los ítems sin permiso **no se renderizan** (el backend igual los bloquea).
- En móvil (< 768 px) colapsa a ícono de menú con hoja inferior.

### Tarjeta de procedimiento
Fondo blanco, borde `--line`, radio 12, padding 20, `--sh-1`; hover `--sh-2` + borde `--line-strong`.
Contenido: folio en mono (`--muted`), título (H3, máx. 2 líneas), dependencia, insignia de estado, barra de avance fina (4 px) y fecha de última modificación. Toda la tarjeta es un enlace.

### Tarjeta KPI
Etiqueta 12 `--hero-muted`, número 32/650 tabular, delta opcional con flecha e insignia. Sobre el hero usa `--glass` + borde `--glass-line`, radio 16.

### Tabla (Usuarios, Bitácora)
Cabecera `--surface-2`, 12/500 `--muted`; filas de 52 px con borde inferior `--line`; hover `--surface-2`. Acciones por fila en menú "⋯" (con etiquetas de texto, no solo íconos). Paginación abajo a la derecha. Estado vacío y estado de carga (esqueletos) obligatorios.

### Diálogo y avisos
- Diálogo: ancho 440, radio 16, fondo blanco, velo `rgba(10,10,14,.4)`. Foco atrapado, Esc cierra, primer campo enfocado. Acciones: secundaria a la izquierda, primaria a la derecha.
- **Contraseña temporal** (alta/restablecimiento de usuario): diálogo con la clave en mono, botón "Copiar", y aviso fijo *"Se muestra una sola vez. Entrégala por un canal seguro."* No se puede cerrar sin confirmar con una casilla "Ya la copié".
- Aviso en línea (`role="alert"`) para errores de formulario; toast (4 s, `role="status"`) solo para confirmaciones.

### Estado vacío
Ícono lineal 40 px en cuadro `--surface-2`, titular 16/600, una línea de explicación y, si aplica, un botón primario. Ejemplo Alertas/Cambios: *"Disponible en la siguiente iteración"*.

---

## 4. Pantallas de esta iteración

### 4.1 Login
Layout dividido en dos columnas (ref-1), 50/50 en escritorio:

- **Izquierda (clara, `--surface`):** logotipo arriba a la izquierda; formulario centrado, máx. 360 px: titular H1 "Inicia sesión", subtítulo `--muted` "Acceso para personal de las dependencias", campos Correo y Contraseña (con botón mostrar/ocultar), botón primario ancho completo "Iniciar sesión". Pie `--muted`: "¿Problemas para entrar? Contacta al administrador de tu dependencia." Sin enlace de registro (no existe).
- **Derecha (hero oscuro, `--hero`):** panel de 20 px de radio con margen de 16 px, **halo azul** (gradiente radial `--accent` al 35 % desde arriba a la derecha sobre `--hero`) y una **tarjeta de cristal** centrada (`--glass`, `backdrop-filter: blur(16px)`, borde `--glass-line`) con el lema en serif cursiva: *"Bases de licitación claras, revisadas y a tiempo."* y dos chips inferiores como en ref-1 ("Borrador siempre revisable", "Reglas deterministas").
- Móvil: solo la columna del formulario.
- Errores: mensaje genérico en aviso rojo sobre el botón: *"Correo o contraseña incorrectos."* Tras bloqueo: *"Demasiados intentos. Intenta de nuevo en unos minutos."* Nunca revelar si el correo existe.

### 4.2 Cambio obligatorio de contraseña
Misma estructura del login. Titular "Crea tu contraseña", texto "Por seguridad, debes cambiar la contraseña temporal para continuar." Campos: contraseña actual, nueva, confirmar. Lista de requisitos en vivo (mín. 12 caracteres) con ícono ✓/○ y texto. No hay navegación a otras secciones hasta completarlo; solo "Cerrar sesión".

### 4.3 Layout general
Fondo `--bg` con **retícula de líneas finas** muy tenue en la parte superior (ref-2: líneas `--line` al 60 %, enmascaradas con degradado hacia abajo). Barra superior flotante (§3). Contenido centrado máx. 1200, padding vertical 96 px arriba (por la barra) y 48 px abajo.

### 4.4 Panel
1. **Hero oscuro** (radio 20, `--hero` con halo azul tenue, como ref-4 pero invertido): saludo "Hola, {nombre}", frase de contexto con el rol y la dependencia, botón primario claro "Nuevo procedimiento" (solo REQUIRENTE) y secundario de cristal.
2. **4 tarjetas KPI** dentro del hero: *En borrador · En revisión · Con observaciones · Autorizados*. Con datos reales del prototipo; si no hay datos, `0` con texto "Sin procedimientos todavía" (nunca números inventados).
3. **Rejilla de procedimientos** (3 columnas ≥ 1024, 2 ≥ 640, 1 en móvil) con la tarjeta de procedimiento. Barra de herramientas encima: búsqueda, filtro por estado, orden.
4. **Estado vacío** si no hay procedimientos: ilustración lineal simple + "Aún no hay procedimientos en tu dependencia" y, para REQUIRENTE, botón "Crear el primero".

### 4.5 Procedimientos
Misma rejilla/tabla del Panel con filtros completos. Selector de vista rejilla/lista. Un asistente de captura (cuando se construya) usará **tarjetas seleccionables y pasos** como ref-2: columna izquierda con la pregunta y las opciones, derecha con vista previa del documento, botones "Atrás" / "Continuar".

### 4.6 Alertas y Cambios
Estado vacío centrado: *"Disponible en la siguiente iteración"*. Misma barra y layout.

### 4.7 Usuarios (solo ADMIN)
- Encabezado: H1 "Usuarios", subtítulo "Gestiona quién puede entrar y con qué rol", botón primario "Crear usuario".
- Tabla: nombre y correo · rol (insignia) · dependencia · estado (Activo / Desactivado) · último acceso · menú "⋯" (Cambiar rol, Restablecer contraseña, Desactivar/Reactivar).
- Crear usuario: diálogo con correo, nombre, rol (tarjetas seleccionables o select), dependencia. Al guardar muestra el diálogo de contraseña temporal (§3).
- Reglas visibles: sobre la fila del propio ADMIN, "Desactivar" y "Cambiar rol" aparecen **deshabilitados con tooltip** "No puedes modificar tu propia cuenta". Confirmación obligatoria al desactivar.
- El ADMIN no ve contenido de procedimientos: su Panel muestra solo conteos de usuarios y accesos directos a Usuarios y Bitácora.

---

## 5. Accesibilidad (mínimos, WCAG 2.1 AA)

- Contraste según §2.1; probar con el validador antes de cerrar la pantalla.
- Todo operable con teclado; orden de tabulación = orden visual; foco siempre visible.
- Áreas táctiles ≥ 40 × 40 px.
- Campos con `label` real, errores con `aria-describedby`, avisos con `role="alert"`/`status`.
- Íconos decorativos `aria-hidden`; íconos con significado llevan texto o `aria-label`.
- Tablas con `<th scope>`; la navegación con `<nav aria-label>` y `aria-current="page"`.
- No transmitir estado solo con color.

## 6. Iconografía e imágenes

- **Lucide** (ya instalado, `lucide-react`), trazo 1.5 px, tamaño 16/20 px, color heredado. Íconos de color solo dentro de cuadros suaves en tarjetas seleccionables.
- Sin fotografías de stock ni logos de terceros. Si se muestran capturas del producto (como ref-3), usar capturas reales de la app en perspectiva suave sobre el hero.

## 7. Implementación

- Stack ya presente: React 18 + Tailwind 4 (`@theme`) + Lucide. **No agregar librería de componentes**; los componentes de §3 se construyen en `ui.tsx`.
- Sustituir los tokens actuales del prototipo (estilo Apple: `--accent #0071e3`, modo oscuro automático) por los de §2. Las pantallas existentes (Expediente, Bitácora, Cuestionario) se migran a tokens nuevos sin cambiar su lógica.
- Cada pantalla nueva: revisar estados vacío, carga, error y permisos antes de darla por terminada.

## 8. Decisiones abiertas (confirmar con el equipo)

1. **Login claro + hero oscuro** (dividido) en lugar de login completamente oscuro: el brief original pedía fondo oscuro con halo azul y tarjeta de cristal; las referencias son claras. Se concilió con el layout dividido de ref-1. Cambiar si se prefiere el login oscuro completo.
2. **Color de acción principal:** negro grafito (referencias) vs. azul (prototipo actual). Se propone grafito, con azul solo como acento.
3. **Tipografías:** Inter + serif de acento autoalojadas; confirmar licencias aceptables para el PAP.
4. **Modo oscuro:** se difiere; el prototipo actual lo tenía automático y se eliminará.
