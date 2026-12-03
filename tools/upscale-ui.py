"""
Amplía ×4 con Real-ESRGAN las piezas de la maqueta que se ven a pantalla completa (fondo de "Buscando partida" y de
los menús, y columnas). Sin modelo, Lanczos. Uso: python3 tools/upscale-ui.py ruta/al/model.onnx
"""
import numpy as np
from PIL import Image
from _esrgan import upscaler

SR = upscaler()
for name in ['paisaje', 'columna-izq', 'columna-der']:
    p = f'src/client/assets/ui/{name}.webp'
    im = np.array(Image.open(p).convert('RGB'))
    big = SR(im) if SR else np.array(Image.fromarray(im).resize((im.shape[1] * 4, im.shape[0] * 4), Image.LANCZOS))
    out = Image.fromarray(big)
    if name != 'paisaje':
        out = out.resize((out.width // 2, out.height // 2), Image.LANCZOS)
    out.save(f'src/client/assets/ui/{name}-hd.webp', quality=88, method=6)
    print(name, out.size)
