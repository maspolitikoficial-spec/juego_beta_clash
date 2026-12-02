"""
Escenario del SANTUARIO DE LAS OFRENDAS a partir de la lámina del usuario (docs/referencias/santuario/menu.webp,
panel 5 "Resultado final"). Igual que con el menú principal, la imagen se usa tal cual como fondo y los datos reales
van encima. Se quitan los textos, las cruces de "ranura libre", las etiquetas y el cristal del altar central; los tres
altares quedan vacíos (los cristales, la luz y la animación se dibujan en el juego). Después se amplía ×4 con
Real-ESRGAN para que se vea nítido (modelo como en tools/cut-dragon.py; sin él, Lanczos).
Uso: python3 tools/cut-sanctuary.py [ruta/al/model.onnx]
Altares en el escenario resultante (fracción del ancho/alto): centros x = 0,228 · 0,484 · 0,741; borde superior y = 0,53.
"""
import sys
import cv2
import numpy as np
from PIL import Image

SRC = 'docs/referencias/santuario/menu.webp'
OUT = 'src/client/assets/sanctuary/escena.webp'
WIDTH = 2736  # resolución nativa de la ampliación ×4: lo más nítido posible

sheet = cv2.imread(SRC)
p5 = sheet[595:941, 830:1672].copy()   # panel 5
p2 = sheet[40:372, 850:1160].copy()    # panel 2: altar vacío y limpio

# 1. Textos, cruces, cristal y emblema del centro → relleno (inpaint).
h, w = p5.shape[:2]
mask = np.zeros((h, w), np.uint8)
hsv = cv2.cvtColor(p5, cv2.COLOR_BGR2HSV)
for (x0, y0, x1, y1, th) in [(320, 32, 625, 62, 150), (315, 62, 630, 80, 120)]:
    mask[y0:y1, x0:x1] |= ((p5[y0:y1, x0:x1].max(axis=2) > th) * 255).astype(np.uint8)
for c in [(308, 166), (659, 166)]:
    cv2.circle(mask, c, 27, 255, -1)
x0, y0, x1, y1 = 425, 80, 545, 200
sub = hsv[y0:y1, x0:x1]
purple = ((sub[:, :, 0] > 115) & (sub[:, :, 0] < 165) & (sub[:, :, 1] > 60) & (sub[:, :, 2] > 70)) | (sub[:, :, 2] > 200)
mask[y0:y1, x0:x1] |= (purple * 255).astype(np.uint8)
cv2.ellipse(mask, (484, 150), (42, 58), 0, 0, 360, 255, -1)
cv2.circle(mask, (484, 217), 21, 255, -1)
mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
p5 = cv2.inpaint(p5, mask, 9, cv2.INPAINT_TELEA).astype(np.float32)

# 2. Los tres altares, sustituidos por el altar vacío del panel 2 (sin etiquetas), fundido con el fondo.
m2 = np.zeros(p2.shape[:2], np.uint8)
cv2.circle(m2, (196, 163), 27, 255, -1)
p2 = cv2.inpaint(p2, m2, 9, cv2.INPAINT_TELEA)
for cx, width, top in [(483, 155, 110), (308, 160, 150), (659, 160, 150)]:
    s = width / 182
    src = cv2.resize(p2[top:310, 90:300], None, fx=s, fy=s, interpolation=cv2.INTER_AREA).astype(np.float32)
    sh, sw = src.shape[:2]
    bx, by = int(cx - sw / 2), (293 if cx == 483 else 292) - sh
    m = np.zeros((sh, sw), np.float32)
    cv2.rectangle(m, (7, 12), (sw - 7, sh - 3), 1, -1)
    m = cv2.GaussianBlur(m, (0, 0), 6.5)[:, :, None]
    p5[by:by + sh, bx:bx + sw] = p5[by:by + sh, bx:bx + sw] * (1 - m) + src * m
scene = p5.clip(0, 255).astype(np.uint8)[26:341, 152:836]

# 3. Nitidez.
rgb = cv2.cvtColor(scene, cv2.COLOR_BGR2RGB)
if len(sys.argv) > 1:
    import onnxruntime as ort
    sess = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
    name = sess.get_inputs()[0].name
    H, W = rgb.shape[:2]
    T, O = 64, 8
    S = T - 2 * O
    pad = cv2.copyMakeBorder(rgb, O, O + (-H) % S, O, O + (-W) % S, cv2.BORDER_REFLECT)
    big = np.zeros(((pad.shape[0] - 2 * O) * 4, (pad.shape[1] - 2 * O) * 4, 3), np.float32)
    for y in range(0, pad.shape[0] - 2 * O, S):
        for x in range(0, pad.shape[1] - 2 * O, S):
            t = pad[y:y + T, x:x + T].astype(np.float32) / 255
            r = sess.run(None, {name: t.transpose(2, 0, 1)[None]})[0][0].transpose(1, 2, 0)
            big[y * 4:(y + S) * 4, x * 4:(x + S) * 4] = r[O * 4:(O + S) * 4, O * 4:(O + S) * 4]
    rgb = (np.clip(big[:H * 4, :W * 4], 0, 1) * 255).astype(np.uint8)
img = Image.fromarray(rgb)
img = img.resize((WIDTH, round(WIDTH * scene.shape[0] / scene.shape[1])), Image.LANCZOS)
img.save(OUT, quality=88, method=6)
print(OUT, img.size)
