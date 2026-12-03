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
