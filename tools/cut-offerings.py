"""
Recorta de las seis láminas oficiales de las Ofrendas (docs/referencias/ofrendas/*.webp) lo que usa el juego:
- los 6 fotogramas de la animación de apertura,
- el icono de inventario,
- la ilustración grande,
- los iconos de recompensa (esencias, oro, reliquia, cosmético).
Los bordes se funden a transparente para que se integren sobre el fondo oscuro de la interfaz.
Uso: python3 tools/cut-offerings.py
"""
from PIL import Image, ImageDraw, ImageFilter

SRC = 'docs/referencias/ofrendas/{}.webp'
OUT = 'src/client/assets/offerings/{}.webp'
ELEMENTAL = [708, 848, 995, 1140, 1285, 1440]
FRAMES = {
    'ambar': ELEMENTAL, 'cobalto': ELEMENTAL, 'jade': ELEMENTAL, 'ceniza': ELEMENTAL,
    'primordial': [690, 840, 990, 1140, 1290, 1440],
    'celestial': [665, 810, 955, 1100, 1260, 1425],
}
FW, FY0, FY1 = 116, 470, 655


def load(name):
    im = Image.open(SRC.format(name)).convert('RGB')
    if im.size != (1536, 1024):
        im = im.resize((1536, 1024), Image.LANCZOS)
    return im


def feather(im, edge=0.16, shape='round'):
    """Funde los bordes a transparente (máscara suave)."""
    w, h = im.size
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    ex, ey = int(w * edge), int(h * edge)
    if shape == 'round':
        d.ellipse([ex * 0.3, ey * 0.3, w - ex * 0.3, h - ey * 0.3], fill=255)
    else:
        d.rounded_rectangle([ex, ey, w - ex, h - ey], radius=min(ex, ey), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(max(ex, ey) * 0.6))
    out = im.convert('RGBA')
    out.putalpha(m)
    return out


def save(img, name, scale=2):
    img = img.resize((img.size[0] * scale, img.size[1] * scale), Image.NEAREST) if scale != 1 else img
    img.save(OUT.format(name), quality=88)


for name, xs in FRAMES.items():
    im = load(name)
    for i, cx in enumerate(xs):
        save(feather(im.crop((cx - FW // 2, FY0, cx + FW // 2, FY1)), 0.14), f'{name}-{i + 1}')
    save(feather(im.crop((1352, 268, 1502, 403)), 0.1, 'rect'), f'{name}-icono')
    save(feather(im.crop((40, 20, 600, 660)), 0.12, 'rect'), f'{name}-grande', 1)

# Iconos de recompensa: (lámina, caja).
ICONS = {
    'esencia-ambar': ('ambar', (996, 742, 1140, 876)),
    'esencia-cobalto': ('cobalto', (1000, 742, 1145, 872)),
    'esencia-jade': ('jade', (825, 742, 970, 872)),
    'esencia-ceniza': ('ceniza', (825, 742, 970, 872)),
    'oro': ('primordial', (1175, 742, 1318, 872)),
    'reliquia': ('primordial', (1000, 742, 1143, 872)),
    'cosmetico': ('primordial', (1350, 742, 1494, 872)),
    'cosmetico-exclusivo': ('celestial', (1348, 722, 1498, 852)),
}
for key, (sheet, box) in ICONS.items():
    save(feather(load(sheet).crop(box), 0.1, 'rect'), f'icono-{key}')
print('ok')
