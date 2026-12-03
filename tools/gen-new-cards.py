"""
Ilustraciones PROVISIONALES de las cartas nuevas (Eclipse y Torreta de Cristal), en pixel art, siguiendo la lámina
del usuario: Eclipse = disco negro con corona morada sobre un cielo de nubes moradas y ruinas; Torreta = torre de
piedra con cristales azules y un cañón dorado que dispara un dardo de cristal.
Se sustituyen por los recortes de las láminas del usuario en cuanto estén en el proyecto como archivo.

Salida: assets/cards/<id>.webp (408×424, como las demás), assets/portraits/<id>.webp (192×192) y, para la
Torreta, assets/sprites/torreta.webp (figura con transparencia para el combate).
Uso: python3 tools/gen-new-cards.py
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..', 'src/client/assets')
W, H = 204, 212  # lienzo "de píxel" (se amplía ×2 sin suavizar, como las cartas recortadas)
rng = np.random.default_rng(7)


def up(img, k=2):
    return img.resize((img.width * k, img.height * k), Image.NEAREST)


def quant(img, n=40):
    return img.convert('RGB').quantize(colors=n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).convert('RGB')


def sky(top, bottom, w=W, h=H):
    a = np.linspace(0, 1, h)[:, None, None]
    arr = np.array(top)[None, None] * (1 - a) + np.array(bottom)[None, None] * a
    return Image.fromarray(np.repeat(arr, w, axis=1).astype(np.uint8))


def clouds(img, color, n, y0, y1, rmin, rmax, alpha=150):
    lay = Image.new('RGBA', img.size)
    d = ImageDraw.Draw(lay)
    for _ in range(n):
        x = rng.integers(-20, img.width + 20)
        y = rng.integers(y0, y1)
        r = rng.integers(rmin, rmax)
        for k in range(4):
            dx = rng.integers(-r, r)
            dy = rng.integers(-r // 3, r // 3)
            rr = int(r * (0.6 + rng.random() * 0.5))
            d.ellipse([x + dx - rr, y + dy - rr // 2, x + dx + rr, y + dy + rr // 2], fill=(*color, alpha))
    img.alpha_composite(lay) if img.mode == 'RGBA' else img.paste(Image.alpha_composite(img.convert('RGBA'), lay).convert('RGB'))
    return img


def eclipse():
    img = sky((22, 8, 48), (120, 40, 140)).convert('RGBA')
    # Estrellas.
    d = ImageDraw.Draw(img)
    for _ in range(60):
        x, y = rng.integers(0, W), rng.integers(0, H // 2)
        d.point((x, y), fill=(230, 200, 255, int(rng.integers(120, 255))))
    clouds(img, (90, 30, 120), 18, 110, 170, 14, 26, 170)
    clouds(img, (150, 60, 170), 12, 120, 175, 10, 18, 150)
    # Corona del eclipse.
    cx, cy, R = W // 2, 78, 44
    glow = Image.new('RGBA', img.size)
    g = ImageDraw.Draw(glow)
    for r, col in [(R + 26, (168, 85, 247, 60)), (R + 16, (192, 38, 211, 110)), (R + 8, (240, 171, 252, 200)), (R + 3, (255, 230, 255, 255))]:
        g.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col)
    glow = glow.filter(ImageFilter.GaussianBlur(3))
    img.alpha_composite(glow)
    d = ImageDraw.Draw(img)
    d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=(10, 5, 20, 255))
    # Filo de luz desigual y nubes delante del disco.
    for a in np.linspace(0, 2 * np.pi, 90):
        r = R + 1 + rng.integers(0, 3)
        d.point((cx + r * np.cos(a), cy + r * np.sin(a)), fill=(255, 220, 255, 255))
    clouds(img, (70, 20, 100), 8, 95, 125, 10, 20, 200)
    # Suelo oscuro con ruinas (arcos).
    d = ImageDraw.Draw(img)
    d.rectangle([0, 176, W, H], fill=(28, 10, 44, 255))
    for x0, w, h in [(6, 30, 46), (150, 40, 52), (70, 22, 30)]:
        y0 = 178 - h
        d.rectangle([x0, y0, x0 + w, 180], fill=(40, 20, 64, 255))
        d.ellipse([x0 + 6, y0 + 8, x0 + w - 6, y0 + 8 + (w - 12)], fill=(120, 40, 140, 255))
        d.rectangle([x0 + 6, y0 + 8 + (w - 12) // 2, x0 + w - 6, 180], fill=(120, 40, 140, 255))
    img = quant(img, 36)
    return img


def tower_figure(w=150, h=180):
    """Torre de cristal sobre transparente (para el combate y la carta)."""
    t = Image.new('RGBA', (w, h))
    d = ImageDraw.Draw(t)
    cx = w // 2
    stone, stone_d, stone_l = (92, 96, 120, 255), (52, 54, 74, 255), (140, 146, 170, 255)
    gold, gold_d = (214, 160, 60, 255), (130, 84, 26, 255)
    ice, ice_d, ice_l = (96, 200, 255, 255), (30, 110, 200, 255), (210, 245, 255, 255)
    # Base escalonada.
    d.polygon([(cx - 60, h - 6), (cx + 60, h - 6), (cx + 50, h - 26), (cx - 50, h - 26)], fill=stone_d)
    d.polygon([(cx - 50, h - 26), (cx + 50, h - 26), (cx + 40, h - 42), (cx - 40, h - 42)], fill=stone)
    # Cuerpo.
    d.polygon([(cx - 34, h - 42), (cx + 34, h - 42), (cx + 26, h - 110), (cx - 26, h - 110)], fill=stone)
    d.polygon([(cx - 34, h - 42), (cx - 12, h - 42), (cx - 8, h - 110), (cx - 26, h - 110)], fill=stone_d)
    for yy in range(h - 100, h - 44, 14):
        d.line([(cx - 30, yy), (cx + 30, yy)], fill=stone_d, width=1)
    # Gemas incrustadas.
    for gx, gy in [(cx, h - 70), (cx - 18, h - 58), (cx + 18, h - 58)]:
        d.polygon([(gx, gy - 9), (gx + 5, gy), (gx, gy + 9), (gx - 5, gy)], fill=ice)
        d.line([(gx, gy - 9), (gx, gy + 9)], fill=ice_l)
    # Anillo dorado y cañón.
    d.rectangle([cx - 30, h - 118, cx + 30, h - 104], fill=gold)
    d.rectangle([cx - 30, h - 106, cx + 30, h - 104], fill=gold_d)
    d.rounded_rectangle([cx - 8, h - 124, cx + 52, h - 104], radius=6, fill=gold_d)
    d.rounded_rectangle([cx - 6, h - 122, cx + 50, h - 107], radius=5, fill=gold)
    d.ellipse([cx + 42, h - 124, cx + 58, h - 104], fill=gold_d)
    d.ellipse([cx + 46, h - 120, cx + 55, h - 108], fill=ice)
    # Corona de cristales.
    for dx, ch, cw in [(0, 62, 14), (-16, 44, 10), (16, 46, 10), (-28, 28, 8), (28, 30, 8), (-7, 36, 8), (8, 40, 8)]:
        x = cx + dx
        base = h - 118
        d.polygon([(x - cw, base), (x, base - ch), (x + cw, base)], fill=ice)
        d.polygon([(x - cw, base), (x, base - ch), (x - cw // 3, base)], fill=ice_d)
        d.line([(x, base - ch + 4), (x + cw // 3, base - 4)], fill=ice_l)
    # Cristales sueltos en la base.
    for gx in (cx - 54, cx + 50):
        d.polygon([(gx - 6, h - 8), (gx, h - 30), (gx + 6, h - 8)], fill=ice)
        d.polygon([(gx - 6, h - 8), (gx, h - 30), (gx - 2, h - 8)], fill=ice_d)
    return t


def torreta():
    img = sky((10, 22, 40), (28, 60, 70)).convert('RGBA')
    d = ImageDraw.Draw(img)
    # Ruinas y vegetación al fondo.
    for x0, w_, h_ in [(0, 26, 120), (176, 28, 110)]:
        d.rectangle([x0, H - h_, x0 + w_, H], fill=(36, 48, 60, 255))
    clouds(img, (40, 90, 60), 16, 120, 200, 10, 22, 200)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 186, W, H], fill=(52, 70, 50, 255))
    # Estandarte.
    d.rectangle([16, 40, 34, 96], fill=(30, 50, 120, 255))
    d.polygon([(16, 96), (25, 104), (34, 96)], fill=(30, 50, 120, 255))
    d.rectangle([14, 38, 36, 41], fill=(214, 160, 60, 255))
    fig = tower_figure(150, 180)
    img.alpha_composite(fig, (W // 2 - 80, H - 196))
    # Dardo de cristal saliendo del cañón.
    glow = Image.new('RGBA', img.size)
    g = ImageDraw.Draw(glow)
    y = H - 196 + 180 - 114
    g.line([(W // 2 + 2, y), (W - 6, y - 26)], fill=(120, 220, 255, 200), width=4)
    glow = glow.filter(ImageFilter.GaussianBlur(2))
    img.alpha_composite(glow)
    d = ImageDraw.Draw(img)
    d.polygon([(W - 22, y - 16), (W - 4, y - 30), (W - 14, y - 12)], fill=(210, 245, 255, 255))
    img = quant(img, 40)
    return img, fig


def save(img, cid):
    card = up(img, 2)
    card.save(os.path.join(ROOT, 'cards', f'{cid}.webp'), quality=92)
    side = min(img.size)
    por = img.crop(((img.width - side) // 2, 0, (img.width + side) // 2, side)).resize((192, 192), Image.NEAREST)
    por.save(os.path.join(ROOT, 'portraits', f'{cid}.webp'), quality=92)
    print('ok', cid)


save(eclipse(), 'eclipse')
card, fig = torreta()
save(card, 'torreta')
up(fig, 2).save(os.path.join(ROOT, 'sprites', 'torreta.webp'), quality=95, lossless=True)
print('ok sprite torreta')
