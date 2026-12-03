/**
 * Texturas procedurales de la apertura 3D (lienzo 2D → textura de three.js), cacheadas. Sin archivos externos: así
 * todo cabe en el artefacto y se puede ajustar por código. Piedra por bloques, tela de estandarte con su emblema,
 * runas del altar, grietas de luz y sprites de partículas.
 */
import * as THREE from 'three';

const cache = new Map<string, THREE.Texture>();

function canvasTex(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true): THREE.Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

/** Azar determinista (las texturas salen siempre iguales). */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Piedra tallada: grano fino, manchas, desgaste en los bordes y alguna veta. `base` y `dark` en "#rrggbb". */
export function stoneTexture(key: string, base: string, dark: string, light: string): THREE.Texture {
  return canvasTex(`stone:${key}`, 256, 256, (c) => {
    const r = rng(key.length * 977 + base.charCodeAt(1));
    c.fillStyle = base;
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = r() < 0.5 ? dark : light;
      c.globalAlpha = 0.05 + r() * 0.12;
      const s = 1 + r() * 6;
      c.fillRect(r() * 256, r() * 256, s, s);
    }
    c.globalAlpha = 0.35;
    c.strokeStyle = dark;
    c.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      let x = r() * 256;
      let y = r() * 256;
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) c.lineTo((x += (r() - 0.5) * 40), (y += (r() - 0.5) * 40));
      c.stroke();
    }
    // Bisel: borde más oscuro y canto superior más claro (cada bloque usa la textura entera).
    c.globalAlpha = 0.5;
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, light);
    g.addColorStop(0.08, 'rgba(0,0,0,0)');
    g.addColorStop(0.9, 'rgba(0,0,0,0)');
    g.addColorStop(1, dark);
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    c.globalAlpha = 1;
  });
}

/** Grietas de luz (blanco sobre negro): se usan como mapa de emisión que se enciende antes de la ruptura. */
export function crackTexture(seed: number): THREE.Texture {
  return canvasTex(`crack:${seed}`, 256, 256, (c) => {
    const r = rng(seed * 131 + 7);
    c.fillStyle = '#000';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#fff';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.shadowColor = '#fff';
    c.shadowBlur = 6;
    for (let b = 0; b < 4; b++) {
      let x = 40 + r() * 176;
      let y = r() < 0.5 ? 0 : 256;
      c.lineWidth = 3 + r() * 2;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 8; k++) {
        x += (r() - 0.5) * 60;
        y += (y < 128 ? 1 : -1) * (16 + r() * 22);
        c.lineTo(x, y);
        if (r() < 0.35) {
          c.moveTo(x, y);
          c.lineTo(x + (r() - 0.5) * 50, y + (r() - 0.5) * 50);
          c.moveTo(x, y);
        }
      }
      c.stroke();
    }
  }, false);
}

const GLYPHS: [number, number][][][] = [
  [[[-1, -1], [1, -1], [0, 1], [-1, -1]]],
  [[[0, -1], [0, 1]], [[-1, 0], [1, 0]], [[-0.7, -0.7], [0.7, 0.7]]],
  [[[-1, 1], [0, -1], [1, 1]], [[-0.5, 0.2], [0.5, 0.2]]],
  [[[-1, -1], [-1, 1], [1, 1]], [[0, -1], [1, -0.3]]],
  [[[0, -1], [1, 0], [0, 1], [-1, 0], [0, -1]], [[0, -0.4], [0, 0.4]]],
];

/** Círculo de runas para la losa del altar (blanco, se tiñe con el color del material). `rings` = 1–3. */
export function runeRingTexture(rings: number, points: number): THREE.Texture {
  return canvasTex(`runes:${rings}:${points}`, 512, 512, (c) => {
    c.translate(256, 256);
    c.strokeStyle = '#fff';
    c.lineCap = 'round';
    for (let k = 0; k < rings; k++) {
      const R = 240 - k * 52;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, 0, R, 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, R - 30, 0, Math.PI * 2);
      c.stroke();
      const n = 16 + k * 6;
      c.lineWidth = 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        c.save();
        c.translate(Math.cos(a) * (R - 15), Math.sin(a) * (R - 15));
        c.rotate(a + Math.PI / 2);
        c.beginPath();
        for (const st of GLYPHS[(i + k) % GLYPHS.length]) st.forEach(([x, y], j) => (j ? c.lineTo(x * 8, y * 8) : c.moveTo(x * 8, y * 8)));
        c.stroke();
        c.restore();
      }
    }
    // Figura interior: triángulo (elemental), hexagrama (Primordial), estrella de 8 puntas (Celestial).
    const step = points === 8 ? 3 : points === 6 ? 2 : 1;
    c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i <= points; i++) {
      const a = ((i * step) / points) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * 110;
      const y = Math.sin(a) * 110;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
  }, false);
}

/** Emblema de cada elemento en blanco (llama, copo, hoja, espiral, sol, estrella), para estandartes y el altar. */
export function drawEmblemPath(c: CanvasRenderingContext2D, kind: string, s: number): void {
  c.beginPath();
  switch (kind) {
    case 'ambar':
      c.moveTo(0, -s);
      c.bezierCurveTo(s * 0.7, -s * 0.2, s * 0.7, s * 0.6, 0, s * 0.8);
      c.bezierCurveTo(-s * 0.7, s * 0.6, -s * 0.7, -s * 0.1, -s * 0.15, -s * 0.4);
      c.quadraticCurveTo(-s * 0.05, 0, 0, -s);
      c.fill();
      break;
    case 'cobalto':
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        c.moveTo(Math.cos(a) * s, Math.sin(a) * s);
        c.lineTo(-Math.cos(a) * s, -Math.sin(a) * s);
      }
      c.stroke();
      break;
    case 'jade':
      c.ellipse(0, 0, s * 0.45, s * 0.95, 0.5, 0, Math.PI * 2);
      c.fill();
      break;
    case 'ceniza':
      c.arc(0, 0, s * 0.75, 0.3, Math.PI * 1.7);
      c.moveTo(s * 0.3, -s * 0.1);
      c.arc(0, 0, s * 0.35, -0.3, Math.PI * 1.2);
      c.stroke();
      break;
    default: {
      // Estrella de cuatro puntas (Primordial y Celestial).
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const rr = i % 2 ? s * 0.28 : s;
        if (i) c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
    }
  }
}

/** Estandarte de tela: fondo del color del elemento, ribete de oro y emblema. */
export function bannerTexture(kind: string, cloth: string, trim: string): THREE.Texture {
  return canvasTex(`banner:${kind}`, 128, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, cloth);
    g.addColorStop(0.5, '#ffffff22');
    g.addColorStop(1, cloth);
    c.fillStyle = cloth;
    c.fillRect(0, 0, 128, 256);
    c.globalAlpha = 0.25;
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 256);
    c.globalAlpha = 1;
    // Pliegues.
    for (let x = 12; x < 128; x += 22) {
      c.fillStyle = 'rgba(0,0,0,.12)';
      c.fillRect(x, 0, 6, 256);
    }
    c.strokeStyle = trim;
    c.lineWidth = 8;
    c.strokeRect(8, 4, 112, 248);
    c.fillStyle = trim;
    c.strokeStyle = trim;
    c.lineWidth = 8;
    c.save();
    c.translate(64, 110);
    drawEmblemPath(c, kind, 34);
    c.restore();
  });
}

/** Emblema circular para el frente del altar (blanco sobre transparente; se tiñe y brilla). */
export function emblemTexture(kind: string): THREE.Texture {
  return canvasTex(`emblem:${kind}`, 128, 128, (c) => {
    c.translate(64, 64);
    c.strokeStyle = '#fff';
    c.fillStyle = '#fff';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(0, 0, 56, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 7;
    c.lineCap = 'round';
    drawEmblemPath(c, kind, 34);
  }, false);
}

/** Sprites de partículas. */
export function dotTexture(): THREE.Texture {
  return canvasTex('p:dot', 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }, false);
}

export function smokeTexture(): THREE.Texture {
  return canvasTex('p:smoke', 128, 128, (c) => {
    const r = rng(77);
    for (let i = 0; i < 14; i++) {
      const x = 64 + (r() - 0.5) * 50;
      const y = 64 + (r() - 0.5) * 40;
      const g = c.createRadialGradient(x, y, 0, x, y, 40);
      g.addColorStop(0, 'rgba(255,255,255,.3)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }
  }, false);
}

export function starTexture(): THREE.Texture {
  return canvasTex('p:star', 64, 64, (c) => {
    c.translate(32, 32);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(255,255,255,.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(-32, -32, 64, 64);
    c.fillStyle = '#fff';
    for (const rot of [0, Math.PI / 2]) {
      c.save();
      c.rotate(rot);
      c.beginPath();
      c.moveTo(-30, 0);
      c.quadraticCurveTo(0, -3, 30, 0);
      c.quadraticCurveTo(0, 3, -30, 0);
      c.fill();
      c.restore();
    }
  }, false);
}

export function leafTexture(): THREE.Texture {
  return canvasTex('p:leaf', 64, 64, (c) => {
    c.translate(32, 32);
    c.rotate(0.6);
    const g = c.createLinearGradient(-24, 0, 24, 0);
    g.addColorStop(0, '#2f8a2a');
    g.addColorStop(1, '#b7f36a');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 0, 26, 11, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(20,60,20,.6)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-24, 0);
    c.lineTo(24, 0);
    c.stroke();
  });
}

/** Degradado vertical para el haz de luz y los anillos de energía (blanco → transparente). */
export function beamTexture(): THREE.Texture {
  return canvasTex('p:beam', 64, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 256);
    const v = c.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, 'rgba(0,0,0,1)');
    v.addColorStop(0.25, 'rgba(0,0,0,0)');
    v.addColorStop(0.75, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,1)');
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = v;
    c.fillRect(0, 0, 64, 256);
  }, false);
}

/** Anillo de energía: banda luminosa con trazos que se desplazan (la textura se repite y se mueve por UV). */
export function energyTexture(): THREE.Texture {
  const t = canvasTex('p:energy', 512, 32, (c) => {
    const r = rng(9);
    const g = c.createLinearGradient(0, 0, 0, 32);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 32);
    for (let i = 0; i < 28; i++) {
      const x = r() * 512;
      const w = 20 + r() * 80;
      const lg = c.createLinearGradient(x, 0, x + w, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.7, 'rgba(255,255,255,1)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = lg;
      c.fillRect(x, 12 + (r() - 0.5) * 6, w, 3 + r() * 3);
    }
  }, false);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
