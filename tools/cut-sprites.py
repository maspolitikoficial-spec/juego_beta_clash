"""
Recorta las figuras de los personajes: quita el fondo blanco (relleno desde los bordes, así el blanco
interior de la ropa se conserva), limpia el halo claro del contorno, recorta al tamaño justo y reduce
a una altura de trabajo. Uso: python3 tools/cut-sprites.py
"""
import cv2
import numpy as np

SRC = 'docs/referencias/sprites'
OUT = 'src/client/assets/sprites'
HEIGHT = 360

for name in ['pira', 'kaelo', 'brontar', 'nerea', 'ombu', 'vey']:
    raw = cv2.imread(f'{SRC}/{name}.webp', cv2.IMREAD_UNCHANGED)
    if raw.ndim == 3 and raw.shape[2] == 4 and (raw[:, :, 3] < 250).mean() > 0.05:
        # La imagen ya trae transparencia: se usa tal cual.
        rgba = raw
        ys, xs = np.where(rgba[:, :, 3] > 20)
        rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        scale = HEIGHT / rgba.shape[0]
        rgba = cv2.resize(rgba, (max(1, round(rgba.shape[1] * scale)), HEIGHT), interpolation=cv2.INTER_AREA)
        rgba[:, :, 3] = np.where(rgba[:, :, 3] > 128, 255, 0).astype(np.uint8)
        cv2.imwrite(f'{OUT}/{name}.webp', rgba, [cv2.IMWRITE_WEBP_QUALITY, 101])  # 101 = WebP sin pérdida
        print(name, rgba.shape[1], 'x', rgba.shape[0], '(transparencia original)')
        continue
    img = raw[:, :, :3] if raw.ndim == 3 else cv2.cvtColor(raw, cv2.COLOR_GRAY2BGR)
    h, w = img.shape[:2]
    # Marco blanco de 4 px para que el relleno alcance todo el fondo conectado.
    pad = cv2.copyMakeBorder(img, 4, 4, 4, 4, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    mask = np.zeros((h + 10, w + 10), np.uint8)
    cv2.floodFill(pad, mask, (0, 0), (255, 0, 255), loDiff=(28, 28, 28), upDiff=(28, 28, 28), flags=4 | (255 << 8) | cv2.FLOODFILL_MASK_ONLY)
    bg = mask[5:-5, 5:-5] > 0
    # Halo: píxeles muy claros pegados al fondo también fuera.
    near = cv2.dilate(bg.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    light = img.min(axis=2) > 200
    bg = bg | (near & light)
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    rgba = cv2.cvtColor(img, cv2.COLOR_BGR2BGRA)
    rgba[:, :, 3] = alpha
    ys, xs = np.where(alpha > 0)
    rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    scale = HEIGHT / rgba.shape[0]
    rgba = cv2.resize(rgba, (max(1, round(rgba.shape[1] * scale)), HEIGHT), interpolation=cv2.INTER_AREA)
    rgba[:, :, 3] = np.where(rgba[:, :, 3] > 128, 255, 0).astype(np.uint8)
    cv2.imwrite(f'{OUT}/{name}.webp', rgba, [cv2.IMWRITE_WEBP_QUALITY, 101])  # 101 = WebP sin pérdida
    print(name, rgba.shape[1], 'x', rgba.shape[0])
