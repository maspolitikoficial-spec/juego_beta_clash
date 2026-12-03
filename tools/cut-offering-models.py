"""
Modelos de las seis Ofrendas para el Santuario: la "Vista frontal" de cada lámina oficial
(docs/referencias/ofrendas/<tipo>.webp, el mismo diseño que la Ruta de Velaria), recortada del fondo con GrabCut y
ampliada ×4 con Real-ESRGAN para que se vea nítida (modelo como en tools/cut-dragon.py; sin él, Lanczos).
Salida: src/client/assets/sanctuary/ofrenda-<tipo>.webp (fondo transparente, 512 px de alto).
Uso: python3 tools/cut-offering-models.py [ruta/al/model.onnx] [tipo ...]

Ceniza (violeta oscuro sobre fondo oscuro) no se separa bien con GrabCut: perdía la mitad derecha y la base.
Para ella se usa la distancia de color al fondo de la lámina (método "fondo"), más fiable con tonos oscuros.
"""
import sys
import cv2
import numpy as np
from PIL import Image

KINDS = ['ambar', 'cobalto', 'jade', 'ceniza', 'primordial', 'celestial']
BOX = (640, 222, 825, 400)  # vista frontal en la lámina escalada a 1500 × 1000
HEIGHT = 512


from _esrgan import upscaler  # noqa: E402  (mosaicos compartidos)


def by_background(crop, T=13):
    """Silueta = todo lo que se aleja del color del fondo (mediana del borde, en Lab), sin huecos."""
    lab = cv2.cvtColor(crop, cv2.COLOR_BGR2LAB).astype(np.float32)
    ring = np.concatenate([lab[4:8].reshape(-1, 3), lab[-8:-4].reshape(-1, 3), lab[:, 4:8].reshape(-1, 3), lab[:, -8:-4].reshape(-1, 3)])
    a = (np.linalg.norm(lab - np.median(ring, 0), axis=2) > T).astype(np.uint8) * 255
    a[:4] = a[-3:] = 0
    a[:, :4] = a[:, -4:] = 0
    a = cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lab2, st, _ = cv2.connectedComponentsWithStats(a)
    a = np.where(lab2 == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])), 255, 0).astype(np.uint8)
    a = cv2.morphologyEx(a, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    ff = a.copy()
    cv2.floodFill(ff, np.zeros((a.shape[0] + 2, a.shape[1] + 2), np.uint8), (0, 0), 255)
    a = a | cv2.bitwise_not(ff)
    # Un píxel menos de borde: quita el halo oscuro del fondo de la lámina.
    return cv2.erode(a, np.ones((3, 3), np.uint8))


BY_BACKGROUND = {'ceniza'}
ONLY = [a for a in sys.argv[2:] if a in KINDS]
SR = upscaler()
for k in ONLY or KINDS:
    im = Image.open(f'docs/referencias/ofrendas/{k}.webp').convert('RGB').resize((1500, 1000), Image.LANCZOS)
    crop = np.array(im.crop(BOX if k not in BY_BACKGROUND else (BOX[0], BOX[1], BOX[2], 392)))[:, :, ::-1].copy()
    h, w = crop.shape[:2]
    mask = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
    cv2.rectangle(mask, (22, 18), (w - 22, h - 22), cv2.GC_PR_FGD, -1)
    cv2.rectangle(mask, (int(w * .35), int(h * .3)), (int(w * .65), int(h * .75)), cv2.GC_FGD, -1)
    mask[:6, :] = mask[-4:, :] = cv2.GC_BGD
    mask[:, :6] = mask[:, -6:] = cv2.GC_BGD
    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
    mask[(hsv[:, :, 2] < 24) & (mask == cv2.GC_PR_FGD)] = cv2.GC_PR_BGD
    cv2.grabCut(crop, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
    a = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(a)
    a = np.where(lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])), 255, 0).astype(np.uint8)
    a = cv2.morphologyEx(a, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    if k in BY_BACKGROUND:
        a = by_background(crop)
    ys, xs = np.where(a > 0)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    crop, a = crop[y0:y1, x0:x1], a[y0:y1, x0:x1]
    rgb = cv2.inpaint(np.ascontiguousarray(crop[:, :, ::-1]), (a == 0).astype(np.uint8), 3, cv2.INPAINT_TELEA)
    big = SR(rgb) if SR else cv2.resize(rgb, None, fx=4, fy=4, interpolation=cv2.INTER_LANCZOS4)
    ab = cv2.resize(a, (big.shape[1], big.shape[0]), interpolation=cv2.INTER_CUBIC)
    ab = cv2.GaussianBlur(ab, (5, 5), 0)
    ab = np.clip((ab.astype(np.float32) - 100) * 255 / 70, 0, 255).astype(np.uint8)
    out = Image.fromarray(np.dstack([big, ab]))
    out = out.resize((round(out.width * HEIGHT / out.height), HEIGHT), Image.LANCZOS)
    out.save(f'src/client/assets/sanctuary/ofrenda-{k}.webp', quality=92, method=6, alpha_quality=100)
    print(k, out.size)
