"""
Genera la versión "limpia" del menú: borra de la maqueta los textos y contadores de ejemplo
(nombre, monedas, pase, cofre, avisos) para escribir encima los datos reales del juego.
Uso: python3 tools/clean-menu.py
"""
import cv2
import numpy as np

SRC = 'docs/referencias/menu-inicio.webp'
OUT = 'src/client/assets/ui/menu-base.webp'

img = cv2.imread(SRC)
mask = np.zeros(img.shape[:2], np.uint8)

def text(x0, y0, x1, y1, thr=150):
    """Solo los píxeles claros (texto) dentro del rectángulo."""
    roi = img[y0:y1, x0:x1]
    hsv = cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)
    light = (hsv[:, :, 2] > thr).astype(np.uint8) * 255
    light = cv2.dilate(light, np.ones((5, 5), np.uint8))
    mask[y0:y1, x0:x1] = np.maximum(mask[y0:y1, x0:x1], light)

def block(x0, y0, x1, y1):
    mask[y0:y1, x0:x1] = 255

# Perfil: nombre y nivel con barra.
text(128, 24, 300, 60)
block(128, 62, 346, 94)
# Monedas de ejemplo (interior de las tres fichas).
block(381, 31, 550, 68)
block(576, 31, 735, 68)
block(756, 31, 922, 68)
# Aviso del buzón.
block(80, 125, 119, 163)
# Banner: textos y puntos del carrusel.
text(112, 755, 548, 858, 120)
block(428, 858, 508, 884)
# Pase: textos, barra y aviso.
text(175, 930, 456, 1010, 120)
block(178, 1010, 472, 1037)
block(454, 913, 504, 960)
# Cofre: textos y contador.
text(704, 930, 886, 992, 120)
block(706, 996, 882, 1037)
# Aviso de Misiones.
block(666, 1513, 716, 1560)

clean = cv2.inpaint(img, mask, 6, cv2.INPAINT_TELEA)
cv2.imwrite(OUT, clean, [cv2.IMWRITE_WEBP_QUALITY, 92])
print('ok', OUT)
