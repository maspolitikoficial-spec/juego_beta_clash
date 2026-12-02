"""
Ampliación ×4 con Real-ESRGAN (ONNX), compartida por las herramientas de arte (cut-dragon, cut-sanctuary,
cut-offering-models). Modelo (67 MB, no va en el repositorio):
https://huggingface.co/imgdesignart/realesrgan-x4-onnx → onnx/model.onnx. Se pasa como primer argumento al script.
Trabaja por mosaicos de 64 px con 8 px de solape para que no se noten las juntas.
"""
import sys
import cv2
import numpy as np


def upscaler(model_path=None):
    """Devuelve una función RGB uint8 → RGB uint8 (×4), o None si no hay modelo (se usará Lanczos)."""
    path = model_path or (sys.argv[1] if len(sys.argv) > 1 else None)
    if not path:
        return None
    import onnxruntime as ort
    sess = ort.InferenceSession(path, providers=['CPUExecutionProvider'])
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
