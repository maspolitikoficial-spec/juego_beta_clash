"""
Recorta los iconos de la referencia oficial de Progresión (docs/referencias/progresion.webp) y los amplía ×4 con
Real-ESRGAN para usarlos en el juego sin que parezcan recortes:

- Escudo de nivel (sin el texto "NIVEL 4": se borra y se rellena, el número lo pone el juego).
- Medallones de Partidas, Victorias, Derrotas y Faros apagados (con su disco de color y borde difuminado).
- Iconos pequeños de "Experiencia por Vigilia" (trofeo, escudo, calavera y faro), sin fondo.

Uso: python3 tools/cut-progression.py <ruta a model.onnx>   (sin modelo, se amplía con Lanczos)
Salida: src/client/assets/ui/progresion/*.webp
"""
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from _esrgan import upscaler  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(ROOT, 'docs/referencias/progresion.webp')
OUT = os.path.join(ROOT, 'src/client/assets/ui/progresion')
os.makedirs(OUT, exist_ok=True)

ref = cv2.cvtColor(cv2.imread(SRC, cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
up = upscaler()


def enlarge(rgb):
    if up:
        return up(rgb)
    return cv2.resize(rgb, None, fx=4, fy=4, interpolation=cv2.INTER_LANCZOS4)


def save(name, rgb, alpha, size=None):
    """rgb y alpha ya a ×4. Recorta al contenido y guarda en WebP con transparencia."""
    ys, xs = np.where(alpha > 8)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([rgb, alpha])[y0:y1, x0:x1]
    if size:
        s = size / max(rgba.shape[:2])
        rgba = cv2.resize(rgba, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(OUT, f'{name}.webp'), cv2.cvtColor(rgba, cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_WEBP_QUALITY, 92])
    print(name, rgba.shape[1], 'x', rgba.shape[0])


def disc(name, cx, cy, r, feather=0.28, size=256, ry=None):
    """Medallón circular (o elíptico) con borde difuminado, como en las tarjetas de la referencia."""
    ry = ry or r
    pad = 4
    x0, y0 = cx - r - pad, cy - ry - pad
    crop = ref[y0:cy + ry + pad, x0:cx + r + pad]
    big = enlarge(crop)
    h, w = big.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((xx - (cx - x0) * 4) / (r * 4)) ** 2 + ((yy - (cy - y0) * 4) / (ry * 4)) ** 2)
    a = np.clip((1 - d) / feather, 0, 1)
    a = a * a * (3 - 2 * a)
    save(name, big, (a * 255).astype(np.uint8), size)


def keyed(name, x0, y0, x1, y1, bgbox, size=128, t0=30, t1=75, oval=False):
    """Icono sobre fondo oscuro liso: se quita el fondo por distancia al color del panel (muestra `bgbox`)."""
    p = 3
    crop = ref[y0 - p:y1 + p, x0 - p:x1 + p]
    big = enlarge(crop).astype(np.float32)
    bx0, by0, bx1, by1 = bgbox
    bg = np.median(ref[by0:by1, bx0:bx1].reshape(-1, 3).astype(np.float32), axis=0)
    dist = np.sqrt(((big - bg) ** 2).sum(axis=2))
    soft = np.clip((dist - t0) / (t1 - t0), 0, 1)
    # Solo las piezas grandes (el icono y sus rayos): fuera motas y restos de las líneas del panel.
    n, lab, st, _ = cv2.connectedComponentsWithStats((soft > 0.35).astype(np.uint8))
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, cv2.CC_STAT_AREA] >= max(60, st[1:, cv2.CC_STAT_AREA].max() * 0.01)
    # Fuera las líneas doradas de separación del panel (piezas muy planas y anchas).
    keep[1:] &= ~((st[1:, cv2.CC_STAT_HEIGHT] <= 16) & (st[1:, cv2.CC_STAT_WIDTH] >= 3 * st[1:, cv2.CC_STAT_HEIGHT]))
    grow = cv2.dilate(keep[lab].astype(np.uint8), np.ones((7, 7), np.uint8)).astype(np.float32)
    soft = soft * grow
    a = soft
    if oval:  # recorte suave en óvalo para quitar restos de la ilustración del panel en las esquinas
        hh, ww = a.shape
        yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
        d = np.sqrt(((xx - ww / 2) / (ww * .5)) ** 2 + ((yy - hh / 2) / (hh * .52)) ** 2)
        a = a * np.clip((1 - d) / .12, 0, 1)
    a = cv2.GaussianBlur(a, (3, 3), 0)
    # Quita el tinte del fondo en los bordes semitransparentes.
    al = np.clip(a, 1e-3, 1)[..., None]
    rgb = np.clip((big - bg * (1 - al)) / al, 0, 255)
    save(name, rgb.astype(np.uint8), (a * 255).astype(np.uint8), size)


def crest():
    """Escudo de nivel: GrabCut para separarlo del paisaje y borrado del texto de la placa."""
    x0, y0, x1, y1 = 140, 176, 486, 496
    crop = ref[y0:y1, x0:x1].copy()
    # 1) Borra "NIVEL" y "4": píxeles dorados dentro de sus cajas → inpaint con el morado de la placa.
    hsv = cv2.cvtColor(crop, cv2.COLOR_RGB2HSV)
    gold = ((hsv[..., 0] < 35) & (hsv[..., 1] > 60) & (hsv[..., 2] > 120)) | (hsv[..., 2] > 215)
    text = np.zeros(gold.shape, np.uint8)
    for bx0, by0, bx1, by1 in [(266, 268, 362, 298), (272, 298, 358, 394)]:
        text[by0 - y0:by1 - y0, bx0 - x0:bx1 - x0] = gold[by0 - y0:by1 - y0, bx0 - x0:bx1 - x0]
    text = cv2.dilate(text, np.ones((5, 5), np.uint8), iterations=2)
    crop = cv2.inpaint(crop, text, 9, cv2.INPAINT_TELEA)
    # Suaviza la placa (el relleno deja manchas): desenfoque solo dentro de la zona borrada.
    blur = cv2.GaussianBlur(crop, (0, 0), 6)
    m = cv2.GaussianBlur(text.astype(np.float32), (0, 0), 4)[..., None]
    crop = (crop * (1 - m) + blur * m).astype(np.uint8)
    # 2) Silueta: GrabCut con un rectángulo y el centro marcado como seguro.
    gc = np.full(crop.shape[:2], cv2.GC_PR_BGD, np.uint8)
    h, w = gc.shape
    cv2.ellipse(gc, (w // 2, h // 2 + 4), (int(w * .44), int(h * .46)), 0, 0, 360, cv2.GC_PR_FGD, -1)
    cv2.ellipse(gc, (w // 2, h // 2), (int(w * .22), int(h * .3)), 0, 0, 360, cv2.GC_FGD, -1)
    gc[:4, :] = gc[-2:, :] = gc[:, :4] = gc[:, -4:] = cv2.GC_BGD
    bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(cv2.cvtColor(crop, cv2.COLOR_RGB2BGR), gc, None, bgd, fgd, 8, cv2.GC_INIT_WITH_MASK)
    fg = np.isin(gc, [cv2.GC_FGD, cv2.GC_PR_FGD]).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(fg)
    fg = (lab == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    big = enlarge(crop)
    a = cv2.resize(fg.astype(np.float32), (big.shape[1], big.shape[0]), interpolation=cv2.INTER_CUBIC)
    a = cv2.GaussianBlur(np.clip(a, 0, 1), (0, 0), 2.2)
    a = np.clip((a - .5) * 1.6 + .5, 0, 1)
    save('escudo-nivel', big, (a * 255).astype(np.uint8), 560)
    return fg


# Medallones de las tarjetas (centro y radio en la imagen de referencia).
disc('partidas', 126, 713, 60)
disc('victorias', 428, 714, 60)
disc('derrotas', 718, 714, 58)
disc('faros', 1002, 712, 66, ry=60, feather=0.22)
# Iconos pequeños de la sección "Experiencia por Vigilia".
L, R = (319, 1012, 328, 1044), (640, 958, 656, 990)
keyed('r-victoria', 268, 952, 318, 996, L)
keyed('r-derrota', 276, 1008, 311, 1046, L, oval=True)
keyed('r-empate', 660, 949, 702, 996, R)
keyed('r-faro', 654, 1003, 710, 1054, R)
crest()
