"""Voz en off (macOS `say`, voz Paulina es-MX), música y efectos del video de Atalaya.
Todo cae en una misma rejilla: 120 BPM (1 tiempo = 0.5 s). Produce $WORK/audio.wav y docs/video/fuente/timeline.js
(que lee video.html para saber cuándo empieza cada escena y cada subtítulo).
Uso: WORK=/ruta/de/trabajo python3 audio.py"""
import json, math, os, subprocess, wave
import numpy as np

SR = 44100
WORK = os.environ.get('WORK', '/tmp/atalaya-video')
AQUI = os.path.dirname(os.path.abspath(__file__))
os.makedirs(WORK, exist_ok=True)
BPM = 120
BEAT = 60 / BPM

# (duración mínima, voz [fonética], subtítulo)
ESCENAS = [
 (5, "Comprar para un gobierno empieza con un documento. Y ese documento se arma a mano.", "Comprar para un gobierno empieza con un documento. Y ese documento se arma a mano."),
 (7, "Cuatro áreas, correos y hojas de cálculo. El resultado: datos que faltan, fechas que no cuadran, y nadie sabe quién decidió qué.", "Cuatro áreas, correos y hojas de cálculo. El resultado: datos que faltan, fechas que no cuadran, y nadie sabe quién decidió qué."),
 (5, "Las herramientas existentes ayudan a ganar licitaciones. Casi ninguna ayuda a quien las redacta.", "Las herramientas existentes ayudan a ganar licitaciones. Casi ninguna ayuda a quien las redacta."),
 (6, "Atalaya apoya a las dependencias a preparar sus solicitudes de compra: una sola captura, tres documentos, revisión humana en cada etapa.", "Atalaya apoya a las dependencias a preparar sus solicitudes de compra: una sola captura, tres documentos, revisión humana en cada etapa."),
 (6, "Guía la captura en cinco pasos, avisa de errores al escribir y guarda un borrador automático.", "Guía la captura en cinco pasos, avisa de errores al escribir y guarda un borrador automático."),
 (9, "También puedes contarle a la inteligencia artificial lo que necesitas. Clod llena el formulario y te pregunta, una cosa a la vez, lo que falta. Solo propone: nada se guarda hasta que una persona lo revisa.", "También puedes contarle a la inteligencia artificial lo que necesitas. Claude llena el formulario y te pregunta, una cosa a la vez, lo que falta. Solo propone: nada se guarda hasta que una persona lo revisa."),
 (6, "Con esos datos arma la portada, el calendario y el anexo técnico, en el formato estándar, siempre como borrador.", "Con esos datos arma la portada, el calendario y el anexo técnico, en el formato estándar, siempre como borrador."),
 (7, "La revisión técnica, la jurídica y la autoridad aprueban o rechazan con motivo. Hasta que alguien lo autoriza, sigue siendo un borrador.", "La revisión técnica, la jurídica y la autoridad aprueban o rechazan con motivo. Hasta que alguien lo autoriza, sigue siendo un borrador."),
 (6, "El asistente responde con los datos de tu dependencia y cita de dónde sale cada dato. Si no lo sabe, lo dice.", "El asistente responde con los datos de tu dependencia y cita de dónde sale cada dato. Si no lo sabe, lo dice."),
 (8, "Cada dato pasa por la A P I, que valida, aplica roles y limita todo a la dependencia. A Clod solo viaja lo necesario, y lo que devuelve es una propuesta.", "Cada dato pasa por la API, que valida, aplica roles y limita todo a la dependencia. A Claude solo viaja lo necesario, y lo que devuelve es una propuesta."),
 (8, "Cada acción queda en una bitácora de solo adición, con huellas encadenadas. Hay roles, aislamiento por dependencia, clasificación de la información y cierre por inactividad.", "Cada acción queda en una bitácora de solo adición, con huellas encadenadas. Hay roles, aislamiento por dependencia, clasificación de la información y cierre por inactividad."),
 (9, "Hoy el MVP corre en local, con un solo tipo de procedimiento: la licitación pública de bienes y servicios. Lo que aún es simulado está marcado. Después, el mismo código pasa a la nube.", "Hoy el MVP corre en local, con un solo tipo de procedimiento: la licitación pública de bienes y servicios. Lo que aún es simulado está marcado. Después, el mismo código pasa a la nube."),
 (6, "Atalaya apoya a quien compra: menos errores, un mismo formato y un registro de quién decidió qué.", "Atalaya apoya a quien compra: menos errores, un mismo formato y un registro de quién decidió qué."),
]
LEAD = 0.6   # la voz entra un poco después del corte
COLA = 0.6

def leer(path):
    with wave.open(path) as w:
        d = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        return d if w.getnchannels() == 1 else d.reshape(-1, w.getnchannels()).mean(1)

# ───────── 1. voz y línea de tiempo ─────────
voces, escenas, t = [], [], 0.0
for i, (dmin, voz, sub) in enumerate(ESCENAS):
    aiff, wav = f'{WORK}/v{i:02d}.aiff', f'{WORK}/v{i:02d}.wav'
    if not os.path.exists(wav):
        subprocess.run(['say', '-v', 'Paulina', '-r', '205', '-o', aiff, voz], check=True)
        subprocess.run(['afconvert', '-f', 'WAVE', '-d', f'LEI16@{SR}', '-c', '1', aiff, wav], check=True)
    v = leer(wav)
    # recorta silencios de los extremos
    idx = np.where(np.abs(v) > 0.01)[0]; v = v[idx[0]:idx[-1] + 1]
    v = v / (np.abs(v).max() or 1) * 0.9
    dur_voz = len(v) / SR
    D = max(dmin, math.ceil(LEAD + dur_voz + COLA))
    frases = [x.strip() for x in sub.replace('? ', '?|').replace('. ', '.|').split('|') if x.strip()]
    tot = sum(len(f) for f in frases); acc = 0; subs = []
    for f in frases:
        a = LEAD + dur_voz * acc / tot; acc += len(f); b = LEAD + dur_voz * acc / tot
        subs.append({'t0': round(a, 2), 't1': round(min(b + 0.35, D - 0.2), 2), 'text': f})
    escenas.append({'s': t, 'd': D, 'voz0': LEAD, 'voz1': round(LEAD + dur_voz, 2), 'subs': subs})
    voces.append((t + LEAD, v))
    t += D
T = t
# eventos (tiempo relativo a su escena) que comparten imagen y sonido
S = lambda i: escenas[i]['s']
D = lambda i: escenas[i]['d']
EV = {
 'sello1': 3.0,                       # escena 1: cae el sello rojo
 'pops2': [2.6, 3.7, 4.8, 5.9],       # escena 2: aparecen los cuatro errores
 'alter11': 5.2,                      # escena 11: se altera un registro
 'sello8': D(7) - 2.6,                # escena 8: sello AUTORIZADO
 'flujo10': [0.8 + k * 1.1 + 1.0 for k in range(7)],  # escena 10: llega cada paquete
 'toggle12': D(11) * 0.5,             # escena 12: de local a AWS
}
tl = {'T': T, 'scenes': escenas, 'ev': EV, 'bpm': BPM}
open(f'{AQUI}/timeline.js', 'w').write('window.TL=' + json.dumps(tl, ensure_ascii=False) + ';')
print('duración total', T, 's;', [e['d'] for e in escenas])

# ───────── 2. música y efectos (una sola rejilla de 120 BPM) ─────────
N = int(T * SR)
tt = np.arange(N) / SR
rng = np.random.default_rng(7)
hz = lambda n: 440 * 2 ** ((n - 69) / 12)

def nota(f, t0, dur, vol, ataque=0.02, caida=0.0, arm=(1.0,)):
    i0 = int(t0 * SR); n = int(dur * SR)
    if i0 >= N or n <= 0: return np.zeros(0), i0
    x = np.arange(n) / SR
    s = sum(a * np.sin(2 * np.pi * f * (k + 1) * x) for k, a in enumerate(arm))
    env = np.minimum(1, x / max(ataque, 1e-3)) * (np.exp(-x * caida) if caida else np.minimum(1, (dur - x) / 0.25))
    return s * env * vol, i0
def poner(buf, par):
    s, i0 = par
    if len(s) == 0: return
    j = min(N, i0 + len(s)); buf[i0:j] += s[:j - i0]

musica = np.zeros(N, dtype=np.float64)
sfx = np.zeros(N, dtype=np.float64)
# progresión en La menor, cada compás de 4 tiempos (2 s): Am F C G
acordes = [[45, 52, 57, 60], [41, 48, 53, 57], [48, 55, 60, 64], [43, 50, 55, 59]]
compases = int((T + 0.5) / (BEAT * 4)) + 1
for c in range(compases):
    ac = acordes[c % 4]; t0 = c * BEAT * 4
    entra = 1.0 if t0 >= escenas[3]['s'] - 0.01 else 0.55           # más ligera en el problema, se abre con Atalaya
    for n in ac:                                                      # colchón
        poner(musica, nota(hz(n + 12), t0, BEAT * 4 + 0.6, 0.050 * entra, ataque=0.6, arm=(1, 0.35, 0.12)))
        poner(musica, nota(hz(n + 12) * 1.004, t0, BEAT * 4 + 0.6, 0.040 * entra, ataque=0.7, arm=(1, 0.3)))
    poner(musica, nota(hz(ac[0] - 12), t0, BEAT * 3.6, 0.20, ataque=0.03, caida=1.3, arm=(1, 0.25)))   # bajo en el 1
    for k in range(8):                                                # arpegio en corcheas
        if t0 < escenas[3]['s'] - 0.01 and k % 2: continue
        f = hz(ac[(k * 3 + 1) % 4] + 24)
        poner(musica, nota(f, t0 + k * BEAT / 2, 0.5, 0.050 * (0.8 if k % 2 else 1.0), ataque=0.004, caida=7, arm=(1, 0.3, 0.1)))
    if t0 >= escenas[3]['s'] - 0.01:                                  # pulso suave desde la revelación
        for b in (0, 2):
            x = np.arange(int(0.28 * SR)) / SR
            kick = np.sin(2 * np.pi * (45 + 75 * np.exp(-x * 28)) * x) * np.exp(-x * 11) * 0.30
            poner(musica, (kick, int((t0 + b * BEAT) * SR)))
        for b in (1, 3):
            x = np.arange(int(0.06 * SR)) / SR
            hat = rng.standard_normal(len(x)) * np.exp(-x * 70) * 0.025
            poner(musica, (np.diff(hat, prepend=0), int((t0 + b * BEAT) * SR)))

def whoosh(t0, dur=0.55, vol=0.16):
    n = int(dur * SR); x = np.linspace(0, 1, n)
    ruido = rng.standard_normal(n)
    fc = 0.02 + 0.40 * x ** 1.5; y = np.zeros(n); p = 0.0
    for i in range(n):
        p += fc[i] * (ruido[i] - p); y[i] = p
    env = np.sin(np.pi * x) ** 2
    poner(sfx, (np.diff(y, prepend=0) * 6 * env * vol, int(t0 * SR)))
def golpe(t0, vol=0.7):
    x = np.arange(int(0.7 * SR)) / SR
    s = np.sin(2 * np.pi * (52 + 40 * np.exp(-x * 20)) * x) * np.exp(-x * 7) * vol + rng.standard_normal(len(x)) * np.exp(-x * 60) * 0.12
    poner(sfx, (s, int(t0 * SR)))
def pop(t0, vol=0.10):
    x = np.arange(int(0.16 * SR)) / SR
    poner(sfx, (np.sin(2 * np.pi * (500 + 600 * np.exp(-x * 30)) * x) * np.exp(-x * 24) * vol, int(t0 * SR)))
def tick(t0, vol=0.05):
    x = np.arange(int(0.04 * SR)) / SR
    poner(sfx, (np.sin(2 * np.pi * 1800 * x) * np.exp(-x * 120) * vol, int(t0 * SR)))
def campana(t0, vol=0.08):
    x = np.arange(int(1.4 * SR)) / SR
    poner(sfx, ((np.sin(2 * np.pi * 659 * x) + 0.6 * np.sin(2 * np.pi * 987 * x)) * np.exp(-x * 3.2) * vol, int(t0 * SR)))

for i in range(1, len(escenas)): whoosh(S(i) - 0.30)                   # barrido en cada corte (sobre el tiempo)
golpe(S(0) + EV['sello1'])
for u in EV['pops2']: pop(S(1) + u)
for u in EV['flujo10']: tick(S(9) + u)
golpe(S(10) + EV['alter11'], 0.35); pop(S(10) + EV['alter11'], 0.14)
golpe(S(7) + EV['sello8']); campana(S(7) + EV['sello8'] + 0.05)
whoosh(S(3) + 0.0, 0.9, 0.12)

# reverberación corta sobre música y efectos
ir = rng.standard_normal(int(1.3 * SR)) * np.exp(-np.arange(int(1.3 * SR)) / SR * 4.2)
def reverb(x, mezcla):
    n = 1 << int(np.ceil(np.log2(len(x) + len(ir))))
    y = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)[:len(x)]
    return x * (1 - mezcla) + y / (np.abs(y).max() or 1) * np.abs(x).max() * mezcla
bus = reverb(musica, 0.22) + reverb(sfx, 0.12)

# voz y «ducking» de la música
voz = np.zeros(N)
for t0, v in voces:
    i0 = int(t0 * SR); voz[i0:i0 + len(v)] += v
act = np.convolve(np.abs(voz), np.ones(int(0.08 * SR)) / int(0.08 * SR), mode='same') > 0.02
act = np.convolve(act.astype(float), np.ones(int(0.35 * SR)) / int(0.35 * SR), mode='same')
duck = 1 - 0.50 * np.clip(act * 1.6, 0, 1)
fin = np.clip(tt / 1.0, 0, 1) * np.clip((tt[-1] - tt) / 1.6, 0, 1)        # entrada y salida suaves
mezcla = (bus * duck * 0.95 + voz * 0.95) * fin
pico = np.abs(mezcla).max(); mezcla = mezcla / pico * 0.89
with wave.open(f'{WORK}/audio.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mezcla * 32767).astype(np.int16).tobytes())
print('audio listo', f'{WORK}/audio.wav')
