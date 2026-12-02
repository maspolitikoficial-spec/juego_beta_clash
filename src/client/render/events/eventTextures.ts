/**
 * Texturas de los eventos de arena, dibujadas una vez en lienzos 2D con degradados, brillos y luz (mucho más
 * ricas que las líneas de Graphics). Se cachean por tamaño. Estética: pixel art HD-2D (bordes nítidos, luz suave).
 */
import { Texture } from 'pixi.js';

const cache = new Map<string, Texture>();

function make(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  const c = cv.getContext('2d')!;
  draw(c);
  const t = Texture.from(cv);
  cache.set(key, t);
  return t;
}

/** Pequeño azar determinista para que cada textura salga igual cada vez. */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------- Hielo ----------------

/**
 * Bloque de hielo que envuelve a una tropa (lámina de Cobalto): cristal alto y facetado, translúcido azul, con
 * filos blancos brillantes, facetas internas de distinta luz y destellos. Ancla abajo en el centro.
 */
export function iceShell(height: number, variant = 0): Texture {
  const H = Math.round(height * 1.32);
  const W = Math.round(height * 0.98);
  return make(`ice:${H}:${variant}`, W + 16, H + 16, (c) => {
    const r = rng(17 + variant * 31);
    c.translate(8, 8);
    const cx = W / 2;
    // Silueta: gema alargada, base ancha, hombros y punta algo irregular.
    const j = () => (r() - 0.5) * W * 0.06;
    const pts: [number, number][] = [
      [cx - W * 0.42 + j(), H], [cx - W * 0.5, H * 0.62 + j()], [cx - W * 0.4 + j(), H * 0.26], [cx - W * 0.14, H * 0.04 + j()],
      [cx + W * 0.06 + j(), 0], [cx + W * 0.3, H * 0.12 + j()], [cx + W * 0.48 + j(), H * 0.38], [cx + W * 0.47, H * 0.74 + j()], [cx + W * 0.36 + j(), H],
    ];
    const path = () => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
    // Cuerpo translúcido con degradado (más claro arriba, más profundo abajo).
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(215,240,255,0.6)');
    g.addColorStop(0.45, 'rgba(110,185,255,0.42)');
    g.addColorStop(1, 'rgba(50,120,230,0.52)');
    path();
    c.fillStyle = g;
    c.fill();
    // Facetas internas: triángulos desde un punto central, alternando luz y sombra.
    const core: [number, number] = [cx + (r() - 0.5) * W * 0.1, H * 0.48];
    c.save();
    path();
    c.clip();
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      c.beginPath();
      c.moveTo(core[0], core[1]);
      c.lineTo(ax, ay);
      c.lineTo(bx, by);
      c.closePath();
      const lit = i % 3 === 0 ? 0.22 : i % 3 === 1 ? 0.06 : -0.1;
      c.fillStyle = lit > 0 ? `rgba(255,255,255,${lit})` : `rgba(20,60,140,${-lit})`;
      c.fill();
      c.strokeStyle = 'rgba(235,250,255,0.35)';
      c.lineWidth = 1.2;
      c.stroke();
    }
    // Reflejos diagonales.
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      const x0 = cx - W * (0.3 - k * 0.16);
      c.beginPath();
      c.moveTo(x0, H * 0.18);
      c.lineTo(x0 + W * 0.07, H * 0.18);
      c.lineTo(x0 - W * 0.1, H * 0.78);
      c.lineTo(x0 - W * 0.17, H * 0.78);
      c.closePath();
      c.fillStyle = `rgba(255,255,255,${0.16 - k * 0.04})`;
      c.fill();
    }
    c.restore();
    // Filo exterior brillante con halo cian.
    c.shadowColor = 'rgba(120,210,255,0.9)';
    c.shadowBlur = 10;
    path();
    c.strokeStyle = 'rgba(240,252,255,0.95)';
    c.lineWidth = 2.6;
    c.stroke();
    c.shadowBlur = 0;
    // Destellos.
    for (let k = 0; k < 6; k++) {
      const x = cx + (r() - 0.5) * W * 0.7;
      const y = H * (0.12 + r() * 0.7);
      const s = 2 + r() * 4;
      c.fillStyle = 'rgba(255,255,255,0.95)';
      c.fillRect(x - 0.5, y - s, 1.5, s * 2);
      c.fillRect(x - s, y - 0.5, s * 2, 1.5);
    }
  });
}

/** Carámbano / pincho de hielo (para el muro de la onda), ancla abajo. */
export function iceSpike(): Texture {
  return make('spike', 40, 120, (c) => {
    const g = c.createLinearGradient(0, 0, 40, 0);
    g.addColorStop(0, 'rgba(70,150,255,0.85)');
    g.addColorStop(0.45, 'rgba(225,248,255,0.98)');
    g.addColorStop(1, 'rgba(90,170,255,0.8)');
    c.shadowColor = 'rgba(110,200,255,1)';
    c.shadowBlur = 8;
    c.beginPath();
    c.moveTo(20, 4);
    c.lineTo(34, 116);
    c.lineTo(6, 116);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    c.shadowBlur = 0;
    c.beginPath();
    c.moveTo(20, 8);
    c.lineTo(23, 110);
    c.lineTo(18, 110);
    c.closePath();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fill();
  });
}

/** Mancha de escarcha cristalina sobre el suelo (vista en perspectiva). */
export function frostPatch(variant: number): Texture {
  return make(`frost:${variant}`, 220, 110, (c) => {
    const r = rng(101 + variant);
    const g = c.createRadialGradient(110, 55, 4, 110, 55, 104);
    g.addColorStop(0, 'rgba(235,248,255,0.75)');
    g.addColorStop(0.55, 'rgba(190,225,255,0.4)');
    g.addColorStop(1, 'rgba(190,225,255,0)');
    c.save();
    c.scale(1, 0.5);
    c.fillStyle = g;
    c.beginPath();
    c.arc(110, 110, 104, 0, Math.PI * 2);
    c.fill();
    c.restore();
    // Cristales ramificados.
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 1.2;
    for (let k = 0; k < 9; k++) {
      let x = 110 + (r() - 0.5) * 120;
      let y = 55 + (r() - 0.5) * 50;
      let a = r() * Math.PI * 2;
      for (let s = 0; s < 4; s++) {
        const nx = x + Math.cos(a) * 12;
        const ny = y + Math.sin(a) * 6;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(nx, ny);
        c.stroke();
        c.beginPath();
        c.moveTo((x + nx) / 2, (y + ny) / 2);
        c.lineTo((x + nx) / 2 + Math.cos(a + 1) * 5, (y + ny) / 2 + Math.sin(a + 1) * 2.5);
        c.stroke();
        x = nx;
        y = ny;
        a += (r() - 0.5) * 1.2;
      }
    }
  });
}

/** Anillo de luz suave (para ondas): blanco, se tiñe. */
export function softRing(): Texture {
  return make('ring', 256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 70, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.15)');
    g.addColorStop(0.86, 'rgba(255,255,255,1)');
    g.addColorStop(0.93, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
}

// ---------------- Tierra y roca (Ámbar) ----------------

/** Trozo de roca con luz y sombra (5 formas). */
export function rock(variant: number): Texture {
  return make(`rock:${variant % 5}`, 28, 24, (c) => {
    const r = rng(7 + (variant % 5) * 13);
    const pts: [number, number][] = [];
    const n = 6 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const d = 8 + r() * 4;
      pts.push([14 + Math.cos(a) * d, 12 + Math.sin(a) * d * 0.8]);
    }
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    const g = c.createLinearGradient(4, 2, 24, 22);
    g.addColorStop(0, '#b9aa92');
    g.addColorStop(0.5, '#7d6f5d');
    g.addColorStop(1, '#4a4034');
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = '#2a2218';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = 'rgba(255,240,210,0.35)';
    c.fillRect(9, 6, 6, 2);
  });
}

/**
 * Grieta del terremoto en un lienzo: zigzag de piedra rota con el fondo oscuro, filo ámbar incandescente y halo
 * cálido (shadowBlur). `points` en píxeles relativos al lienzo.
 */
export function crackTexture(key: string, w: number, h: number, branches: [number, number][][]): Texture {
  return make(`crack:${key}`, w, h, (c) => {
    const trace = (lw: number) => {
      for (const pts of branches) {
        c.beginPath();
        pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.lineWidth = lw;
        c.lineCap = 'round';
        c.lineJoin = 'miter';
        c.stroke();
      }
    };
    c.strokeStyle = 'rgba(30,16,8,0.9)';
    trace(9);
    c.shadowColor = 'rgba(255,120,20,1)';
    c.shadowBlur = 18;
    c.strokeStyle = 'rgba(255,150,40,0.95)';
    trace(5);
    c.shadowBlur = 6;
    c.strokeStyle = 'rgba(255,236,170,1)';
    trace(2);
  });
}

// ---------------- Niebla (Ceniza) ----------------

/** Nube de niebla con textura de ruido (fBm): bordes deshilachados y volumen, no un círculo liso. */
export function fogCloud(variant: number): Texture {
  const S = 192;
  return make(`fog:${variant}`, S, S, (c) => {
    const r = rng(500 + variant * 7);
    // Ruido de valor en rejillas de distintos tamaños, sumado.
    const img = c.createImageData(S, S);
    const grids = [6, 12, 24].map((n) => {
      const g: number[] = [];
      for (let i = 0; i < (n + 1) * (n + 1); i++) g.push(r());
      return { n, g };
    });
    const sample = ({ n, g }: { n: number; g: number[] }, x: number, y: number) => {
      const fx = (x / S) * n;
      const fy = (y / S) * n;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const tx = fx - ix;
      const ty = fy - iy;
      const s = (t: number) => t * t * (3 - 2 * t);
      const v = (a: number, b: number) => g[Math.min(n, b) * (n + 1) + Math.min(n, a)];
      const a = v(ix, iy) + (v(ix + 1, iy) - v(ix, iy)) * s(tx);
      const b = v(ix, iy + 1) + (v(ix + 1, iy + 1) - v(ix, iy + 1)) * s(tx);
      return a + (b - a) * s(ty);
    };
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const n = sample(grids[0], x, y) * 0.55 + sample(grids[1], x, y) * 0.3 + sample(grids[2], x, y) * 0.15;
        const d = Math.hypot(x - S / 2, (y - S / 2) * 1.25) / (S / 2);
        const fall = Math.max(0, 1 - d * d);
        const a = Math.max(0, (n - 0.28) * 2.6) * Math.sqrt(fall);
        const i = (y * S + x) * 4;
        img.data[i] = 255;
        img.data[i + 1] = 255;
        img.data[i + 2] = 255;
        img.data[i + 3] = Math.min(255, a * 255);
      }
    }
    c.putImageData(img, 0, 0);
  });
}

/** Calavera tóxica en píxel con brillo. */
export function toxicSkull(): Texture {
  return make('skull', 22, 22, (c) => {
    c.shadowColor = 'rgba(232,121,249,1)';
    c.shadowBlur = 6;
    c.fillStyle = '#f5e8ff';
    c.fillRect(6, 4, 10, 9);
    c.fillRect(5, 5, 12, 7);
    c.fillRect(8, 13, 6, 4);
    c.shadowBlur = 0;
    c.fillStyle = '#3b0d4a';
    c.fillRect(7, 7, 3, 3);
    c.fillRect(12, 7, 3, 3);
    c.fillRect(10, 11, 2, 1);
    c.fillRect(9, 14, 1, 2);
    c.fillRect(12, 14, 1, 2);
  });
}

// ---------------- Raíces (Jade) ----------------

/**
 * Raíz gruesa con corteza: trazo cónico (grueso en la base) con degradado de madera, nervaduras, filo de luz y
 * hojas. `curve` 0–1 cambia la forma. Ancla abajo en el centro.
 */
export function rootStrand(len: number, thick: number, curve: number, variant: number): Texture {
  const W = Math.round(len * 0.7 + thick * 2);
  const H = Math.round(len + thick);
  return make(`root:${Math.round(len)}:${Math.round(thick)}:${Math.round(curve * 10)}:${variant}`, W, H, (c) => {
    const r = rng(900 + variant);
    const bx = W / 2;
    const by = H - 2;
    const bend = (curve - 0.5) * W * 0.8;
    const pt = (t: number): [number, number] => {
      const x = bx + bend * Math.sin(t * Math.PI * 0.9) + Math.sin(t * 9 + variant) * thick * 0.15;
      return [x, by - t * (H - thick)];
    };
    const N = 18;
    // Cuerpo cónico: polígono a ambos lados de la línea central.
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const [x, y] = pt(t);
      const [x2, y2] = pt(Math.min(1, t + 0.01));
      const ang = Math.atan2(y2 - y, x2 - x) + Math.PI / 2;
      const w = thick * (1 - t * 0.85) * 0.5;
      left.push([x + Math.cos(ang) * w, y + Math.sin(ang) * w]);
      right.push([x - Math.cos(ang) * w, y - Math.sin(ang) * w]);
    }
    const body = () => {
      c.beginPath();
      left.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      right.reverse().forEach(([x, y]) => c.lineTo(x, y));
      right.reverse();
      c.closePath();
    };
    const g = c.createLinearGradient(bx - thick, 0, bx + thick, 0);
    g.addColorStop(0, '#2c1b0e');
    g.addColorStop(0.35, '#6b4423');
    g.addColorStop(0.6, '#8a5a2e');
    g.addColorStop(1, '#3a2412');
    body();
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = '#1a0f07';
    c.lineWidth = 2;
    c.stroke();
    // Nervaduras de corteza.
    c.save();
    body();
    c.clip();
    c.strokeStyle = 'rgba(30,16,6,0.55)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      const t = r() * 0.85;
      const [x, y] = pt(t);
      c.beginPath();
      c.moveTo(x - thick * 0.3, y);
      c.quadraticCurveTo(x, y - thick * 0.25, x + thick * 0.3, y - thick * 0.05);
      c.stroke();
    }
    // Filo de luz verde mágica.
    c.strokeStyle = 'rgba(190,242,100,0.55)';
    c.lineWidth = 1.5;
    c.beginPath();
    left.forEach(([x, y], i) => (i ? c.lineTo(x + 1, y) : c.moveTo(x + 1, y)));
    c.stroke();
    c.restore();
    // Hojas.
    for (let i = 0; i < 3; i++) {
      const t = 0.3 + r() * 0.6;
      const [x, y] = pt(t);
      const s = thick * (0.5 + r() * 0.3);
      const side = r() < 0.5 ? -1 : 1;
      c.save();
      c.translate(x + side * thick * 0.3, y);
      c.rotate(side * (0.6 + r() * 0.5));
      const lg = c.createLinearGradient(0, -s, 0, s);
      lg.addColorStop(0, '#bef264');
      lg.addColorStop(1, '#3f8a34');
      c.fillStyle = lg;
      c.beginPath();
      c.ellipse(side * s * 0.6, 0, s * 0.7, s * 0.32, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#14532d';
      c.lineWidth = 1;
      c.stroke();
      c.restore();
    }
  });
}

/** Hoja suelta con degradado. */
export function leaf(variant: number): Texture {
  return make(`leaf:${variant % 3}`, 14, 8, (c) => {
    const cols = [['#d9f99d', '#4d7c0f'], ['#86efac', '#166534'], ['#fde68a', '#65a30d']][variant % 3];
    const g = c.createLinearGradient(0, 0, 14, 8);
    g.addColorStop(0, cols[0]);
    g.addColorStop(1, cols[1]);
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(7, 4, 6.5, 3.2, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(20,60,20,0.8)';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(1, 4);
    c.lineTo(13, 4);
    c.stroke();
  });
}

// ---------------- Fuego (Nido: Aliento del Dragón) ----------------

/**
 * Bocanada de fuego: masa redonda deshilachada (ruido) con núcleo amarillo blanco, cuerpo naranja y borde rojo.
 * Varias juntas, en mezcla aditiva y saliendo de la boca a gran velocidad, forman el chorro de la llamarada.
 */
export function flamePuff(variant: number): Texture {
  const S = 96;
  return make(`puff:${variant % 4}`, S, S, (c) => {
    const r = rng(900 + variant * 13);
    const img = c.createImageData(S, S);
    const n = 8;
    const g: number[] = [];
    for (let i = 0; i < (n + 1) * (n + 1); i++) g.push(r());
    const noise = (x: number, y: number) => {
      const fx = (x / S) * n;
      const fy = (y / S) * n;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const tx = fx - ix;
      const ty = fy - iy;
      const v = (a: number, b: number) => g[Math.min(n, b) * (n + 1) + Math.min(n, a)];
      const a = v(ix, iy) + (v(ix + 1, iy) - v(ix, iy)) * tx;
      const b = v(ix, iy + 1) + (v(ix + 1, iy + 1) - v(ix, iy + 1)) * tx;
      return a + (b - a) * ty;
    };
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const d = Math.hypot(x - S / 2, y - S / 2) / (S / 2);
        const k = Math.max(0, 1 - d * (0.75 + noise(x, y) * 0.55));
        const i = (y * S + x) * 4;
        // Del centro al borde: blanco amarillo → amarillo → naranja → rojo.
        img.data[i] = 255;
        img.data[i + 1] = Math.round(70 + 185 * Math.min(1, k * 1.6));
        img.data[i + 2] = Math.round(30 + 200 * Math.max(0, k - 0.6) * 2.5);
        img.data[i + 3] = Math.round(255 * Math.min(1, k * 2.2));
      }
    }
    c.putImageData(img, 0, 0);
  });
}

/**
 * Fuego que arde en el suelo (ancla abajo en el centro): tres o cuatro lenguas de distinta altura e inclinación,
 * con halo rojo, cuerpo naranja y núcleo amarillo; nunca dos iguales.
 */
export function flameTongue(variant: number): Texture {
  const W = 56;
  const H = 84;
  return make(`tongue:${variant % 6}`, W, H, (c) => {
    const r = rng(1300 + variant * 31);
    const licks = Array.from({ length: 3 + Math.floor(r() * 2) }, (_, i) => ({
      x: W / 2 + (r() - 0.5) * 22,
      h: (i === 0 ? 0.95 : 0.5 + r() * 0.4) * (H - 6),
      w: 9 + r() * 8,
      lean: (r() - 0.5) * 16,
      curl: (r() - 0.5) * 10,
    }));
    const lick = (l: (typeof licks)[number], k: number) => {
      c.beginPath();
      c.moveTo(l.x - l.w * k, H);
      c.bezierCurveTo(l.x - l.w * 1.1 * k, H - l.h * 0.45 * k, l.x + l.curl * k, H - l.h * 0.7 * k, l.x + l.lean * k, H - l.h * k);
      c.bezierCurveTo(l.x + l.lean * 0.4 * k - l.curl * 0.5, H - l.h * 0.6 * k, l.x + l.w * 1.1 * k, H - l.h * 0.4 * k, l.x + l.w * k, H);
      c.closePath();
    };
    c.shadowColor = 'rgba(255,70,10,0.9)';
    c.shadowBlur = 7;
    for (const l of licks) {
      const g = c.createLinearGradient(0, H, 0, H - l.h);
      g.addColorStop(0, 'rgba(200,35,10,0.95)');
      g.addColorStop(0.45, 'rgba(255,100,20,0.9)');
      g.addColorStop(1, 'rgba(255,170,50,0)');
      c.fillStyle = g;
      lick(l, 1);
      c.fill();
    }
    c.shadowBlur = 0;
    for (const l of licks) {
      const g = c.createLinearGradient(0, H, 0, H - l.h * 0.6);
      g.addColorStop(0, 'rgba(255,245,190,1)');
      g.addColorStop(0.55, 'rgba(255,200,70,0.85)');
      g.addColorStop(1, 'rgba(255,170,40,0)');
      c.fillStyle = g;
      lick(l, 0.5);
      c.fill();
    }
  });
}
