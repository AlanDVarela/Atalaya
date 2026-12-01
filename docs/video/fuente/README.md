# Fuente del video de presentación

Video completo de Atalaya (122 s, 1920×1080, 30 fps) generado con `/brag-slim` a partir de [`../../GUION_VIDEO.md`](../../GUION_VIDEO.md). Cada cuadro es función del tiempo, así que se puede regenerar igual.

| Archivo | Qué hace |
| --- | --- |
| `audio.py` | Voz en off con `say` (voz Paulina, es-MX), música y efectos sobre una rejilla de 120 BPM, y `timeline.js` (inicio de cada escena y subtítulos). |
| `video.html` | Las 13 escenas. Usa las capturas de `docs/capturas/`, los diagramas de `docs/diagramas/` y el logo `atalaya-logo.png` (derivado de `atalaya.png`) sobre placa blanca. |
| `render.mjs` | Dibuja `video.html` cuadro por cuadro con Chrome sin pantalla (`frames` o `stills`). |

```bash
export WORK=/tmp/atalaya-video                         # frames y audio intermedios (no van al repositorio)
python3 audio.py                                       # voz, música y timeline.js
for i in 0 1 2 3; do node render.mjs frames $WORK/frames $((i*915)) $(( i==3 ? 3660 : (i+1)*915 )) $((9560+i)) & done; wait
ffmpeg -framerate 30 -i $WORK/frames/f%05d.jpg -i $WORK/audio.wav -c:v libx264 -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -shortest ../atalaya-presentacion-completo.mp4
```

Requiere macOS (`say`, `afconvert`), Chrome, `ffmpeg`, Python 3 con `numpy` y Node 22+. Para cambiar el texto de una escena, edita `ESCENAS` en `audio.py` y la escena en `video.html`; los tiempos se recalculan solos.
