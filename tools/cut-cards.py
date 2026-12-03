"""
Recorta la ilustración de cada Guardián de la hoja de referencia de la Colección
(docs/referencias/coleccion.webp) para usarla en las cartas y en la ficha ampliada.
Los marcos, el coste y las cifras NO se recortan: se dibujan en la interfaz con los datos reales.
Se borra la insignia de coste que pisa la esquina superior izquierda de cada ilustración. Bajo ella no hay dibujo
real, así que la esquina (con el halo de luz de la insignia) pasa a ser fondo oscuro de la propia carta, como una sombra,
con grano de píxel: sin la mancha clara difuminada que dejaba el relleno automático.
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
    # Esquina de la insignia de coste → fondo oscuro de la carta (no la punta de la Llama, que es pequeña).
    corner = np.zeros(art.shape[:2], np.uint8)
    cv2.fillPoly(corner, [pts], 255)
    corner = cv2.dilate(corner, np.ones((9, 9), np.uint8))
    ring = (cv2.dilate(corner, np.ones((25, 25), np.uint8)) > 0) & (corner == 0)
    lum = cv2.cvtColor(art, cv2.COLOR_BGR2GRAY)[ring]
    dark = np.median(art[ring][lum <= np.percentile(lum, 30)], axis=0).astype(np.float32)
    # Sombra redondeada desde la esquina (viñeta): cubre entera la insignia y se desvanece sin líneas rectas.
    yy0, xx0 = np.mgrid[0:art.shape[0], 0:art.shape[1]].astype(np.float32)
    d = np.sqrt((xx0 / 88) ** 2 + (yy0 / 80) ** 2)
    t = np.clip((1.32 - d) / 0.3, 0, 1)
    a = (t * t * (3 - 2 * t))[..., None]
    rng = np.random.default_rng(len(cid))
    grain = (rng.integers(0, 3, (art.shape[0] // 2 + 1, art.shape[1] // 2 + 1)) - 1).repeat(2, 0).repeat(2, 1)[:art.shape[0], :art.shape[1]]
    # Leve degradado: algo más claro hacia el centro de la carta, como el resto del fondo.
    yy, xx = np.mgrid[0:art.shape[0], 0:art.shape[1]].astype(np.float32)
    shade = (1 + 0.18 * np.clip((xx + yy) / 120, 0, 1))[..., None]
    target = np.clip(dark * shade + grain[..., None] * 5, 0, 255)
    art = (art * (1 - a) + target * a).astype(np.uint8)
    # Escalado x2 sin suavizar: conserva el pixel art.
    art = cv2.resize(art, (art.shape[1] * 2, art.shape[0] * 2), interpolation=cv2.INTER_NEAREST)
    cv2.imwrite(OUT.format(cid), art, [cv2.IMWRITE_WEBP_QUALITY, 90])
    print('ok', cid, art.shape[1], 'x', art.shape[0])
