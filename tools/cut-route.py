"""
Prepara el escenario de la Ruta de Velaria a partir de la referencia (docs/referencias/ruta-de-velaria.webp, 1670 × 942):
recorta el paisaje (sin barra lateral, cabecera ni paneles) y borra lo que la interfaz dibuja con datos reales
(títulos, recompensas pintadas, números, textos, marcas y candados). También recorta los iconos de la barra lateral
de la maqueta del menú y los iconos de oro y fragmentos.
Uso: python3 tools/cut-route.py
"""
import cv2
import numpy as np
from PIL import Image, ImageFilter

REF = 'docs/referencias/ruta-de-velaria.webp'
MENU = 'docs/referencias/menu-inicio-v2.webp'
OUT = 'src/client/assets/route/{}.webp'
X0, Y0, X1, Y1 = 125, 92, 1670, 775

img = cv2.imread(REF)
mask = np.zeros(img.shape[:2], np.uint8)


def block(x0, y0, x1, y1):
    mask[y0:y1, x0:x1] = 255


def text(x0, y0, x1, y1, thr=170):
    """Solo los píxeles claros (letras y cifras) del rectángulo."""
    roi = img[y0:y1, x0:x1]
    hsv = cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)
    light = ((hsv[:, :, 2] > thr) & (hsv[:, :, 1] < 120)).astype(np.uint8) * 255
    light = cv2.dilate(light, np.ones((5, 5), np.uint8))
    mask[y0:y1, x0:x1] = np.maximum(mask[y0:y1, x0:x1], light)


# Cabecera de la ruta y "10 niveles".
def glyphs(x0, y0, x1, y1, thr=140, grow=7):
    """Letras de cualquier color (claras), sin tocar el cielo de alrededor."""
    roi = img[y0:y1, x0:x1]
    v = cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)[:, :, 2]
    m = (v > thr).astype(np.uint8) * 255
    m = cv2.dilate(m, np.ones((grow, grow), np.uint8))
    mask[y0:y1, x0:x1] = np.maximum(mask[y0:y1, x0:x1], m)


# Cabecera de la referencia: solo las letras y el emblema (antes se borraba el bloque entero y quedaba una mancha).
glyphs(270, 100, 735, 152, 150)
glyphs(270, 152, 690, 205, 160)
glyphs(280, 205, 570, 235, 120)
block(150, 85, 268, 205)
# "10 niveles": el cielo de justo encima se copia y se funde con bordes suaves; la base, con relleno automático.
src = img[44:134, 1020:1268].astype(np.float32)
dst = img[118:208, 1020:1268].astype(np.float32)
alpha = np.zeros(src.shape[:2], np.float32)
cv2.rectangle(alpha, (16, 12), (alpha.shape[1] - 17, alpha.shape[0] - 13), 1.0, -1)
alpha = cv2.GaussianBlur(alpha, (0, 0), 5)[..., None]
img[118:208, 1020:1268] = (src * alpha + dst * (1 - alpha)).astype(np.uint8)
# Filo superior del marco de la etiqueta.
edge = img[110:132, 1028:1262]
hsv = cv2.cvtColor(edge, cv2.COLOR_BGR2HSV)
m = ((hsv[:, :, 1] < 110) & (hsv[:, :, 2] > 95)).astype(np.uint8) * 255
mask[110:132, 1028:1262] = np.maximum(mask[110:132, 1028:1262], cv2.dilate(m, np.ones((5, 5), np.uint8)))
# Textos bajo cada hito.
for b in [(225, 668, 315, 720), (430, 655, 530, 720), (630, 642, 735, 705), (552, 456, 645, 520), (760, 448, 825, 494),
          (935, 458, 1030, 520), (1095, 478, 1200, 545), (1270, 586, 1345, 648), (1495, 525, 1585, 590), (1415, 298, 1505, 358)]:
    text(*b)
# Números de los hitos (incluido el "5" y el "6" repetidos de la referencia).
for cx, cy in [(268, 648), (480, 637), (680, 622), (595, 437), (788, 333), (790, 430), (980, 438), (1148, 460),
               (1305, 563), (1527, 382), (1533, 500), (1460, 277)]:
    text(cx - 18, cy - 20, cx + 18, cy + 20, 140)
# Discos de número repetidos de la referencia (un 5 y un 6 de más).
block(766, 311, 810, 355)
block(1505, 360, 1549, 404)
# Marcas verdes y candados.
for cx, cy in [(268, 742), (481, 742), (681, 726), (981, 542), (1150, 566), (1308, 668), (1540, 608)]:
    block(cx - 22, cy - 22, cx + 22, cy + 22)
clean = cv2.inpaint(img, mask, 9, cv2.INPAINT_TELEA)
scene = clean[Y0:Y1, X0:X1]
cv2.imwrite(OUT.format('escenario'), scene, [cv2.IMWRITE_WEBP_QUALITY, 90])


def icon(src, box, name, scale=2):
    im = Image.open(src).convert('RGBA').crop(box)
    w, h = im.size
    m = Image.new('L', (w, h), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(m).rounded_rectangle([w * .06, h * .06, w * .94, h * .94], radius=min(w, h) * .2, fill=255)
    im.putalpha(m.filter(ImageFilter.GaussianBlur(min(w, h) * .05)))
    im.resize((w * scale, h * scale), Image.NEAREST).save(OUT.format(name), quality=90)


# Barra lateral: los iconos originales de la barra del menú y el emblema de la Ruta.
icon(MENU, (68, 1282, 166, 1356), 'nav-inicio')
icon(MENU, (280, 1284, 372, 1356), 'nav-coleccion')
icon(MENU, (498, 1284, 584, 1356), 'nav-progresion')
icon(MENU, (708, 1284, 808, 1356), 'nav-misiones')
icon(MENU, (924, 1284, 1024, 1356), 'nav-tienda')
icon(MENU, (108, 768, 206, 866), 'emblema')
# Oro y fragmentos (panel de recompensas totales de la referencia).
icon(REF, (1046, 820, 1124, 878), 'oro')
icon(REF, (1136, 818, 1206, 878), 'fragmentos')
print('ok', scene.shape)
