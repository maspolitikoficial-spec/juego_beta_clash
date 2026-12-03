"""
Logo de los diamantes: el cristal (sin el laurel, que es el adorno común de las tres fichas) de la ficha central del menú (assets/ui/menu-base.webp), recortado por
color (laurel dorado, cristal azul y violeta, gema naranja; fuera el cielo azul marino y el marco de bronce apagado)
y ampliado ×4 con Real-ESRGAN si se pasa el modelo. Salida: src/client/assets/ui/diamante.webp
Uso: python3 tools/cut-diamond-logo.py [ruta/al/model.onnx]
"""
import cv2
import numpy as np
from PIL import Image
from _esrgan import upscaler

BOX = (586, 0, 714, 108)
im = np.array(Image.open('src/client/assets/ui/menu-base.webp').convert('RGB').crop(BOX))
hsv = cv2.cvtColor(im, cv2.COLOR_RGB2HSV).astype(np.float32)
H, S, V = hsv[..., 0], hsv[..., 1] / 255, hsv[..., 2] / 255
gold = (H > 12) & (H < 35) & (S > .45) & (V > .45)
crystal = ((H > 78) & (H < 160) & (V > .42) & (S > .18)) | (V > .86)
gem = (H < 20) & (S > .5) & (V > .5)
yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]]
central = (xx > 30) & (xx < 98)
m = (((crystal & central) | (gem & (yy > 60) & (xx > 48) & (xx < 82))).astype(np.uint8)) * 255
m[:, :3] = m[:, -3:] = 0
n, lab, st, _ = cv2.connectedComponentsWithStats(m)
big = st[1:, cv2.CC_STAT_AREA].max()
keep = np.zeros_like(m)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] >= big * 0.03:
        keep[lab == i] = 255
# Contorno y tallos: píxeles oscuros pegados a la silueta que no sean cielo azul marino.
navy = (H > 95) & (H < 135) & (V < .5)
for _ in range(1):
    ring = (cv2.dilate(keep, np.ones((3, 3), np.uint8)) > 0) & (keep == 0)
    keep[ring & ~navy & (V < .62)] = 255
m = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
# Solo se rellenan huecos pequeños (el espacio entre laurel y cristal es cielo y debe quedar vacío).
holes = cv2.bitwise_not(m)
n2, lab2, st2, _ = cv2.connectedComponentsWithStats(holes, connectivity=4)
for i in range(1, n2):
    if st2[i, cv2.CC_STAT_AREA] < 14:
        m[lab2 == i] = 255
ys, xs = np.where(m > 0)
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
rgb, a = np.ascontiguousarray(im[y0:y1, x0:x1]), m[y0:y1, x0:x1]
SR = upscaler()
big = SR(rgb) if SR else cv2.resize(rgb, None, fx=4, fy=4, interpolation=cv2.INTER_LANCZOS4)
ab = cv2.resize(a, (big.shape[1], big.shape[0]), interpolation=cv2.INTER_CUBIC)
ab = cv2.GaussianBlur(ab, (3, 3), 0)
Image.fromarray(np.dstack([big, ab])).save('src/client/assets/ui/diamante.webp', quality=92, method=6, alpha_quality=100)
print('diamante', big.shape[1], 'x', big.shape[0])
