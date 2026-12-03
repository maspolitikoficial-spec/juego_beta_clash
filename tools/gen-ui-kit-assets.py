"""Genera src/client/ui/kit-assets.css: los recursos gráficos del Design System como SVG en línea.

Marcos ornamentales (9 porciones para border-image), texturas (grano, piedra, pergamino) y florituras.
Se dibujan por código para que escalen nítidos a cualquier tamaño y no pesen. Uso: python3 tools/gen-ui-kit-assets.py
"""
from urllib.parse import quote
from pathlib import Path

GOLD = """<linearGradient id='g' x1='0' y1='0' x2='0' y2='1'>
<stop offset='0' stop-color='#fff1c4'/><stop offset='.35' stop-color='#e9b65a'/>
<stop offset='.7' stop-color='#a8691f'/><stop offset='1' stop-color='#f3cd7a'/></linearGradient>
<radialGradient id='gem' cx='.4' cy='.35' r='.7'><stop offset='0' stop-color='#fff4d0'/>
<stop offset='.35' stop-color='{gem}'/><stop offset='1' stop-color='{gemdark}'/></radialGradient>"""


def frame(gem='#ff9d3a', gemdark='#7a2d05', heavy=True):
    """Marco de 96×96 con esquinas de 32: borde oscuro, filete de oro, línea interior y esquinas con filigrana y gema."""
    corner = f"""<g id='c'>
<path d='M3 30V9a6 6 0 0 1 6-6h21' fill='none' stroke='#120a04' stroke-width='5'/>
<path d='M3 30V9a6 6 0 0 1 6-6h21' fill='none' stroke='url(#g)' stroke-width='2.6'/>
<path d='M9 27V13c0-2.2 1.8-4 4-4h14' fill='none' stroke='url(#g)' stroke-width='1.2' opacity='.85'/>
<path d='M30 3c3 0 4.5 1.6 4.5 4 0 1.8-1.2 3-2.8 3-1.3 0-2.2-.9-2.2-2.1' fill='none' stroke='url(#g)' stroke-width='1.3'/>
<path d='M3 30c0 3 1.6 4.5 4 4.5 1.8 0 3-1.2 3-2.8 0-1.3-.9-2.2-2.1-2.2' fill='none' stroke='url(#g)' stroke-width='1.3'/>
{"<path d='M12 4.5 19.5 12 12 19.5 4.5 12z' fill='#120a04'/><path d='M12 6 18 12 12 18 6 12z' fill='url(#g)'/><path d='M12 8.4 15.6 12 12 15.6 8.4 12z' fill='url(#gem)'/>" if heavy else "<path d='M8 5 11 8 8 11 5 8z' fill='url(#g)'/>"}
</g>"""
    svg = f"""<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'><defs>{GOLD.format(gem=gem, gemdark=gemdark)}{corner}</defs>
<rect x='1.5' y='1.5' width='93' height='93' fill='none' stroke='#120a04' stroke-width='3'/>
<rect x='4' y='4' width='88' height='88' fill='none' stroke='url(#g)' stroke-width='1.6'/>
<rect x='7' y='7' width='82' height='82' fill='none' stroke='#5a3e14' stroke-width='1'/>
<use href='#c'/><use href='#c' transform='translate(96 0) scale(-1 1)'/>
<use href='#c' transform='translate(0 96) scale(1 -1)'/><use href='#c' transform='translate(96 96) scale(-1 -1)'/></svg>"""
    return svg


def noise(freq, octaves, alpha, rgb='1 .92 .8', size=180, seed=3):
    r, g, b = rgb.split()
    return (f"<svg xmlns='http://www.w3.org/2000/svg' width='{size}' height='{size}'><filter id='n'>"
            f"<feTurbulence type='fractalNoise' baseFrequency='{freq}' numOctaves='{octaves}' seed='{seed}' stitchTiles='stitch'/>"
            f"<feColorMatrix values='0 0 0 0 {r} 0 0 0 0 {g} 0 0 0 0 {b} 0 0 0 {alpha} 0'/></filter>"
            f"<rect width='100%' height='100%' filter='url(#n)'/></svg>")


FLOURISH = """<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 16'><defs>{gold}</defs>
<path d='M2 8h78' stroke='url(#g)' stroke-width='1.4'/>
<path d='M80 8c6 0 9-5 15-5 4 0 6 2.5 6 5s-2 5-6 5c-6 0-9-5-15-5z' fill='none' stroke='url(#g)' stroke-width='1.4'/>
<path d='M110 2 116 8 110 14 104 8z' fill='url(#g)' stroke='#120a04' stroke-width='.8'/>
<circle cx='92' cy='8' r='1.6' fill='url(#g)'/></svg>""".format(gold=GOLD.format(gem='#ffd98a', gemdark='#7a4a10'))

DIVIDER = """<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 14'><defs>{gold}</defs>
<path d='M4 7h96M140 7h96' stroke='url(#g)' stroke-width='1.2' opacity='.9'/>
<path d='M100 7c6 0 8-4 12-4M140 7c-6 0-8-4-12-4M100 7c6 0 8 4 12 4M140 7c-6 0-8 4-12 4' fill='none' stroke='url(#g)' stroke-width='1.2'/>
<path d='M120 1 126 7 120 13 114 7z' fill='url(#gem)' stroke='url(#g)' stroke-width='1.2'/></svg>""".format(gold=GOLD.format(gem='#ffb347', gemdark='#7a2d05'))

# Gemas de valor de las cartas: talladas, con canto de oro y sin desenfoque (bordes nítidos a cualquier tamaño).
GEM_HEX = """<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 108'><defs>
<linearGradient id='b' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#8cc8ff'/><stop offset='.45' stop-color='#2f78d8'/><stop offset='1' stop-color='#0f2f78'/></linearGradient>
<linearGradient id='r' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff1c4'/><stop offset='.4' stop-color='#e9b65a'/><stop offset='.75' stop-color='#9a5e18'/><stop offset='1' stop-color='#f3cd7a'/></linearGradient></defs>
<path d='M50 2 96 28v52L50 106 4 80V28z' fill='#0b0612'/>
<path d='M50 6 92 30v48L50 102 8 78V30z' fill='url(#r)'/>
<path d='M50 12 86 33v42L50 96 14 75V33z' fill='url(#b)'/>
<path d='M50 12 86 33 50 50 14 33z' fill='#fff' opacity='.22'/>
<path d='M14 75 50 50 86 75 50 96z' fill='#000' opacity='.22'/>
<path d='M50 12v38M14 33l36 17 36-17M14 75l36-25 36 25' stroke='#fff' stroke-opacity='.16' stroke-width='1.2' fill='none'/>
<path d='M50 12 86 33v42L50 96 14 75V33z' fill='none' stroke='#06142e' stroke-width='1.6'/></svg>"""

GEM_DIAMOND = """<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs>
<linearGradient id='b' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff2c6'/><stop offset='.4' stop-color='#f6b544'/><stop offset='1' stop-color='#a8530a'/></linearGradient>
<linearGradient id='r' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#fff1c4'/><stop offset='.5' stop-color='#b5772a'/><stop offset='1' stop-color='#f3cd7a'/></linearGradient></defs>
<path d='M50 1 99 50 50 99 1 50z' fill='#140a03'/>
<path d='M50 6 94 50 50 94 6 50z' fill='url(#r)'/>
<path d='M50 13 87 50 50 87 13 50z' fill='url(#b)'/>
<path d='M50 13 87 50H13z' fill='#fff' opacity='.2'/>
<path d='M13 50h74M50 13v74' stroke='#fff' stroke-opacity='.14' stroke-width='1.2'/>
<path d='M50 13 87 50 50 87 13 50z' fill='none' stroke='#5a2a04' stroke-width='1.6'/></svg>"""

# ---- Piezas de la estética "salón del Guardafaros" (referencia de Progresión del usuario) ----
G = GOLD.format(gem='#c46bff', gemdark='#3a0f5a')
PLATE = f"""<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 100'><defs>{G}
<linearGradient id='p' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#4a2f6a'/><stop offset='.55' stop-color='#2a1840'/><stop offset='1' stop-color='#1a0e28'/></linearGradient></defs>
<path d='M4 50 34 14H266L296 50 266 86H34Z' fill='#120806'/>
<path d='M9 50 36 18H264L291 50 264 82H36Z' fill='url(#g)'/>
<path d='M16 50 39 23H261L284 50 261 77H39Z' fill='url(#p)'/>
<path d='M16 50 39 23H261L284 50' fill='none' stroke='#fff6d0' stroke-opacity='.35' stroke-width='1.2'/>
<path d='M22 50 41 28H259L278 50 259 72H41Z' fill='none' stroke='url(#g)' stroke-width='1.2' opacity='.8'/>
<path d='M2 50 12 40 22 50 12 60Z M278 50 288 40 298 50 288 60Z' fill='url(#g)' stroke='#120806' stroke-width='1.5'/></svg>"""

RIBBON = f"""<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 40'><defs>{G}
<linearGradient id='r' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#3a2056'/><stop offset='1' stop-color='#1e1030'/></linearGradient></defs>
<path d='M2 20 18 4H182L198 20 182 36H18Z' fill='url(#g)'/>
<path d='M7 20 20 7H180L193 20 180 33H20Z' fill='url(#r)'/>
<path d='M10 20 14 16 18 20 14 24Z M182 20 186 16 190 20 186 24Z' fill='url(#g)'/></svg>"""

PENNANT = f"""<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'><defs>{G}
<linearGradient id='c' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#5a3486'/><stop offset='1' stop-color='#2c1648'/></linearGradient></defs>
<path d='M8 8H112V92L60 112 8 92Z' fill='url(#g)'/>
<path d='M13 12H107V89L60 107 13 89Z' fill='url(#c)'/>
<path d='M13 12H107' stroke='#fff6d0' stroke-opacity='.35' stroke-width='2'/>
<path d='M4 6H116V12H4Z' fill='url(#g)' stroke='#120806' stroke-width='1.5'/>
<path d='M10 92v14M110 92v14' stroke='url(#g)' stroke-width='3' stroke-linecap='round'/>
<circle cx='10' cy='108' r='3.5' fill='url(#g)'/><circle cx='110' cy='108' r='3.5' fill='url(#g)'/>
<path d='M60 92 64 98 60 104 56 98Z' fill='#e0b0ff'/></svg>"""

TREE = "<path d='M50 22c-6 0-10 5-10 10-6 0-9 5-9 10s4 9 9 9c1 5 5 8 10 8s9-3 10-8c5 0 9-4 9-9s-3-10-9-10c0-5-4-10-10-10z M48 58h4v20h-4z M36 78c4-4 10-4 14-2 4-2 10-2 14 2' fill='none' stroke='url(#g)' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/>"
BANNER = f"""<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 200'><defs>{G}
<linearGradient id='b' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#6a0f14'/><stop offset='.5' stop-color='#b3202a'/><stop offset='1' stop-color='#6a0f14'/></linearGradient></defs>
<path d='M2 4H98V10H2Z' fill='url(#g)' stroke='#120806' stroke-width='1.5'/>
<path d='M8 10H92V170L50 196 8 170Z' fill='url(#g)'/>
<path d='M13 12H87V166L50 189 13 166Z' fill='url(#b)'/>
<g transform='translate(0 40)'>{TREE}</g>
<path d='M20 150 50 165 80 150' fill='none' stroke='url(#g)' stroke-width='2.5'/></svg>"""

LEAF = "<path d='M0 0c5-6 13-7 18-4-4 6-12 8-18 4z' fill='url(#g)' stroke='#120806' stroke-width='.8'/>"
def laurel_side(flip):
    leaves = ''.join(f"<g transform='translate({40 - i*2.6:.1f} {150 - i*14:.1f}) rotate({-60 + i*7}) scale(1.15)'>{LEAF}</g>" for i in range(9))
    return f"<g transform='{'translate(200 0) scale(-1 1)' if flip else ''}'><path d='M58 172 C24 150 18 90 44 30' fill='none' stroke='url(#g)' stroke-width='4'/>{leaves}</g>"
CREST = f"""<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 230'><defs>{G}
<linearGradient id='f' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#5a3486'/><stop offset='1' stop-color='#22103a'/></linearGradient>
<linearGradient id='rb' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#6a0f14'/><stop offset='.5' stop-color='#b3202a'/><stop offset='1' stop-color='#6a0f14'/></linearGradient></defs>
{laurel_side(False)}{laurel_side(True)}
<path d='M100 14 158 34V112C158 150 132 172 100 186 68 172 42 150 42 112V34Z' fill='#120806'/>
<path d='M100 19 153 37V112C153 146 129 166 100 180 71 166 47 146 47 112V37Z' fill='url(#g)'/>
<path d='M100 27 145 42V111C145 140 125 158 100 171 75 158 55 140 55 111V42Z' fill='url(#f)'/>
<path d='M100 33 139 46V110C139 135 122 151 100 163' fill='none' stroke='url(#g)' stroke-width='1.5' opacity='.7'/>
<path d='M72 168H128V212L100 226 72 212Z' fill='url(#g)'/>
<path d='M76 171H124V209L100 221 76 209Z' fill='url(#rb)'/>
<g transform='translate(50 152) scale(.5)'>{TREE}</g>
<path d='M100 2 112 16 100 30 88 16Z' fill='url(#g)' stroke='#120806' stroke-width='2'/>
<path d='M100 8 107 16 100 24 93 16Z' fill='url(#gem)'/></svg>"""

NODE = f"""<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'><defs>{GOLD.format(gem='#fff4c0', gemdark='#e0a030')}</defs>
<path d='M30 2 58 30 30 58 2 30Z' fill='#120806'/><path d='M30 6 54 30 30 54 6 30Z' fill='url(#g)'/>
<path d='M30 11 49 30 30 49 11 30Z' fill='#3a2056'/>
<path d='M30 14 34 26 46 30 34 34 30 46 26 34 14 30 26 26Z' fill='url(#gem)'/></svg>"""

LAUREL_BRANCH = f"""<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 60'><defs>{G}</defs>
<path d='M6 54 C30 50 52 34 66 8' fill='none' stroke='url(#g)' stroke-width='3'/>
{''.join(f"<g transform='translate({12 + i*9} {50 - i*7}) rotate({-40 - i*6})'>{LEAF}</g>" for i in range(6))}</svg>"""

# Grano fino (polvo de luz), piedra (manchas amplias) y fibras de pergamino.
ASSETS = {
    '--vx-frame': frame(),
    '--vx-frame-cobalt': frame('#7cc4ff', '#0d2a5a'),
    '--vx-frame-ash': frame('#d9a8ff', '#3a0f5a'),
    '--vx-frame-jade': frame('#a8f07a', '#16400d'),
    '--vx-frame-thin': frame(heavy=False),
    '--vx-grain': noise(.85, 2, .07),
    '--vx-stone': noise(.035, 4, .16, '.55 .5 .65', 260, 7),
    '--vx-parchment': noise(.6, 3, .16, '.35 .2 .05', 220, 11),
    '--vx-parchment-stain': noise(.012, 3, .28, '.45 .25 .05', 320, 5),
    '--vx-gem-hex': GEM_HEX,
    '--vx-gem-diamond': GEM_DIAMOND,
    '--vx-plate': PLATE,
    '--vx-ribbon': RIBBON,
    '--vx-pennant': PENNANT,
    '--vx-banner-red': BANNER,
    '--vx-crest': CREST,
    '--vx-node': NODE,
    '--vx-laurel': LAUREL_BRANCH,
    '--vx-flourish': FLOURISH,
    '--vx-divider': DIVIDER,
}

out = ["/* Generado por tools/gen-ui-kit-assets.py: no editar a mano. Recursos SVG del Design System de VELARIA. */", ":root {"]
for k, v in ASSETS.items():
    svg = ' '.join(v.split())
    out.append(f'  {k}: url("data:image/svg+xml,{quote(svg, safe=" =:/,.()-#;")}");'.replace('#', '%23'))
out.append("}")
Path('src/client/ui/kit-assets.css').write_text('\n'.join(out) + '\n', encoding='utf-8')
print('ok', sum(len(x) for x in out), 'bytes')
