/**
 * Modelos 3D de las seis Ofrendas y del altar (three.js), construidos por código a partir del diseño OFICIAL de las
 * Ofrendas (láminas de la Ruta, docs/referencias/ofrendas/): vasija de piedra por bloques, bandas de oro, ventana de
 * luz, rombo, cristal en la cima, estandarte con su emblema y los detalles propios de cada una (telas, escarcha,
 * raíces, cadenas, anillo orbital, halo).
 *
 * Cada Ofrenda se arma con PIEZAS sueltas (bloques, tramos de banda, facetas de cristal, rocas del borde…) para que la
 * ruptura sea física: cada pieza sale despedida con su giro. Unidades: el altar mide ~2,3 de ancho; la Ofrenda ~1,3
 * de alto con su base en y = 0 (la losa del altar).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { OfferingKind } from '../../../../economy/config';
import { bannerTexture, emblemTexture, leafTexture, rng, runeRingTexture, stoneTexture } from './textures';

export interface OfferingSpec {
  stone: [string, string, string];
  metal: string;
  metalRough: number;
  glow: string;
  crystal: string;
  cloth: string;
  trim: string;
  extras: ('drapes' | 'frost' | 'icicles' | 'vines' | 'flowers' | 'chains' | 'orbit' | 'halo' | 'star' | 'band3' | 'cosmic')[];
}

/** Paleta y piezas de cada Ofrenda (colores del arte oficial). */
export const SPECS: Record<OfferingKind, OfferingSpec> = {
  ambar: { stone: ['#5f5146', '#2a201b', '#8a7563'], metal: '#d9a23e', metalRough: 0.3, glow: '#ff9226', crystal: '#ff9a1f', cloth: '#a8281a', trim: '#ffd56a', extras: ['drapes'] },
  cobalto: { stone: ['#5d6a84', '#262e44', '#9fb0cc'], metal: '#b7c5da', metalRough: 0.26, glow: '#3d8bff', crystal: '#4fb4ff', cloth: '#1d4aa0', trim: '#e6f2ff', extras: ['frost', 'icicles'] },
  jade: { stone: ['#545b40', '#23281d', '#7f8862'], metal: '#c28b3c', metalRough: 0.38, glow: '#35d468', crystal: '#3ad16a', cloth: '#2a7a30', trim: '#e9c46a', extras: ['vines', 'flowers'] },
  ceniza: { stone: ['#3b3542', '#141118', '#5a5266'], metal: '#4a4256', metalRough: 0.42, glow: '#a855f7', crystal: '#b46bff', cloth: '#4a1d72', trim: '#c9a2ff', extras: ['drapes', 'chains'] },
  primordial: { stone: ['#bdb4a2', '#6f6758', '#e6dfd0'], metal: '#e8c060', metalRough: 0.22, glow: '#ffcf5a', crystal: '#fff0c4', cloth: '#f0e6d0', trim: '#d9a640', extras: ['drapes', 'orbit'] },
  celestial: { stone: ['#3a2a6a', '#140d2c', '#6a55a8'], metal: '#f0c860', metalRough: 0.2, glow: '#9d6bff', crystal: '#c3aeff', cloth: '#35198a', trim: '#ffd56a', extras: ['halo', 'star', 'band3', 'cosmic'] },
};

export interface Piece {
  obj: THREE.Object3D;
  /** Posición de montaje (la separación previa a la ruptura se suma a esta). */
  home: THREE.Vector3;
  /** Dirección de salida en la ruptura (desde el centro de la Ofrenda). */
  dir: THREE.Vector3;
  /** Peso relativo: las piezas grandes salen más despacio. */
  mass: number;
}

export interface OfferingModel {
  root: THREE.Group;
  pieces: Piece[];
  /** Materiales que brillan con la energía (cristal, ventana, gema). */
  glow: THREE.MeshStandardMaterial[];
  /** Capa de grietas (aditiva) sobre la vasija y el cristal: se enciende antes de romperse. */
  cracks: THREE.MeshBasicMaterial[];
  /** Telas que ondean (vértices animados). */
  cloth: { mesh: THREE.Mesh; base: Float32Array; amp: number }[];
  /** Objetos que giran solos (anillo orbital, halos). */
  spinners: { obj: THREE.Object3D; speed: THREE.Vector3 }[];
  /** Centro del cristal (local): de ahí sale la energía. */
  core: THREE.Vector3;
  spec: OfferingSpec;
}

/**
 * Perfil de la vasija (urna de las láminas oficiales): base firme, panza ancha abajo, cuello que se estrecha y boca
 * que se abre un poco. Radio según la altura (0–1).
 */
function radiusAt(y: number): number {
  const pts: [number, number][] = [[0, 0.4], [0.18, 0.5], [0.38, 0.52], [0.62, 0.47], [0.82, 0.39], [0.92, 0.4], [1.02, 0.44]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [y0, r0] = pts[i];
    const [y1, r1] = pts[i + 1];
    if (y <= y1 || i === pts.length - 2) {
      const k = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
      const e = k * k * (3 - 2 * k);
      return r0 + (r1 - r0) * e;
    }
  }
  return 0.44;
}
const ROWS: [number, number][] = [[0, 0.24], [0.26, 0.5], [0.52, 0.76], [0.78, 1.0]];
const COLS = 10;
/** Ángulo del frente (+z) en el espacio de la forma 2D (ver `sector`). */
const FRONT = -Math.PI / 2;

/**
 * Bloque de piedra que sigue la curva de la urna: tramo de torno entre y0 e y1 y entre dos ángulos, con cara exterior,
 * interior (grosor) y cantos. El ángulo usa el mismo convenio que `sector` (dirección (cos a, 0, −sin a)).
 */
function curvedBlock(y0: number, y1: number, a0: number, a1: number, depth: number): THREE.BufferGeometry {
  const n = 4;
  const out: number[] = [];
  const P = (y: number, a: number, inset: number): [number, number, number] => {
    const r = radiusAt(y) - inset;
    return [Math.cos(a) * r, y, -Math.sin(a) * r];
  };
  const quad = (p1: number[], p2: number[], p3: number[], p4: number[]) => out.push(...p1, ...p2, ...p3, ...p1, ...p3, ...p4);
  for (let i = 0; i < n; i++) {
    const ya = y0 + ((y1 - y0) * i) / n;
    const yb = y0 + ((y1 - y0) * (i + 1)) / n;
    for (let j = 0; j < 3; j++) {
      const aa = a0 + ((a1 - a0) * j) / 3;
      const ab = a0 + ((a1 - a0) * (j + 1)) / 3;
      quad(P(ya, aa, 0), P(ya, ab, 0), P(yb, ab, 0), P(yb, aa, 0));
      quad(P(ya, ab, depth), P(ya, aa, depth), P(yb, aa, depth), P(yb, ab, depth));
    }
  }
  // Cantos (arriba, abajo y lados), con un pequeño chaflán exterior.
  for (let j = 0; j < 3; j++) {
    const aa = a0 + ((a1 - a0) * j) / 3;
    const ab = a0 + ((a1 - a0) * (j + 1)) / 3;
    quad(P(y1, aa, 0), P(y1, ab, 0), P(y1, ab, depth), P(y1, aa, depth));
    quad(P(y0, ab, 0), P(y0, aa, 0), P(y0, aa, depth), P(y0, ab, depth));
  }
  for (let i = 0; i < n; i++) {
    const ya = y0 + ((y1 - y0) * i) / n;
    const yb = y0 + ((y1 - y0) * (i + 1)) / n;
    quad(P(ya, a0, depth), P(ya, a0, 0), P(yb, a0, 0), P(yb, a0, depth));
    quad(P(ya, a1, 0), P(ya, a1, depth), P(yb, a1, depth), P(yb, a1, 0));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  // UV simples (cada bloque recibe la textura de piedra entera: canto claro arriba y sombra abajo).
  const uv: number[] = [];
  for (let k = 0; k < out.length / 3; k++) uv.push(((out[k * 3] + out[k * 3 + 2]) * 1.7) % 1, (out[k * 3 + 1] - y0) / (y1 - y0));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Cristal facetado: prisma hexagonal y punta, con una cara inclinada para que no sea perfecto. */
function crystalGeometry(r: number, h: number, seed: number): THREE.BufferGeometry {
  const rand = rng(seed);
  const prism = new THREE.CylinderGeometry(r * 0.92, r, h * 0.62, 6, 1);
  prism.translate(0, h * 0.31, 0);
  const tip = new THREE.ConeGeometry(r * 0.92, h * 0.38, 6, 1);
  tip.translate(0, h * 0.62 + h * 0.19, 0);
  const g = mergeGeometries([prism.toNonIndexed(), tip.toNonIndexed()])!;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (p.getY(i) / h) * (rand() - 0.5) * 0.02);
  g.computeVertexNormals();
  return g;
}

function pieceDir(obj: THREE.Object3D, center: THREE.Vector3): THREE.Vector3 {
  const box = new THREE.Box3().setFromObject(obj);
  const c = box.getCenter(new THREE.Vector3());
  const d = c.sub(center);
  d.y = d.y * 0.6 + 0.35;
  return d.lengthSq() < 1e-6 ? new THREE.Vector3(0, 1, 0) : d.normalize();
}

/** Construye la Ofrenda `kind` con materiales PBR (piedra rugosa, metal pulido, cristal con brillo propio, tela). */
export function buildOffering(kind: OfferingKind): OfferingModel {
  const sp = SPECS[kind];
  const rand = rng(kind.length * 1013 + kind.charCodeAt(0));
  const root = new THREE.Group();
  const pieces: Piece[] = [];
  const glow: THREE.MeshStandardMaterial[] = [];
  const cracks: THREE.MeshBasicMaterial[] = [];
  const cloth: OfferingModel['cloth'] = [];
  const spinners: OfferingModel['spinners'] = [];
  const add = (obj: THREE.Object3D, mass = 1) => {
    root.add(obj);
    pieces.push({ obj, home: new THREE.Vector3(), dir: new THREE.Vector3(), mass });
  };

  const stoneMap = stoneTexture(kind, ...sp.stone);
  const stone = new THREE.MeshStandardMaterial({ map: stoneMap, roughness: 0.86, metalness: 0.02, flatShading: true });
  const metal = new THREE.MeshStandardMaterial({ color: sp.metal, roughness: sp.metalRough, metalness: 1, envMapIntensity: 1.2 });
  const glowMat = new THREE.MeshStandardMaterial({ color: '#000000', emissive: sp.glow, emissiveIntensity: 0.9, roughness: 0.3 });
  glow.push(glowMat);

  // 1. Cuerpo: filas de bloques de piedra; la columna del frente es la ventana de luz (filas 2 y 3).
  const dA = (Math.PI * 2) / COLS;
  ROWS.forEach(([y0, y1], row) => {
    const shift = row % 2 ? dA / 2 : 0;
    for (let c = 0; c < COLS; c++) {
      const a0 = FRONT - dA / 2 + c * dA + shift + 0.012;
      const a1 = a0 + dA - 0.024;
      const isWindow = (row === 1 || row === 2) && c === 0 && shift === 0;
      const isWindowOdd = (row === 1 || row === 2) && shift !== 0 && (c === 0 || c === COLS - 1);
      if (isWindow || isWindowOdd) continue;
      const m = new THREE.Mesh(curvedBlock(y0 + 0.012, y1 - 0.012, a0, a1, 0.085), stone);
      // Cada bloque sobresale un poco distinto: piedra tallada a mano.
      const push = 1 + (rand() - 0.5) * 0.03;
      m.scale.set(push, 1, push);
      add(m, 1.2);
    }
  });
  // Ventana: panel luminoso hundido en el frente, de la fila 2 a la 3.
  const win = new THREE.Mesh(curvedBlock(0.27, 0.75, FRONT - dA * 0.42, FRONT + dA * 0.42, 0.05), glowMat);
  win.scale.set(0.95, 1, 0.95);
  add(win, 0.8);

  // 2. Bandas de oro (tramos sueltos) con remaches; Celestial lleva una tercera.
  const bandYs = sp.extras.includes('band3') ? [0.25, 0.51, 0.77] : [0.25, 0.77];
  for (const by of bandYs) {
    const r = radiusAt(by) + 0.012;
    const parts = 6;
    for (let k = 0; k < parts; k++) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 8, 14, (Math.PI * 2) / parts - 0.03), metal);
      arc.rotation.x = Math.PI / 2;
      arc.rotation.z = (k * Math.PI * 2) / parts;
      arc.position.y = by;
      add(arc, 0.6);
    }
  }
  // Rombo de oro con gema, en la banda superior del frente.
  const topR = radiusAt(0.77) + 0.03;
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), metal);
  diamond.scale.set(1, 1.15, 0.35);
  diamond.position.set(0, 0.77, topR);
  add(diamond, 0.5);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), glowMat);
  gem.scale.set(1, 1.2, 0.5);
  gem.position.set(0, 0.77, topR + 0.03);
  add(gem, 0.3);
  // Asas laterales.
  for (const sx of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 8, 16), metal);
    ring.position.set(sx * (radiusAt(0.62) + 0.03), 0.62, 0);
    ring.rotation.y = Math.PI / 2;
    add(ring, 0.4);
  }

  // 3. Borde de rocas y cristal en la cima.
  const rimN = 9;
  for (let i = 0; i < rimN; i++) {
    const a = (i / rimN) * Math.PI * 2;
    const rr = radiusAt(1) - 0.06;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085 + rand() * 0.03, 0), stone);
    b.position.set(Math.cos(a) * rr, 1.02 + rand() * 0.02, Math.sin(a) * rr);
    b.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    b.scale.y = 0.75;
    add(b, 0.7);
  }
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: sp.crystal, emissive: sp.crystal, emissiveIntensity: 0.55, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
    flatShading: true, transparent: true, opacity: 0.94, envMapIntensity: 1.6,
  });
  glow.push(crystalMat);
  const main = new THREE.Mesh(crystalGeometry(0.2, 0.72, 11), crystalMat);
  main.position.set(0, 0.84, 0);
  add(main, 0.9);
  for (const [x, z, rz, s] of [[-0.15, 0.04, 0.5, 0.62], [0.16, 0.02, -0.45, 0.55], [0.0, -0.14, 0.12, 0.5]] as const) {
    const side = new THREE.Mesh(crystalGeometry(0.12, 0.62 * s, 17 + x * 10), crystalMat);
    side.position.set(x, 0.9, z);
    side.rotation.z = rz;
    side.rotation.x = z * 2;
    add(side, 0.5);
  }

  // 4. Estandarte de tela con el emblema, colgado de la banda inferior.
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTexture(kind, sp.cloth, sp.trim), roughness: 0.92, side: THREE.DoubleSide });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.38, 2, 8), bannerMat);
  banner.geometry.translate(0, -0.19, 0);
  banner.position.set(0, 0.24, radiusAt(0.24) + 0.04);
  add(banner, 0.3);
  cloth.push({ mesh: banner, base: (banner.geometry.attributes.position.array as Float32Array).slice(), amp: 0.025 });

  // 5. Detalles propios.
  const ex = sp.extras;
  if (ex.includes('drapes')) {
    // Tela que cae desde la boca envolviendo cada costado, con pliegues y el borde inferior irregular.
    const clothMat = new THREE.MeshStandardMaterial({ color: sp.cloth, roughness: 0.95, side: THREE.DoubleSide });
    for (const side of [0, Math.PI]) {
      const U = 10;
      const V = 12;
      const g = new THREE.PlaneGeometry(1, 1, U, V);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) + 0.5;
        const v = 0.5 - p.getY(i);
        const a = side + (u - 0.5) * 1.15;
        const y = 1.0 - v * (0.78 + 0.12 * Math.sin(u * 9 + side));
        const r = radiusAt(y) + 0.035 + 0.025 * Math.sin(u * 14) + v * 0.08;
        p.setXYZ(i, Math.cos(a) * r, y, -Math.sin(a) * r);
      }
      g.computeVertexNormals();
      const d = new THREE.Mesh(g, clothMat);
      add(d, 0.35);
      cloth.push({ mesh: d, base: (g.attributes.position.array as Float32Array).slice(), amp: 0.012 });
    }
  }
  if (ex.includes('frost') || ex.includes('icicles')) {
    const ice = new THREE.MeshPhysicalMaterial({ color: '#dff2ff', emissive: '#5aa8ff', emissiveIntensity: 0.25, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.9, flatShading: true });
    if (ex.includes('frost')) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + rand() * 0.2;
        const r = radiusAt(1) + 0.01;
        const sp2 = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12 + rand() * 0.1, 5), ice);
        sp2.position.set(Math.cos(a) * r, 1.02, Math.sin(a) * r);
        sp2.rotation.z = -Math.cos(a) * 0.6;
        sp2.rotation.x = Math.sin(a) * 0.6;
        add(sp2, 0.2);
      }
    }
    if (ex.includes('icicles')) {
      for (const by of bandYs) {
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + 0.2;
          const r = radiusAt(by) + 0.04;
          const len = 0.08 + rand() * 0.12;
          const ic = new THREE.Mesh(new THREE.ConeGeometry(0.018, len, 5), ice);
          ic.rotation.x = Math.PI;
          ic.position.set(Math.cos(a) * r, by - 0.03 - len / 2, Math.sin(a) * r);
          add(ic, 0.15);
        }
      }
    }
  }
  if (ex.includes('vines')) {
    const vine = new THREE.MeshStandardMaterial({ color: '#3f7a2a', roughness: 0.8 });
    for (let v = 0; v < 3; v++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const q = i / 20;
        const a = v * 2.1 + q * Math.PI * 1.6;
        const y = 0.05 + q * 0.95;
        const r = radiusAt(y) + 0.025;
        pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
      }
      add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 6), vine), 0.3);
    }
    const leafMat = new THREE.MeshStandardMaterial({ map: leafTexture(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 });
    for (let i = 0; i < 16; i++) {
      const a = rand() * Math.PI * 2;
      const y = 0.1 + rand() * 0.9;
      const r = radiusAt(y) + 0.04;
      const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), leafMat);
      leaf.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      leaf.lookAt(Math.cos(a) * 3, y + 0.5, Math.sin(a) * 3);
      add(leaf, 0.1);
    }
    if (ex.includes('flowers')) {
      const petal = new THREE.MeshStandardMaterial({ color: '#fff4f8', emissive: '#ffd0e8', emissiveIntensity: 0.2, roughness: 0.6, side: THREE.DoubleSide });
      for (const [a, y] of [[-1.9, 0.35], [-1.25, 0.15], [-0.6, 0.62], [-2.4, 0.8]] as const) {
        const r = radiusAt(y) + 0.05;
        const f = new THREE.Mesh(new THREE.CircleGeometry(0.04, 5), petal);
        f.position.set(Math.cos(a) * r, y, -Math.sin(a) * r);
        f.lookAt(Math.cos(a) * 3, y, -Math.sin(a) * 3);
        add(f, 0.1);
      }
    }
  }
  if (ex.includes('chains')) {
    const chainMat = new THREE.MeshStandardMaterial({ color: '#2c2830', roughness: 0.5, metalness: 0.9 });
    const n = 11;
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1);
      const x = -0.42 + q * 0.84;
      const y = 0.6 - Math.sin(q * Math.PI) * 0.16;
      const z = Math.sqrt(Math.max(0, radiusAt(y) ** 2 - x * x)) + 0.05;
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 12), chainMat);
      link.position.set(x, y, z);
      link.rotation.y = i % 2 ? Math.PI / 2 : 0;
      add(link, 0.15);
    }
  }
  if (ex.includes('orbit')) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.018, 8, 64), metal);
    ring.position.y = 0.6;
    ring.rotation.set(1.25, 0, 0.25);
    root.add(ring);
    spinners.push({ obj: ring, speed: new THREE.Vector3(0, 0, 0.6) });
    const ring2 = ring.clone();
    ring2.scale.setScalar(0.86);
    ring2.rotation.set(1.6, 0.4, -0.3);
    root.add(ring2);
    spinners.push({ obj: ring2, speed: new THREE.Vector3(0, 0, -0.45) });
  }
  if (ex.includes('halo')) {
    for (const [r, tilt, sp3] of [[0.34, 1.35, 0.7], [0.46, 1.2, -0.5]] as const) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 64), metal);
      h.position.y = 1.42;
      h.rotation.x = tilt;
      root.add(h);
      spinners.push({ obj: h, speed: new THREE.Vector3(0, 0, sp3) });
    }
  }
  if (ex.includes('star')) {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), metal);
    star.scale.set(0.6, 1.6, 0.6);
    star.position.y = 1.52;
    add(star, 0.2);
  }

  // 6. Capa de grietas: cáscara un poco mayor que la vasija con una textura de grietas aditiva (invisible al principio).
  const crackShell = new THREE.MeshBasicMaterial({ color: sp.glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  cracks.push(crackShell);
  const pts = Array.from({ length: 12 }, (_, i) => new THREE.Vector2(radiusAt(i / 11) + 0.006, i / 11));
  const shell = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), crackShell);
  shell.name = 'crackShell';
  root.add(shell);

  const center = new THREE.Vector3(0, 0.55, 0);
  for (const p of pieces) {
    p.dir.copy(pieceDir(p.obj, center));
    p.home.copy(p.obj.position);
  }
  return { root, pieces, glow, cracks, cloth, spinners, core: new THREE.Vector3(0, 1.1, 0), spec: sp };
}

/** Texturas de grietas para la capa (se asignan al construir la escena, una vez cargadas). */
export function applyCrackMaps(model: OfferingModel, map: THREE.Texture): void {
  for (const m of model.cracks) {
    m.map = map;
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.set(3, 1);
    m.needsUpdate = true;
  }
}

export interface AltarModel {
  root: THREE.Group;
  /** Círculos de runas (aditivos) que se encienden; giran en sentidos opuestos. */
  runes: THREE.Mesh[];
  /** Emblema del frente y borde luminoso de la losa. */
  emblem: THREE.MeshBasicMaterial;
  rim: THREE.MeshStandardMaterial;
}

/**
 * Altar de piedra tallada (octogonal, como los del Santuario): zócalo, cuerpo con columnas en las esquinas, losa
 * superior con borde luminoso, círculo de runas y emblema del elemento al frente. Primordial y Celestial llevan
 * molduras de oro y un círculo de runas más (más anillos y figura más compleja).
 */
export function buildAltar(kind: OfferingKind, tier: 0 | 1 | 2): AltarModel {
  const sp = SPECS[kind];
  const root = new THREE.Group();
  const stoneMap = stoneTexture('altar', '#3e4659', '#171b27', '#6b7690');
  const stone = new THREE.MeshStandardMaterial({ map: stoneMap, roughness: 0.9, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ map: stoneMap, color: '#9aa0b0', roughness: 0.92, flatShading: true });
  const metal = new THREE.MeshStandardMaterial({ color: tier ? '#e2b85a' : '#8d93a3', roughness: 0.3, metalness: 1 });
  const tierMesh = (rt: number, rb: number, h: number, y: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 8), mat);
    m.position.y = y;
    m.rotation.y = Math.PI / 8;
    root.add(m);
    return m;
  };
  tierMesh(1.34, 1.42, 0.2, -1.02, stone);
  tierMesh(1.22, 1.3, 0.1, -0.87, dark);
  tierMesh(1.0, 1.08, 0.62, -0.5, stone);
  tierMesh(1.2, 1.12, 0.1, -0.15, dark);
  tierMesh(1.18, 1.2, 0.1, -0.05, stone);
  // Columnas en las ocho esquinas, con capitel metálico.
  for (let i = 0; i < 8; i++) {
    // Esquinas del octógono (el frente queda libre para el emblema).
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), dark);
    col.position.set(Math.cos(a) * 1.06, -0.5, Math.sin(a) * 1.06);
    col.rotation.y = -a;
    root.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.2), metal);
    cap.position.set(Math.cos(a) * 1.06, -0.18, Math.sin(a) * 1.06);
    cap.rotation.y = -a;
    root.add(cap);
  }
  if (tier) {
    for (const y of [-0.62, -0.38]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.02, 6, 8), metal);
      band.rotation.x = Math.PI / 2;
      band.rotation.z = Math.PI / 8;
      band.position.y = y;
      root.add(band);
    }
  }
  // Borde luminoso de la losa.
  const rim = new THREE.MeshStandardMaterial({ color: sp.glow, emissive: sp.glow, emissiveIntensity: 0.4, toneMapped: false });
  const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.018, 6, 8), rim);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.rotation.z = Math.PI / 8;
  rimMesh.position.y = 0.0;
  root.add(rimMesh);
  // Círculos de runas sobre la losa.
  const runes: THREE.Mesh[] = [];
  const rings = tier === 2 ? 3 : tier === 1 ? 2 : 1;
  const points = tier === 2 ? 8 : tier === 1 ? 6 : 3;
  for (let k = 0; k < (tier ? 2 : 1); k++) {
    const mat = new THREE.MeshBasicMaterial({ map: runeRingTexture(rings, points), color: sp.glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2 - k * 0.5, 2.2 - k * 0.5), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.006 + k * 0.002;
    root.add(m);
    runes.push(m);
  }
  // Emblema del frente.
  const emblem = new THREE.MeshBasicMaterial({ map: emblemTexture(kind), color: sp.glow, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 24), metal);
  plaque.rotation.x = Math.PI / 2;
  const apothem = 1.0 * Math.cos(Math.PI / 8) + 0.03;
  plaque.position.set(0, -0.5, apothem);
  root.add(plaque);
  const em = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), emblem);
  em.position.set(0, -0.5, apothem + 0.025);
  root.add(em);
  return { root, runes, emblem, rim };
}
