"""Genera las bases de EJEMPLO (ficticias) para la demostración: dos PDF con el mismo orden que unas bases reales.
La página del Anexo 1 con las especificaciones va ESCANEADA (solo imagen) para mostrar el OCR.
Uso: python3 apps/api/prisma/seed-data/generar_ejemplos.py   (requiere reportlab y Pillow)"""
import io
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas

SALIDA = [Path(__file__).parent / "ejemplos", Path(__file__).parents[4] / "docs" / "ejemplos-bases"]
FUENTES = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
FUENTE = next(f for f in FUENTES if Path(f).exists())
W, H = A4

def pagina_texto(c, titulo, lineas, pie):
    c.setFont("Helvetica-Bold", 15); c.drawString(56, H - 70, titulo)
    y = H - 104
    for l in lineas:
        if l == "":
            y -= 8; continue
        negrita = l.startswith("##")
        fuente = "Helvetica-Bold" if negrita else "Helvetica"
        c.setFont(fuente, 11 if negrita else 10.5)
        # Ajuste de línea para que nada se salga de la página
        for k, parte in enumerate(simpleSplit(l.lstrip("# "), fuente, 11 if negrita else 10.5, W - 112)):
            c.drawString(56 + (14 if k else 0), y, parte); y -= 16
        y -= 2
    c.setFont("Helvetica-Oblique", 8); c.drawString(56, 40, pie); c.showPage()

def pagina_escaneada(c, titulo, lineas):
    img = Image.new("L", (2480, 3508), 255); d = ImageDraw.Draw(img)
    fb = ImageFont.truetype(FUENTE, 68); f = ImageFont.truetype(FUENTE, 54)
    d.text((220, 260), titulo, font=fb, fill=0); y = 420
    for l in lineas:
        if l == "": y += 40; continue
        d.text((220, y), l, font=f, fill=0); y += 92
    buf = io.BytesIO(); img.save(buf, "PNG"); buf.seek(0)
    c.drawImage(ImageReader(buf), 0, 0, width=W, height=H); c.showPage()

def construir(nombre, pie, paginas):
    for carpeta in SALIDA:
        carpeta.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(SALIDA[0] / nombre), pagesize=A4)
    for kind, titulo, lineas in paginas:
        (pagina_texto if kind == "texto" else None) and pagina_texto(c, titulo, lineas, pie)
        if kind == "scan": pagina_escaneada(c, titulo, lineas)
    c.save()
    (SALIDA[1] / nombre).write_bytes((SALIDA[0] / nombre).read_bytes())

PIE = "DOCUMENTO DE EJEMPLO FICTICIO para demostración de Atalaya. No es una convocatoria real."

# ───────── Bienes: equipo de cómputo ─────────
construir("Bases-LPL-101-2026-equipo-de-computo.pdf", PIE, [
 ("texto", "CONVOCATORIA · Licitación Pública Local LPL 101/2026", [
  "##Adquisición de equipo de cómputo para el Instituto de Capacitación del Estado (ejemplo)", "",
  "Dependencia solicitante: Instituto de Capacitación del Estado", "Número de procedimiento: LPL 101/2026",
  "Carácter: Local. Sin concurrencia del Comité.", "Publicación de la convocatoria: 8 de febrero de 2027.",
  "Recepción de preguntas: hasta el 10 de febrero de 2027 a las 14:00 horas, por correo electrónico.",
  "Junta aclaratoria: 11 de febrero de 2027 a las 13:00 horas.", "Presentación y apertura de proposiciones: 15 de febrero de 2027 a las 14:00 horas.",
  "Fallo: 5 de marzo de 2027.", "", "Contacto para dudas: Mariana Ríos, tel. 33 1234 5678 ext. 210, mariana.rios@ejemplo.gob.mx"]),
 ("texto", "PORTADA", [
  "Tipo de contrato: Cerrado.", "Adjudicación: Por partida.", "Método de evaluación: Binario.", "Proposiciones conjuntas: No.",
  "Tipo de plazos: Normales.", "Tipo de anexo: Público.", "Número de aprovisionamiento: 43-101-2027.", "Testigo social: No participa.",
  "Visita de campo: No aplica.", "Muestra física: No aplica.", "Fuente de recursos: Recursos propios. Ejercicio 2027.",
  "Plazo para preparar la propuesta: 8 días.", "Firma la convocatoria: Lic. Roberto Salas, Director General de Administración."]),
 ("texto", "CALENDARIO", [
  "Junta aclaratoria: 11 de febrero de 2027. Registro de 12:20 a 12:50 horas. Inicio 13:00 horas. Lugar: Sala de juntas, piso 2.",
  "Presentación y apertura: 15 de febrero de 2027. Registro de 13:20 a 13:50 horas. Inicio 14:00 horas. Lugar: Sala de juntas, piso 2.",
  "Fallo: dentro de los veinte días naturales siguientes a la apertura, diferibles por otros veinte. Publicación digital."]),
 ("texto", "BASES GENERALES (resumen del ejemplo)", [
  "1. Antecedentes. 2. Definiciones. 3. Objetivo. 4. Etapas del procedimiento.", "5. Requisitos de las proposiciones: documentos públicos, propuesta técnica y económica.",
  "6. Condiciones generales: desechamiento, adjudicación, criterios de evaluación y licitación desierta.",
  "8. Garantía de cumplimiento: 10 % del monto del contrato.", "9. Pago: dentro de los 20 días naturales siguientes a la entrega de la factura.",
  "Todo artículo citado en estas bases debe verificarse con el área jurídica."]),
 ("texto", "ANEXO 1 · ANEXO TÉCNICO (parte 1)", [
  "##Objeto: Adquisición de equipo de cómputo para renovar los equipos obsoletos del Instituto.",
  "Justificación: Renovar el equipo que ya cumplió su vida útil y garantizar la continuidad de los cursos.", "",
  "##Partida 1: Laptop de oficina — 38 piezas", "Garantía: Tres años en sitio, con carta del fabricante.",
  "• Procesador: Intel Core i5 de 12.ª generación o superior", "• Memoria RAM: 16 GB DDR4", "• Almacenamiento: SSD de 512 GB",
  "• Pantalla: 14 pulgadas Full HD"]),
 ("scan", "ANEXO 1 · ANEXO TÉCNICO (parte 2, escaneada)", [
  "Partida 2: Monitor de 24 pulgadas — 15 piezas", "Garantía: Un año con el proveedor.", "- Resolución: Full HD 1920 x 1080", "- Conexiones: HDMI y DisplayPort", "",
  "Obligaciones de los participantes:", "- Presentar fichas técnicas de cada partida.", "- Presentar carta del fabricante que respalde la garantía.",
  "- Entregar los bienes en un plazo de 15 días naturales."]),
])

# ───────── Servicios ─────────
construir("Bases-LPL-102-2026-servicio-capacitacion.pdf", PIE, [
 ("texto", "CONVOCATORIA · Licitación Pública Local LPL 102/2026", [
  "##Servicio de capacitación en atención ciudadana para personal operativo (ejemplo)", "",
  "Dependencia solicitante: Secretaría de Servicios al Ciudadano", "Número de procedimiento: LPL 102/2026",
  "Carácter: Local. Sin concurrencia del Comité.", "Publicación de la convocatoria: 15 de febrero de 2027.",
  "Recepción de preguntas: hasta el 17 de febrero de 2027 a las 15:00 horas, por correo electrónico.",
  "Junta aclaratoria: 18 de febrero de 2027 a las 11:00 horas.", "Presentación y apertura de proposiciones: 23 de febrero de 2027 a las 11:00 horas.",
  "Fallo: 12 de marzo de 2027.", "", "Contacto para dudas: Andrés Lugo, tel. 33 8765 4321, andres.lugo@ejemplo.gob.mx"]),
 ("texto", "ANEXO 1 · MEMORÁNDUM", [
  "De: Dirección de Atención Ciudadana (Secretaría de Servicios al Ciudadano)", "Asunto: Especificaciones técnicas del servicio de capacitación", "",
  "##Objetivo: Fortalecer las habilidades de atención al público del personal operativo de ventanilla.",
  "Objeto: Servicio de capacitación en atención ciudadana para 120 personas.", "Justificación: Reducir quejas y tiempos de atención en las ventanillas.", "",
  "##Especificaciones del servicio (módulos)", "Módulo 1 — Trato amable y comunicación: 3 sesiones de 4 horas.",
  "Módulo 2 — Manejo de quejas: 2 sesiones de 4 horas.", "Módulo 3 — Evaluación final: 1 sesión de 2 horas."]),
 ("scan", "ANEXO 1 · REQUISITOS DE EXPERIENCIA (escaneada)", [
  "Requisito 1: Dos años de experiencia en capacitación a personal de gobierno.", "Documentos que lo acreditan: Contratos o constancias de servicios similares.",
  "Justificación: Asegurar que el licitante conoce el contexto de la atención pública.", "",
  "Requisito 2: Instructores con licenciatura y certificación vigente.", "Documentos que lo acreditan: Títulos y certificados de los instructores.",
  "Justificación: Garantizar la calidad de la capacitación.", "",
  "Contrato: Cerrado. Adjudicación: A un solo proveedor.", "Forma de entrega: Por sesiones, con lista de asistencia.", "Lugar de entrega: Auditorio de la Secretaría.",
  "Fecha final del contrato: 30 de abril de 2027."]),
])
print("listo")
