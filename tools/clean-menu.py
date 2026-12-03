"""
Genera la versión "limpia" del menú principal (maqueta v2, docs/referencias/menu-inicio-v2.webp, 1086 × 1448):
borra los textos y cifras de ejemplo (nombre, nivel, contadores, arena, Ruta, Ofrendas) para escribir encima los
datos reales del juego.
Uso: python3 tools/clean-menu.py
"""
import cv2
import numpy as np

SRC = 'docs/referencias/menu-inicio-v2.webp'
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


# Perfil: nombre, nivel y barra.
text(112, 18, 210, 52)
block(112, 54, 335, 86)
# Contadores de las tres fichas.
block(514, 30, 560, 76)
block(714, 30, 790, 76)
block(940, 30, 1010, 76)
# Banner de la arena: textos y puntos.
text(155, 628, 560, 718, 120)
block(495, 712, 590, 738)
# Ruta de Velaria: nivel, experiencia y barra.
text(210, 796, 470, 838, 120)
block(212, 838, 500, 862)
# Ofrendas: contador.
text(845, 812, 965, 856, 120)

clean = cv2.inpaint(img, mask, 6, cv2.INPAINT_TELEA)
cv2.imwrite(OUT, clean, [cv2.IMWRITE_WEBP_QUALITY, 92])
print('ok', OUT)

# Piezas de la maqueta reutilizadas en los menús (marco común): paisaje de cascadas y columnas de piedra con hiedra.
# Se recortan de assets/ui/menu-base.webp:
#   paisaje.webp      = crop((150, 215, 940, 600))
#   columna-izq.webp  = crop((0, 470, 88, 1240))
#   columna-der.webp  = crop((998, 470, 1086, 1240))
