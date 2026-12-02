"""
Prepara los fotogramas del DRACO INFERNAL (evento "Aliento del Dragón Ancestral" de Nido).

Fuentes (docs/referencias/draco/, del usuario):
  - vuelo.gif: 24 fotogramas de vuelo con transparencia real (los mismos de hoja-vuelo.webp, sin números ni halo).
  - hoja-ataque.webp: 6 × 4 celdas de 250 × 125 con número, fondo de humo semitransparente y el fuego pintado.

Resultado (src/client/assets/events/):
  - draco-vuelo.webp y draco-aliento.webp: tiras de 24 celdas iguales, sin fondo ni números.
  - draco.json: tamaño de celda, punto de anclaje (hocico) y escala para que los dos juegos de fotogramas
    tengan el mismo tamaño en pantalla.
En los fotogramas de ataque se QUITA el fuego (píxeles de llama conectados a la llamarada): el juego dibuja el
fuego como una capa aparte, como pidió el usuario. Uso: python3 tools/cut-dragon.py
"""
import json
import sys
import numpy as np
from PIL import Image, ImageSequence
import cv2

SRC = 'docs/referencias/draco'
OUT = 'src/client/assets/events'


def bbox(a):
    ys, xs = np.where(a[:, :, 3] > 0)
    return xs.min(), ys.min(), xs.max(), ys.max()


def snout(a):
    """Punto más adelantado del dragón (mira a la derecha): x máxima y la y media de esa columna."""
    x0, y0, x1, y1 = bbox(a)
    ys = np.where(a[:, x1 - 2:x1 + 1, 3].max(axis=1) > 0)[0]
    return int(x1), int(ys.mean())


# ---------- Vuelo ----------
fly = [np.array(f.convert('RGBA')) for f in ImageSequence.Iterator(Image.open(f'{SRC}/vuelo.gif'))]
assert len(fly) == 24, len(fly)
for a in fly:
    a[:, :, 3] = np.where(a[:, :, 3] > 128, 255, 0)
fb = np.array([bbox(a) for a in fly])
fx0, fy0, fx1, fy1 = fb[:, 0].min(), fb[:, 1].min(), fb[:, 2].max(), fb[:, 3].max()
fly = [a[fy0:fy1 + 1, fx0:fx1 + 1] for a in fly]
fh, fw = fly[0].shape[:2]

# ---------- Ataque ----------
sheet = np.array(Image.open(f'{SRC}/hoja-ataque.webp').convert('RGBA'))
CW, CH = 250, 125
atk = []
fire_px = []
for i in range(24):
    c = sheet[(i // 6) * CH:(i // 6 + 1) * CH, (i % 6) * CW:(i % 6 + 1) * CW].copy()
    c[:34, :50] = 0                      # número del fotograma
    c[:, :, 3] = np.where(c[:, :, 3] > 140, 255, 0)  # fuera el humo y el halo semitransparente
    r, g, b = (c[:, :, k].astype(int) for k in range(3))
    # Llama: cálida, brillante y con poco azul (el hueso del dragón es beige: azul alto).
    flame = (c[:, :, 3] > 0) & (r > 200) & (g > 90) & (b < 120) & (r - b > 120)
    removed = 0
    cols = np.arange(CW)[None, :]
    # Solo los fotogramas 7–18 llevan llamarada; en 1–6 el brillo de la boca es la preparación y se conserva.
    if 6 <= i <= 17:
        n, lab = cv2.connectedComponents(flame.astype(np.uint8), connectivity=8)
        start = CW
        for k in range(1, n):
            ys, xs = np.where(lab == k)
            if xs.max() >= 190 or (len(xs) > 25 and xs.min() > 170):
                start = min(start, int(xs.min()))
                c[cv2.dilate((lab == k).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & (cols >= xs.min() - 4)] = 0
        if start < CW:
            # Por delante de donde empieza la llama, fuera los filamentos finos (borde rojo de la llama): una
            # apertura morfológica conserva la mandíbula (gruesa) y quita lo de 1–3 píxeles de grosor.
            region = (cols >= start - 6) & (c[:, :, 3] > 0)
            opened = cv2.morphologyEx(region.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)).astype(bool)
            kill = region & ~opened
            c[kill] = 0
        removed = int((sheet[(i // 6) * CH:(i // 6 + 1) * CH, (i % 6) * CW:(i % 6 + 1) * CW, 3] > 140).sum() - (c[:, :, 3] > 0).sum())
    # Chispas o restos sueltos: se queda el cuerpo (componente mayor) y las piezas grandes.
    n2, lab2, st, _ = cv2.connectedComponentsWithStats((c[:, :, 3] > 0).astype(np.uint8), connectivity=8)
    big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    for k in range(1, n2):
        # En los fotogramas de llamarada (7–18) todo lo que no está unido al cuerpo es fuego.
        if k != big and (st[k, cv2.CC_STAT_AREA] < 60 or 6 <= i <= 17):
            c[lab2 == k] = 0
    atk.append(c)
    fire_px.append(removed)

# Escala: misma longitud de cuerpo en el primer fotograma de cada juego (pose de alas parecida).
def body_len(a):
    x0, y0, x1, y1 = bbox(a)
    return x1 - x0

scale_atk = body_len(fly[0]) / body_len(atk[0])
ab = np.array([bbox(a) for a in atk])
ax0, ay0, ax1, ay1 = ab[:, 0].min(), ab[:, 1].min(), ab[:, 2].max(), ab[:, 3].max()
atk = [a[ay0:ay1 + 1, ax0:ax1 + 1] for a in atk]
ah, aw = atk[0].shape[:2]


# ---------- Nitidez: ampliación con Real-ESRGAN ----------
# Los originales miden ~250 px y en pantalla el dragón ocupa ~640 px. Ampliarlos píxel a píxel los hacía ver
# toscos; se amplían ×4 con Real-ESRGAN (red neuronal de ampliación, no redibuja: conserva forma y colores) y se
# reducen con Lanczos al tamaño EXACTO de pantalla. Modelo: realesrgan-x4 en ONNX (no se guarda en el repositorio,
# 67 MB): https://huggingface.co/imgdesignart/realesrgan-x4-onnx → onnx/model.onnx. Uso:
#   python3 tools/cut-dragon.py ruta/al/model.onnx
# Sin modelo se amplía con Lanczos (más suave, menos nítido).
DISPLAY = 2.5  # píxeles del mapa por píxel del fotograma de vuelo original
COLS = 6


def upscaler():
    if len(sys.argv) < 2:
        return None
    import onnxruntime as ort
    sess = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
    name = sess.get_inputs()[0].name

    def run(rgb):
        h, w = rgb.shape[:2]
        T, O = 64, 8
        S = T - 2 * O
        pad = cv2.copyMakeBorder(rgb, O, O + (-h) % S, O, O + (-w) % S, cv2.BORDER_REFLECT)
        out = np.zeros(((pad.shape[0] - 2 * O) * 4, (pad.shape[1] - 2 * O) * 4, 3), np.float32)
        for y in range(0, pad.shape[0] - 2 * O, S):
            for x in range(0, pad.shape[1] - 2 * O, S):
                t = pad[y:y + T, x:x + T].astype(np.float32) / 255
                r = sess.run(None, {name: t.transpose(2, 0, 1)[None]})[0][0].transpose(1, 2, 0)
                out[y * 4:(y + S) * 4, x * 4:(x + S) * 4] = r[O * 4:(O + S) * 4, O * 4:(O + S) * 4]
        return (np.clip(out[:h * 4, :w * 4], 0, 1) * 255).astype(np.uint8)
    return run


SR = upscaler()


def enlarge(a, factor):
    """Fotograma RGBA → ampliado `factor` veces, nítido, con borde limpio (sin halo)."""
    h, w = a.shape[:2]
    W, H = round(w * factor), round(h * factor)
    rgb = cv2.inpaint(np.ascontiguousarray(a[:, :, :3]), (a[:, :, 3] == 0).astype(np.uint8), 3, cv2.INPAINT_TELEA)
    if SR:
        big = SR(rgb)
        rgb = np.array(Image.fromarray(big).resize((W, H), Image.LANCZOS))
    else:
        rgb = np.array(Image.fromarray(rgb).resize((W, H), Image.LANCZOS))
    al = cv2.resize(a[:, :, 3], (W, H), interpolation=cv2.INTER_CUBIC)
    al = cv2.GaussianBlur(al, (3, 3), 0)
    # Borde con un píxel de suavizado (antialias) en vez de escalones.
    al = np.clip((al.astype(np.float32) - 96) * 255 / 64, 0, 255).astype(np.uint8)
    return np.dstack([rgb, al])


def grid(frames, path):
    h, w = frames[0].shape[:2]
    rows = (len(frames) + COLS - 1) // COLS
    s = Image.new('RGBA', (w * COLS, h * rows))
    for i, a in enumerate(frames):
        s.paste(Image.fromarray(a), ((i % COLS) * w, (i // COLS) * h))
    s.save(path, quality=92, method=6, alpha_quality=100)
    return w, h


fly_f = DISPLAY
atk_f = DISPLAY * scale_atk
fly_big = [enlarge(a, fly_f) for a in fly]
atk_big = [enlarge(a, atk_f) for a in atk]
FW, FH = grid(fly_big, f'{OUT}/draco-vuelo.webp')
AW, AH = grid(atk_big, f'{OUT}/draco-aliento.webp')
sc = lambda p, f: [round(p[0] * f), round(p[1] * f)]
meta = {
    # Tamaños ya en píxeles del mapa (escala 1 en el juego).
    'fly': {'w': FW, 'h': FH, 'cols': COLS, 'frames': 24, 'anchor': sc(snout(fly[0]), fly_f), 'scale': 1},
    'breath': {'w': AW, 'h': AH, 'cols': COLS, 'frames': 24, 'anchor': sc(snout(atk[0]), atk_f), 'scale': 1,
               # Boca abierta de cada fotograma (punto de salida del fuego), en píxeles de su celda.
               'mouth': [sc(snout(a), atk_f) for a in atk]},
}
json.dump(meta, open(f'{OUT}/draco.json', 'w'), indent=1)
print('vuelo', FW, FH, '· aliento', AW, AH, '· escala ataque', round(scale_atk, 3), '· Real-ESRGAN' if SR else '· Lanczos')
print('píxeles de fuego quitados por fotograma', fire_px)
