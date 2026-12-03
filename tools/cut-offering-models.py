"""
Modelos de las seis Ofrendas para el Santuario, el menú, la tienda y la victoria: la "Vista frontal" de cada lámina
oficial (docs/referencias/ofrendas/<tipo>.webp, el mismo diseño que la Ruta de Velaria), recortada del fondo y
ampliada ×4 con Real-ESRGAN (modelo como en tools/cut-dragon.py; sin él, Lanczos).
Salida: src/client/assets/sanctuary/ofrenda-<tipo>.webp (fondo transparente, 512 px de alto).
Uso: python3 tools/cut-offering-models.py [ruta/al/model.onnx] [tipo ...]

Método de recorte (v3, tras la revisión del usuario: GrabCut cortaba paños, aros, gotas de hielo y flores, y dejaba
fondo detrás de los cristales):
  1. Recuadro ajustado a la vista frontal, sin tocar el título, el marco ni el rótulo "Frontal".
  2. Fondo modelado píxel a píxel: superficie suave (polinomio de grado 3 en Lab) ajustada solo a las zonas sin
     objeto, en tres pasadas. La lámina tiene un resplandor detrás de cada Ofrenda; un único color de fondo lo
     confundía con el objeto.
  3. Cuerpo macizo = lo que se aleja del fondo más de un umbral, sin huecos, quedándose con todas las piezas
     grandes (aros y paños separados incluidos).
  4. Se "pelan" las capas oscuras del borde (el halo del cristal sobre el fondo) y se devuelve 1 píxel de contorno
     para conservar el trazo del pixel art.
  5. Borde suave solo donde hay luz (resplandor), y se quita el tinte del fondo en los píxeles semitransparentes.
"""
import sys
import cv2
import numpy as np
from PIL import Image

KINDS = ['ambar', 'cobalto', 'jade', 'ceniza', 'primordial', 'celestial']
BOX = (658, 238, 840, 388)  # vista frontal en la lámina escalada a 1500 × 1000
HEIGHT = 512
# Umbral del cuerpo, umbral del borde suave y fuerza del pelado de halo oscuro (por Ofrenda).
PARAMS = {
    'ambar': (22, 8, 10), 'cobalto': (22, 8, 10), 'jade': (22, 8, 24),
    'ceniza': (16, 6, 6),  # piedras muy oscuras: umbral bajo y pelado suave para no comérselas
    'primordial': (22, 8, 10), 'celestial': (22, 8, 10),
}

from _esrgan import upscaler  # noqa: E402  (mosaicos compartidos)


def fit_bg(lab, mask):
    h, w = lab.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    x, y = xx / w - .5, yy / h - .5
    A = np.stack([np.ones_like(x), x, y, x * x, y * y, x * y, x ** 3, y ** 3, x * x * y, x * y * y], -1)
    out = np.zeros_like(lab)
    for c in range(3):
        coef, *_ = np.linalg.lstsq(A[~mask], lab[..., c][~mask], rcond=None)
        out[..., c] = A @ coef
    return out


def keep_big(m):
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    if n < 2:
        return m
    big = st[1:, cv2.CC_STAT_AREA].max()
    out = np.zeros_like(m)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] >= max(25, big * 0.004):
            out[lab == i] = 255
    return out


def solid(d, thi):
    core = (d > thi).astype(np.uint8) * 255
    core[:2] = core[-2:] = 0
    core[:, :2] = core[:, -2:] = 0
    core = cv2.morphologyEx(core, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    core = cv2.morphologyEx(keep_big(core), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    ff = core.copy()
    cv2.floodFill(ff, np.zeros((core.shape[0] + 2, core.shape[1] + 2), np.uint8), (0, 0), 255)
    return core | cv2.bitwise_not(ff)


def peel(lab, core, bg, dl, iters=8):
    dark = lab[..., 0] < bg[..., 0] + dl * 2.55
    c = core > 0
    k = np.ones((3, 3), np.uint8)
    for _ in range(iters):
        edge = c & ~(cv2.erode(c.astype(np.uint8), k) > 0)
        c = c & ~(edge & dark)
    c = keep_big(c.astype(np.uint8) * 255)
    return ((cv2.dilate(c, k) > 0) & (core > 0)).astype(np.uint8) * 255


def matte(crop, thi, tlo, dl, grow=3):
    lab = cv2.cvtColor(crop, cv2.COLOR_BGR2LAB).astype(np.float32)
    h, w = lab.shape[:2]
    m = np.zeros((h, w), bool)
    m[int(h * .08):int(h * .97), int(w * .12):int(w * .88)] = True
    for _ in range(3):
        bg = fit_bg(lab, m)
        d = np.linalg.norm(lab - bg, axis=2)
        core = solid(d, thi)
        m = cv2.dilate(core, np.ones((9, 9), np.uint8)) > 0
    core = peel(lab, core, bg, dl)
    soft = np.clip((d - tlo) / (thi - tlo), 0, 1) * np.clip((lab[..., 0] - bg[..., 0]) / 40, 0, 1)
    near = cv2.dilate(core, np.ones((2 * grow + 1, 2 * grow + 1), np.uint8)) > 0
    a = np.maximum(core / 255.0, np.where(near, soft, 0)).astype(np.float32)
    a = np.maximum(cv2.GaussianBlur(a, (3, 3), 0), core / 255.0 * 0.999)
    bgbgr = cv2.cvtColor(np.clip(bg, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)
    aa = np.clip(a, 0.06, 1)[..., None]
    rgb = np.clip((crop.astype(np.float32) - (1 - aa) * bgbgr) / aa, 0, 255).astype(np.uint8)[:, :, ::-1]
    return rgb, (a * 255).astype(np.uint8)


ONLY = [a for a in sys.argv[2:] if a in KINDS]
SR = upscaler()
for k in ONLY or KINDS:
    im = Image.open(f'docs/referencias/ofrendas/{k}.webp').convert('RGB').resize((1500, 1000), Image.LANCZOS)
    crop = np.array(im.crop(BOX))[:, :, ::-1].copy()
    rgb, a = matte(crop, *PARAMS[k])
    ys, xs = np.where(a > 8)
    y0, y1, x0, x1 = max(0, ys.min() - 2), ys.max() + 3, max(0, xs.min() - 2), xs.max() + 3
    rgb, a = np.ascontiguousarray(rgb[y0:y1, x0:x1]), a[y0:y1, x0:x1]
    big = SR(rgb) if SR else cv2.resize(rgb, None, fx=4, fy=4, interpolation=cv2.INTER_LANCZOS4)
    ab = cv2.resize(a, (big.shape[1], big.shape[0]), interpolation=cv2.INTER_CUBIC)
    out = Image.fromarray(np.dstack([big, ab]))
    out = out.resize((round(out.width * HEIGHT / out.height), HEIGHT), Image.LANCZOS)
    out.save(f'src/client/assets/sanctuary/ofrenda-{k}.webp', quality=92, method=6, alpha_quality=100)
    print(k, out.size)
