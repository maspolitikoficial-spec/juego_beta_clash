"""
Modelos de las seis Ofrendas para el Santuario: la "Vista frontal" de cada lámina oficial
(docs/referencias/ofrendas/<tipo>.webp, el mismo diseño que la Ruta de Velaria), recortada del fondo con GrabCut y
ampliada ×4 con Real-ESRGAN para que se vea nítida (modelo como en tools/cut-dragon.py; sin él, Lanczos).
Salida: src/client/assets/sanctuary/ofrenda-<tipo>.webp (fondo transparente, 512 px de alto).
Uso: python3 tools/cut-offering-models.py [ruta/al/model.onnx]
"""
import sys
import cv2
import numpy as np
from PIL import Image

KINDS = ['ambar', 'cobalto', 'jade', 'ceniza', 'primordial', 'celestial']
BOX = (640, 222, 825, 400)  # vista frontal en la lámina escalada a 1500 × 1000
HEIGHT = 512


def upscaler():
    if len(sys.argv) < 2:
        return None
    import onnxruntime as ort
    sess = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
    name = sess.get_inputs()[0].name

    def run(rgb):
        h, w = rgb.shape[:2]
        T, O = 64, 8
        S = T - 2 * O
        pad = cv2.copyMakeBorder(rgb, O, O + (-h) % S, O, O + (-w) % S, cv2.BORDER_REFLECT)
        out = np.zeros(((pad.shape[0] - 2 * O) * 4, (pad.shape[1] - 2 * O) * 4, 3), np.float32)
        for y in range(0, pad.shape[0] - 2 * O, S):
            for x in range(0, pad.shape[1] - 2 * O, S):
                t = pad[y:y + T, x:x + T].astype(np.float32) / 255
                r = sess.run(None, {name: t.transpose(2, 0, 1)[None]})[0][0].transpose(1, 2, 0)
                out[y * 4:(y + S) * 4, x * 4:(x + S) * 4] = r[O * 4:(O + S) * 4, O * 4:(O + S) * 4]
        return (np.clip(out[:h * 4, :w * 4], 0, 1) * 255).astype(np.uint8)
    return run


SR = upscaler()
for k in KINDS:
    im = Image.open(f'docs/referencias/ofrendas/{k}.webp').convert('RGB').resize((1500, 1000), Image.LANCZOS)
    crop = np.array(im.crop(BOX))[:, :, ::-1].copy()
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
