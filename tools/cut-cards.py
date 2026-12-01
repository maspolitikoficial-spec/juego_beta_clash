"""
Recorta la ilustración de cada Guardián de la hoja de referencia de la Colección
(docs/referencias/coleccion.webp) para usarla en las cartas y en la ficha ampliada.
Los marcos, el coste y las cifras NO se recortan: se dibujan en la interfaz con los datos reales.
Se borra la insignia de coste que pisa la esquina superior izquierda de cada ilustración.
Uso: python3 tools/cut-cards.py
"""
import cv2
import numpy as np

SRC = 'docs/referencias/coleccion.webp'
OUT = 'src/client/assets/cards/{}.webp'

# Borde izquierdo y derecho de cada carta en la hoja (px). Kaelo es algo más ancha por el brillo de selección.
CARDS = {
    'kaelo': (48, 276),
    'pira': (306, 516),
    'nerea': (548, 759),
    'brontar': (791, 1002),
    'ombu': (1036, 1246),
    'vey': (1279, 1492),
}
Y0, Y1 = 170, 382  # de bajo la insignia de la Llama a encima del rótulo del nombre

img = cv2.imread(SRC)
for cid, (x0, x1) in CARDS.items():
    x0 += 12
    x1 -= 12
    art = img[Y0:Y1, x0:x1].copy()
    # Insignia de coste (hexágono azul de la esquina): se rellena con lo que la rodea.
    mask = np.zeros(art.shape[:2], np.uint8)
    pts = np.array([[0, 0], [62, 0], [70, 26], [58, 62], [0, 62]], np.int32)
    cv2.fillPoly(mask, [pts], 255)
    # Punta de la insignia de la Llama, arriba en el centro.
    cx = art.shape[1] // 2
    cv2.fillPoly(mask, [np.array([[cx - 34, 0], [cx + 34, 0], [cx, 16]], np.int32)], 255)
    art = cv2.inpaint(art, mask, 7, cv2.INPAINT_TELEA)
    # Escalado x2 sin suavizar: conserva el pixel art.
    art = cv2.resize(art, (art.shape[1] * 2, art.shape[0] * 2), interpolation=cv2.INTER_NEAREST)
    cv2.imwrite(OUT.format(cid), art, [cv2.IMWRITE_WEBP_QUALITY, 90])
    print('ok', cid, art.shape[1], 'x', art.shape[0])
