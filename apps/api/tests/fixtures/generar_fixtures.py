"""Genera tests/fixtures/prueba-mixto.pdf: 3 páginas; la 2 es una imagen (sin texto nativo) para probar el OCR.
Uso: python3 tests/fixtures/generar_fixtures.py   (requiere reportlab y Pillow)."""
from pathlib import Path
import io
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

aqui = Path(__file__).parent
FUENTES = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
fuente = next(f for f in FUENTES if Path(f).exists())

pagina1 = ["LPL 999/2026 - Adquisición de equipo de cómputo", "Publicación de la convocatoria: 20 de noviembre de 2026.",
           "Apertura de proposiciones: 25 de noviembre de 2026 a las 13:30 horas.", "Método de evaluación: binario. Adjudicación por partida."]
pagina2 = ["Anexo 1. Partida 1: 38 laptops con memoria RAM de 16 GB.", "Garantía: tres años en sitio.",
           "Entrega en un plazo de 15 días naturales.", "El licitante debe presentar carta de garantía del fabricante."]
pagina3 = ["Fallo: 15 de diciembre de 2026.", "No se solicitan muestras físicas ni visita de campo.", "Las proposiciones conjuntas están permitidas."]

def imagen_de_texto(lineas):
    w, h = 2480, 3508  # A4 a 300 dpi
    img = Image.new("L", (w, h), 255)
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(fuente, 64)
    y = 300
    for l in lineas:
        d.text((200, y), l, font=f, fill=0)
        y += 130
    return img

c = canvas.Canvas(str(aqui / "prueba-mixto.pdf"), pagesize=A4)
W, H = A4
for lineas in (pagina1,):
    y = H - 100
    c.setFont("Helvetica", 12)
    for l in lineas:
        c.drawString(60, y, l); y -= 24
    c.showPage()
buf = io.BytesIO(); imagen_de_texto(pagina2).save(buf, "PNG"); buf.seek(0)
from reportlab.lib.utils import ImageReader
c.drawImage(ImageReader(buf), 0, 0, width=W, height=H)  # página escaneada: solo imagen
c.showPage()
y = H - 100; c.setFont("Helvetica", 12)
for l in pagina3:
    c.drawString(60, y, l); y -= 24
c.showPage()
c.save()
print("listo")
